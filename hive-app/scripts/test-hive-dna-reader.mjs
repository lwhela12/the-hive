import {test} from 'node:test';import assert from 'node:assert/strict';import {createHiveDnaReader} from '../supabase/functions/_shared/hiveDnaReader.mjs';
const c='11111111-1111-4111-8111-111111111111',u='00000000-0000-4000-8000-000000000001',h=['Project','Outcome / thought','Type','Status','Next step / dependency','Owner','Date / type','Context / verification','Source','Task ID','Effective Status','Focus','Date kind','Date','Checklist','Last detail operation','Creation operation'];
const row=['Tech HIVE','Task','Task','Open','','Nat','','','','a'.repeat(48),'','','','','[]','',''];
function fixture(response={data:[{dna_owner:'Nat',user_id:u}]}) {
 const filters=[];
 const serviceClient={async rpc(name,args) {assert.equal(name,'hive_active_task_owner_mappings');filters.push(args);return response}};
 return {reader:createHiveDnaReader({serviceClient,fetchVerifiedGrid:async()=>[h,row]}),filters};
}
test('checks mapping before and after reading the selected community and vintage',async()=>{const f=fixture();const result=await f.reader({communityId:c,vintage:2027,project:'Tech HIVE'});assert.deepEqual(f.filters,[{p_community:c,p_vintage:2027},{p_community:c,p_vintage:2027}]);assert.equal(result[0].ownerId,u)});
test('fails closed on missing or malformed mappings',async()=>{for(const response of [{error:{}},{data:[]},{data:[{dna_owner:'Nat',user_id:'bad'}]}])await assert.rejects(fixture(response).reader({communityId:c,vintage:2027,project:'Tech HIVE'}))});
test('withholds a grid when a mapping changes during its read',async()=>{let calls=0;const serviceClient={rpc:async()=>({data:++calls===1?[{dna_owner:'Nat',user_id:u}]:[]})};const reader=createHiveDnaReader({serviceClient,fetchVerifiedGrid:async()=>[h,row]});await assert.rejects(reader({communityId:c,vintage:2027,project:'Tech HIVE'}),/mapping_changed/)});
