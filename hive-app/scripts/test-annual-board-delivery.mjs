import assert from 'node:assert/strict';
import {deliverAnnualBoardNotice} from '../supabase/functions/_shared/annualBoardDelivery.mjs';
import {createResendBoardProvider} from '../supabase/functions/_shared/annualResendBoardProvider.mjs';
import {createVerifiedEmailResolver} from '../supabase/functions/_shared/annualVerifiedEmail.mjs';
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',lease='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const candidate={recipient:id,community_id:id,post_id:id,reply_id:lease,board_key:'help',channel:'email'};
function fixture(){let state='queued',sends=[],contacts=0;return {
 repository:{claim:async()=>{if(state!=='queued')return state;state='leased';return 'acquired'},candidate:async()=>candidate,begin:async()=>{if(state!=='leased')return 'already_started';state='sending';return 'started'},recheck:async()=> 'eligible',finish:async(_i,_l,receipt)=>{assert.equal(receipt,'fixture-receipt');state='accepted';return state},uncertain:async()=>{state='uncertain';return state}},
 resolveContact:async()=>{contacts++;return {address:'fixture@example.invalid',verified:true,smsConsent:true}},
 provider:{send:async message=>{sends.push(message);return 'fixture-receipt'}},
 get state(){return state},get sends(){return sends},get contacts(){return contacts},
};}
const options=f=>({id,lease,origin:'https://hive.example.invalid',repository:f.repository,resolveContact:f.resolveContact,provider:f.provider});
let f=fixture(),result=await deliverAnnualBoardNotice(options(f));assert.equal(result.status,'accepted');assert.equal(f.sends.length,1);assert.equal(f.contacts,2);assert.equal(f.sends[0].idempotencyKey,id);assert.match(f.sends[0].url,/\/board\?communityId=.*&board=help&postId=.*&replyId=/);assert.equal((await deliverAnnualBoardNotice(options(f))).status,'accepted');assert.equal(f.sends.length,1);
f=fixture();result=await deliverAnnualBoardNotice({...options(f),origin:'https://evil.invalid@hive.example.invalid'});assert.equal(result.status,'invalid_link');assert.equal(f.sends.length,0);
f=fixture();result=await deliverAnnualBoardNotice({...options(f),resolveContact:async()=>({address:'x',verified:false})});assert.equal(result.status,'contact_unavailable');assert.equal(f.sends.length,0);
f=fixture();let n=0;result=await deliverAnnualBoardNotice({...options(f),resolveContact:async()=>({address:++n===1?'first':'changed',verified:true})});assert.equal(result.status,'contact_changed');assert.equal(f.state,'uncertain');assert.equal(f.sends.length,0);
f=fixture();result=await deliverAnnualBoardNotice({...options(f),provider:{send:async()=>{throw Error('lost response')}}});assert.equal(result.status,'uncertain');assert.equal(f.state,'uncertain');assert.equal((await deliverAnnualBoardNotice(options(f))).status,'uncertain');
f=fixture();result=await deliverAnnualBoardNotice({...options(f),repository:{...f.repository,candidate:async()=>null}});assert.equal(result.status,'not_eligible');assert.equal(f.sends.length,0);
f=fixture();result=await deliverAnnualBoardNotice({...options(f),repository:{...f.repository,begin:async()=> 'canceled'}});assert.equal(result.status,'canceled');assert.equal(f.sends.length,0);
f=fixture();result=await deliverAnnualBoardNotice({...options(f),repository:{...f.repository,recheck:async()=> 'not_eligible'}});assert.equal(result.status,'withheld');assert.equal(f.sends.length,0);assert.equal(f.state,'uncertain');
f=fixture();result=await deliverAnnualBoardNotice({...options(f),repository:{...f.repository,candidate:async()=>({...candidate,channel:'sms'})},resolveContact:async()=>({address:'+15550000000',verified:true,smsConsent:false})});assert.equal(result.status,'contact_unavailable');assert.equal(f.sends.length,0);
f=fixture();result=await deliverAnnualBoardNotice({...options(f),repository:{...f.repository,finish:async()=>{throw Error('database unavailable')}}});assert.equal(result.status,'receipt_unconfirmed');assert.equal(f.sends.length,1);assert.equal(f.state,'sending');
f=fixture();let finishCalls=0;const originalFinish=f.repository.finish;result=await deliverAnnualBoardNotice({...options(f),repository:{...f.repository,finish:async(...args)=>{finishCalls++;const value=await originalFinish(...args);if(finishCalls===1)throw Error('response lost after commit');return value}}});assert.equal(result.status,'accepted');assert.equal(finishCalls,2);assert.equal(f.sends.length,1);assert.equal(f.state,'accepted');

f=fixture();let providerCalls=0;const resend=createResendBoardProvider({apiKey:'fixture',from:'HIVE <hive@example.invalid>',origin:'https://hive.example.invalid',fetcher:async(_url,options)=>{providerCalls++;assert.equal(options.headers['Idempotency-Key'],`hive-board/${id}`);assert.deepEqual(JSON.parse(options.body).tags,[{name:'hive_notice_id',value:id}]);return {ok:true,json:async()=>({id:'fixture-receipt'})}}});result=await deliverAnnualBoardNotice({...options(f),provider:resend});assert.equal(result.status,'accepted');assert.equal(providerCalls,1);assert.equal((await deliverAnnualBoardNotice({...options(f),provider:resend})).status,'accepted');assert.equal(providerCalls,1);

f=fixture();let lookups=0;const verified=createVerifiedEmailResolver({auth:{admin:{getUserById:async userId=>({data:{user:{id:userId,email:++lookups===1?'first@example.invalid':'second@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z'}},error:null})}}});result=await deliverAnnualBoardNotice({...options(f),resolveContact:verified});assert.equal(result.status,'contact_changed');assert.equal(f.sends.length,0);assert.equal(f.state,'uncertain');

console.log('PASS: simulated board notification validates link and contact, honors the fence and holds uncertain sends; no network was used.');
