import assert from 'node:assert/strict';
import {runAnnualBoardEmailWorker} from '../supabase/functions/_shared/annualBoardEmailWorker.mjs';
const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',lease='cccccccc-cccc-4ccc-8ccc-cccccccccccc',queue=[a,b],states=new Map(),sends=[];
const repository={claimEmailBatch:async(_lease,n)=>{assert.equal(n,1);const id=queue.shift();if(!id)return [];states.set(id,'leased');return [id]},claim:async id=>states.get(id)==='leased'?'acquired':states.get(id),candidate:async()=>({recipient:a,community_id:a,post_id:a,reply_id:null,board_key:'help',channel:'email'}),begin:async id=>{states.set(id,'sending');return 'started'},recheck:async id=>id===a?'eligible':'not_eligible',finish:async id=>{states.set(id,'accepted');return 'accepted'},uncertain:async id=>{states.set(id,'uncertain');return 'uncertain'}};
const result=await runAnnualBoardEmailWorker({repository,origin:'https://hive.example.invalid',resolveContact:async()=>({address:'fixture@example.invalid',verified:true}),provider:{send:async x=>{sends.push(x);return 'receipt'}},newLease:()=>lease});
assert.deepEqual(result,{processed:2,accepted:1,held:1});assert.equal(sends.length,1);assert.equal(states.get(a),'accepted');assert.equal(states.get(b),'uncertain');
await assert.rejects(runAnnualBoardEmailWorker({repository,origin:'https://hive.example.invalid',maxCount:11}));
console.log('PASS: worker claims one notice at a time and withholds a no-longer-eligible fixture; no network was used.');
