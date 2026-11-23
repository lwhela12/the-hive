import {test} from 'node:test';import assert from 'node:assert/strict';
import {createHiveTaskAuthorizer} from '../supabase/functions/_shared/hiveTaskAuthorization.mjs';
const token='aaa.bbb.ccc', userId='00000000-0000-4000-8000-000000000001', communityId='11111111-1111-4111-8111-111111111111';
function fixture({badJwt=false,project='Tech',rpcError=false}={}) {
 let seen;const authorize=createHiveTaskAuthorizer({verify:async header=>badJwt?{error:'bad'}:{token:header.slice(7),userId},userClientFor:value=>{seen=value;return {rpc:async(name,args)=>{assert.equal(name,'hive_vintage_task_project');assert.deepEqual(args,{p_vintage:2027,p_community:communityId});return {data:project,error:rpcError?{}:null}}}}});return {authorize,get seen(){return seen}};
}
const request={token,communityId,vintage:2027};
test('uses the verified member token for the server-side project lookup',async()=>{const f=fixture();assert.deepEqual(await f.authorize(request),{subject:userId,project:'Tech'});assert.equal(f.seen,token)});
test('fails closed for invalid credentials, missing membership and lookup errors',async()=>{for(const opts of [{badJwt:true},{project:null},{rpcError:true}])assert.equal(await fixture(opts).authorize(request),null);assert.equal(await fixture().authorize({...request,token:'bad token'}),null)});
