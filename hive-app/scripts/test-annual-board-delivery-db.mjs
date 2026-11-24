// Called only by the disposable PostgreSQL fixture. The transport is simulated.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {deliverAnnualBoardNotice} from '../supabase/functions/_shared/annualBoardDelivery.mjs';
import {createAnnualBoardRepository} from '../supabase/functions/_shared/annualBoardRepository.mjs';
import {createVerifiedEmailResolver} from '../supabase/functions/_shared/annualVerifiedEmail.mjs';
import {createResendBoardProvider} from '../supabase/functions/_shared/annualResendBoardProvider.mjs';
import {handleAnnualBoardEmailEvent} from '../supabase/functions/_shared/annualBoardEmailEvent.mjs';
import {runAnnualBoardEmailWorker} from '../supabase/functions/_shared/annualBoardEmailWorker.mjs';
import {createRequire} from 'node:module';
const [psql,socket,id]=process.argv.slice(2);
if(!psql||!socket||!/^[a-f0-9-]{36}$/i.test(id??''))throw Error('Disposable fixture arguments required');
const lease='dddddddd-eeee-4ddd-8ddd-dddddddddddd';
function query(sql){const out=execFileSync(psql,['-X','-h',socket,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-c',`set role service_role; ${sql}`],{encoding:'utf8'}).trim().split('\n');return out.at(-1)}
function fixtureAdmin(sql){return execFileSync(psql,['-X','-h',socket,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-c',sql],{encoding:'utf8'}).trim()}
const safe=value=>{if(typeof value==='number'&&Number.isInteger(value))return String(value);if(typeof value!=='string'||!/^[a-z0-9-]+$/i.test(value))throw Error('Invalid fixture value');return `'${value}'`};
const client={rpc:async(name,args)=>{try{const values=Object.values(args).map(safe).join(',');if(name==='hive_board_notice_candidate'||name==='hive_claim_board_email_batch'){const row=name==='hive_claim_board_email_batch'?"json_build_object('notice_id',c.notice_id)":'c';const raw=query(`select coalesce((select json_agg(${row})::text from ${name}(${values}) c),'[]')`);return {data:JSON.parse(raw),error:null}}return {data:query(`select ${name}(${values})`),error:null}}catch(error){return {data:null,error}}}};
const repo=createAnnualBoardRepository(client);
const require=createRequire(import.meta.url),root=process.env.HIVE_RESEND_FIXTURE_MODULE||'/Users/thenateffect/.npm/_npx/0187817f0a76000f/node_modules/resend';
const {Resend}=require(root),{Webhook}=require(require.resolve('standardwebhooks',{paths:[root]}));
const secret='whsec_'+Buffer.from('0123456789abcdef0123456789abcdef').toString('base64'),sdk=new Resend('fixture'),receipt='11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
let sends=0,checkCount=0;
const resolver=createVerifiedEmailResolver({auth:{admin:{getUserById:async recipient=>{checkCount++;return {data:{user:{id:recipient,email:'member@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z'}},error:null}}}}});
const provider=createResendBoardProvider({apiKey:'fixture',from:'HIVE <hive@example.invalid>',origin:'https://hive.example.invalid',fetcher:async(_url,options)=>{sends++;assert.equal(options.headers['Idempotency-Key'],`hive-board/${id}`);const request=JSON.parse(options.body);assert.match(request.text,/\/board\?communityId=.*&board=help&postId=/);assert.deepEqual(request.tags,[{name:'hive_notice_id',value:id}]);
 const body=JSON.stringify({type:'email.sent',data:{email_id:receipt,tags:{hive_notice_id:id}}}),time=new Date(),mid='msg_fixture',signature=new Webhook(secret).sign(mid,time,body);
 const eventRequest=new Request('https://fixture.invalid/',{method:'POST',headers:{'svix-id':mid,'svix-timestamp':String(Math.floor(time.getTime()/1000)),'svix-signature':signature},body});
 const eventResult=await handleAnnualBoardEmailEvent(eventRequest,{verify:(payload,headers)=>sdk.webhooks.verify({payload,headers,webhookSecret:secret}),record:async(notice,email)=>query(`select hive_record_verified_board_email_sent(${safe(notice)},${safe(email)})`)});assert.equal(eventResult.status,200);
 return {ok:true,json:async()=>({id:receipt})}}});
const options={id,lease,origin:'https://hive.example.invalid',repository:repo,resolveContact:resolver,provider};
fixtureAdmin('delete from hive_private.hive_board_notice_delivery_policy');
try{
 assert.equal((await deliverAnnualBoardNotice(options)).status,'policy_unconfigured');
 assert.equal(sends,0);assert.equal(checkCount,0);
 assert.equal(fixtureAdmin(`select delivery_state from hive_private.hive_board_notice_outbox where id='${id}'`),'queued');
}finally{fixtureAdmin('insert into hive_private.hive_board_notice_delivery_policy(max_age_seconds) values (86400)')}
let finishCalls=0;
const lostFinishResponse={...repo,finish:async(...args)=>{const result=await repo.finish(...args);if(++finishCalls===1)throw Error('fixture: response lost after commit');return result}};
fixtureAdmin(`update hive_private.hive_board_notice_outbox set created_at=now()-interval '1 hour' where id='${id}'`);
assert.deepEqual(await runAnnualBoardEmailWorker({...options,repository:lostFinishResponse,maxCount:1,newLease:()=>lease}),{processed:1,accepted:1,held:0});
assert.equal(finishCalls,2);
assert.equal(checkCount,2);assert.equal(sends,1);
assert.equal((await deliverAnnualBoardNotice(options)).status,'accepted');assert.equal(sends,1);
assert.equal(query(`select count(*) from hive_board_notice_candidate('${id}')`),'0');
console.log('PASS: signed event arriving before simulated provider response and a lost receipt response still record one send.');
