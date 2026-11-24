// Called only by the disposable PostgreSQL fixture. The transport is simulated.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {deliverAnnualBoardNotice} from '../supabase/functions/_shared/annualBoardDelivery.mjs';
import {createAnnualBoardRepository} from '../supabase/functions/_shared/annualBoardRepository.mjs';
import {createVerifiedEmailResolver} from '../supabase/functions/_shared/annualVerifiedEmail.mjs';
import {createResendBoardProvider} from '../supabase/functions/_shared/annualResendBoardProvider.mjs';
const [psql,socket,id]=process.argv.slice(2);
if(!psql||!socket||!/^[a-f0-9-]{36}$/i.test(id??''))throw Error('Disposable fixture arguments required');
const lease='dddddddd-eeee-4ddd-8ddd-dddddddddddd';
function query(sql){const out=execFileSync(psql,['-X','-h',socket,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-c',`set role service_role; ${sql}`],{encoding:'utf8'}).trim().split('\n');return out.at(-1)}
const safe=value=>{if(typeof value!=='string'||!/^[a-z0-9-]+$/i.test(value))throw Error('Invalid fixture value');return `'${value}'`};
const client={rpc:async(name,args)=>{try{const values=Object.values(args).map(safe).join(',');if(name==='hive_board_notice_candidate'){const raw=query(`select coalesce((select json_agg(c)::text from ${name}(${values}) c),'[]')`);return {data:JSON.parse(raw),error:null}}return {data:query(`select ${name}(${values})`),error:null}}catch(error){return {data:null,error}}}};
const repo=createAnnualBoardRepository(client);
let sends=0,checkCount=0;
const resolver=createVerifiedEmailResolver({auth:{admin:{getUserById:async recipient=>{checkCount++;return {data:{user:{id:recipient,email:'member@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z'}},error:null}}}}});
const provider=createResendBoardProvider({apiKey:'fixture',from:'HIVE <hive@example.invalid>',origin:'https://hive.example.invalid',fetcher:async(_url,options)=>{sends++;assert.equal(options.headers['Idempotency-Key'],`hive-board/${id}`);assert.match(JSON.parse(options.body).text,/\/board\?communityId=.*&board=help&postId=/);return {ok:true,json:async()=>({id:'fixture-receipt'})}}});
const options={id,lease,origin:'https://hive.example.invalid',repository:repo,resolveContact:resolver,provider};
assert.equal((await deliverAnnualBoardNotice(options)).status,'accepted');
assert.equal(checkCount,2);assert.equal(sends,1);
assert.equal((await deliverAnnualBoardNotice(options)).status,'accepted');assert.equal(sends,1);
assert.equal(query(`select count(*) from hive_board_notice_candidate('${id}')`),'0');
console.log('PASS: local board write, queue, claim, verified-contact fixture, simulated provider and receipt work together once.');
