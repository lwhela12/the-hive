import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHiveTaskAuthorizer} from '../supabase/functions/_shared/hiveTaskAuthorization.mjs';
import {createHiveTaskGateway} from '../supabase/functions/_shared/hiveTaskGateway.mjs';
import {createHiveTaskHttp} from '../supabase/functions/_shared/hiveTaskHttp.mjs';
import {createHiveDnaReader} from '../supabase/functions/_shared/hiveDnaReader.mjs';
import {createHiveDnaProvider} from '../supabase/functions/_shared/hiveDnaProvider.mjs';
const community='11111111-1111-4111-8111-111111111111', user='00000000-0000-4000-8000-000000000001', id='a'.repeat(48), token='aaa.bbb.ccc';
const header=['Project','Outcome / thought','Type','Status','Next step / dependency','Owner','Date / type','Context / verification','Source','Task ID','Effective Status','Focus','Date kind','Date','Checklist','Last detail operation','Creation operation'];
const row=(project,title,key)=>[project,title,'Task','Open','','Nat','','','',''+key,'','','','','[]','',''];
function fixture({revokeDuringRead=false}={}) {
 let access=true;
 const authorize=createHiveTaskAuthorizer({verify:async()=>({userId:user,token}),userClientFor:()=>({rpc:async()=>({data:access?'Tech HIVE':null,error:null})})});
 const serviceClient={from:()=>({select:()=>({eq:()=>({eq:async()=>({data:[{dna_owner:'Nat',user_id:user}]})})})})};
 const reader=createHiveDnaReader({serviceClient,fetchVerifiedGrid:async()=>{if(revokeDuringRead)access=false;return [header,row('Tech HIVE','Shared task',id),row('Private project','Secret task','c'.repeat(48))]}});
 return createHiveTaskHttp(createHiveTaskGateway({authorize,provider:createHiveDnaProvider({readProject:reader})}));
}
const req=body=>new Request('https://example.test',{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify(body)});
const selection={operation:'list',communityId:community,vintage:2027};
test('member-scoped HTTP request returns only the matching canonical project',async()=>{const response=await fixture()(req(selection));assert.equal(response.status,200);const body=await response.json();assert.deepEqual(body.tasks.map(t=>t.title),['Shared task']);assert.equal(body.tasks[0].ownerId,user);assert.ok(!JSON.stringify(body).includes('Secret task'));});
test('revocation during source read blocks the response',async()=>{const response=await fixture({revokeDuringRead:true})(req(selection));assert.equal(response.status,403);assert.deepEqual(await response.json(),{error:'forbidden'});});
test('the read-only provider refuses status writes instead of pretending success',async()=>{const response=await fixture()(req({...selection,operation:'change',id,command:{kind:'status',value:'done',revision:'a'.repeat(64),operationId:'22222222-2222-4222-8222-222222222222'}}));assert.equal(response.status,503);assert.deepEqual(await response.json(),{error:'unavailable'});});
