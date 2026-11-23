import {test} from 'node:test';import assert from 'node:assert/strict';
import {createHiveTaskGateway} from '../supabase/functions/_shared/hiveTaskGateway.mjs';
const user='00000000-0000-4000-8000-000000000001', communityId='11111111-1111-4111-8111-111111111111', id='a'.repeat(48);
function fixture() {
 let allowed=true, calls=0, writes=0, records=[{taskId:id,project:'Legacy',title:'A',status:'open',ownerId:user,dueDay:null,revision:'b'.repeat(64),privateNote:'secret'}];
 const auth=async ({token})=>token==='valid' && allowed?{subject:user,project:'Legacy'}:null;
 const provider={list:async()=>records,read:async()=>records[0],change:async ({authorizeWrite})=>{if(!await authorizeWrite())return {status:403};writes++;return {status:200}}};
 return {gateway:createHiveTaskGateway({authorize:auth,provider}), provider, disable:()=>{allowed=false}, get writes(){return writes}, set records(value){records=value}};
}
const request={token:'valid',communityId,vintage:2027};
const command={kind:'status',value:'done',operationId:'22222222-2222-4222-8222-222222222222',revision:'b'.repeat(64)};
test('member can read scoped canonical records and rejects bad identity',async()=>{const f=fixture();assert.equal((await f.gateway.list(request)).status,200);assert.equal((await f.gateway.read({...request,id})).status,200);assert.equal((await f.gateway.list({...request,token:'wrong'})).status,403)});
test('other projects never pass through list or direct link',async()=>{const f=fixture();f.records=[{taskId:id,project:'Tech',title:'private'}];assert.equal((await f.gateway.list(request)).status,503);assert.equal((await f.gateway.read({...request,id})).status,404);assert.equal((await f.gateway.change({...request,id,command})).status,404)});
test('revocation before write prevents a mutation',async()=>{const f=fixture();f.provider.change=async({authorizeWrite})=>{f.disable();assert.equal(await authorizeWrite(),false);return {status:403}};assert.equal((await f.gateway.change({...request,id,command})).status,403);assert.equal(f.writes,0)});
test('revocation while listing prevents data disclosure',async()=>{const f=fixture();f.provider.list=async()=>{f.disable();return [{taskId:id,project:'Legacy',title:'A',status:'open',ownerId:user,dueDay:null,revision:'b'.repeat(64)}]};assert.equal((await f.gateway.list(request)).status,403)});

test('returns only approved task fields and rejects malformed or duplicate records',async()=>{const f=fixture();const result=await f.gateway.list(request);assert.equal(result.status,200);assert.equal('privateNote' in result.tasks[0],false);assert.equal('project' in result.tasks[0],false);const rows=await f.provider.list();f.records=[rows[0],rows[0]];assert.equal((await f.gateway.list(request)).status,503);f.records=[{...rows[0],dueDay:'2027-02-30'}];assert.equal((await f.gateway.list(request)).status,503)});

test('accepts only a precise revision-bound status change',async()=>{const f=fixture();assert.equal((await f.gateway.change({...request,id,command})).status,200);for(const bad of [{...command,project:'Tech'},{...command,revision:'bad'},{...command,value:'unknown'},{...command,operationId:'bad'},{...command,kind:'delete'}])assert.equal((await f.gateway.change({...request,id,command:bad})).status,400);assert.equal(f.writes,1)});

test('supports waiting and blocked canonical statuses',async()=>{const f=fixture();for(const value of ['waiting','blocked'])assert.equal((await f.gateway.change({...request,id,command:{...command,value}})).status,200)});
