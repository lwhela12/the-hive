import {test} from 'node:test';import assert from 'node:assert/strict';import {createHiveDnaReader} from '../supabase/functions/_shared/hiveDnaReader.mjs';
const c='11111111-1111-4111-8111-111111111111',u='00000000-0000-4000-8000-000000000001',h=['Project','Outcome / thought','Type','Status','Next step / dependency','Owner','Date / type','Context / verification','Source','Task ID','Effective Status','Focus','Date kind','Date','Checklist','Last detail operation','Creation operation'];
const row=['Tech HIVE','Task','Task','Open','','Nat','','','','a'.repeat(48),'','','','','[]','',''];
function fixture(response={data:[{dna_owner:'Nat',user_id:u}]}) {
 const filters=[];
 const serviceClient={from(name) {
  assert.equal(name,'hive_vintage_task_owner_mapping');
  return {select(){return {eq(key,value){filters.push([key,value]);return {async eq(k,v){filters.push([k,v]);return response}}}}}};
 }};
 return {reader:createHiveDnaReader({serviceClient,fetchVerifiedGrid:async()=>[h,row]}),filters};
}
test('reads mapping only for the selected community and vintage',async()=>{const f=fixture();const result=await f.reader({communityId:c,vintage:2027,project:'Tech HIVE'});assert.deepEqual(f.filters,[['community_id',c],['vintage',2027]]);assert.equal(result[0].ownerId,u)});
test('fails closed on missing or malformed mappings',async()=>{for(const response of [{error:{}},{data:[]},{data:[{dna_owner:'Nat',user_id:'bad'}]}])await assert.rejects(fixture(response).reader({communityId:c,vintage:2027,project:'Tech HIVE'}))});
