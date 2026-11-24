// Invoked only from the disposable PostgreSQL fixture; the writer is fake.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {transferReviewedMeetingAction} from '../supabase/functions/_shared/hiveMeetingPilotTransfer.mjs';
import {createMeetingPilotRepository} from '../supabase/functions/_shared/hiveMeetingPilotRepository.mjs';
const [psql,socket,sourceId,uncertainSource,changedSource]=process.argv.slice(2),operationId='99999999-0000-4000-8000-000000000033',taskId='d'.repeat(48);
if(!psql||!socket||![sourceId,uncertainSource,changedSource].every(value=>/^[a-f0-9-]{36}$/i.test(value??'')))throw Error('Disposable fixture arguments required');
const sql=q=>execFileSync(psql,['-X','-h',socket,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-c',`set role service_role; ${q}`],{encoding:'utf8'}).trim().split('\n').at(-1);
const allowed=new Set(['hive_meeting_task_candidate','hive_begin_pilot_transfer','hive_finish_pilot_transfer','hive_hold_pilot_transfer']);
const client={rpc:async(name,args)=>{try{if(!allowed.has(name))throw Error('Bad fixture function');const values=Object.values(args).map(value=>{if(value===null)return 'null';if(typeof value!=='string'||!/^[a-z0-9 -]+$/i.test(value))throw Error('Bad fixture value');return `'${value}'`}).join(',');if(name==='hive_meeting_task_candidate')return {data:JSON.parse(sql(`select coalesce((select json_agg(c)::text from ${name}(${values}) c),'[]')`))};return {data:sql(`select ${name}(${values})`)}}catch(error){return {error}}}};
const repository=createMeetingPilotRepository(client);
let written=0,saved;
const writer={create:async({action,authorizeWrite})=>{assert.equal(await authorizeWrite(),true);written++;saved=action;return {taskId}},read:async()=>({taskId,sourceId,operationId,action:saved,evidence:'fixture readback'})};
const options={sourceId,operationId,repository,writer};
assert.deepEqual(await transferReviewedMeetingAction(options),{status:'confirmed'});
assert.equal(written,1);
assert.equal(sql(`select count(*) from hive_meeting_task_candidate('${sourceId}') where result='confirmed'`),'1');
assert.deepEqual(await transferReviewedMeetingAction(options),{status:'confirmed'});
assert.equal(written,1);
assert.deepEqual(await transferReviewedMeetingAction({...options,operationId:'99999999-0000-4000-8000-000000000034'}),{status:'review_required'});
assert.equal(written,1);
// This ID is already associated with another fixture; an unverified observation
// must still be retained for investigation without claiming ownership of it.
const otherOp='99999999-0000-4000-8000-000000000035',uncertainWriter={create:async({authorizeWrite})=>{assert.equal(await authorizeWrite(),true);return {taskId:'e'.repeat(48)}},read:async()=>{throw Error('offline')}};
const uncertainOptions={sourceId:uncertainSource,operationId:otherOp,repository,writer:uncertainWriter};
assert.deepEqual(await transferReviewedMeetingAction(uncertainOptions),{status:'uncertain'});
assert.deepEqual(await transferReviewedMeetingAction(uncertainOptions),{status:'uncertain'});
const changedOp='99999999-0000-4000-8000-000000000036',changedId='7'.repeat(48);let changedAction,changedWrites=0;
const changedWriter={create:async({action,authorizeWrite})=>{assert.equal(await authorizeWrite(),true);changedAction=action;changedWrites++;execFileSync(psql,['-X','-h',socket,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-c',`update action_items set description='Edited during transfer' where id='${changedSource}'`]);return {taskId:changedId}},read:async()=>({taskId:changedId,sourceId:changedSource,operationId:changedOp,action:changedAction,evidence:'fixture readback'})};
const changedOptions={sourceId:changedSource,operationId:changedOp,repository,writer:changedWriter};
assert.deepEqual(await transferReviewedMeetingAction(changedOptions),{status:'needs_review'});
assert.deepEqual(await transferReviewedMeetingAction(changedOptions),{status:'source_changed'});
assert.equal(changedWrites,1);
console.log('PASS: local meeting candidate, intent and simulated task readback coordinate once.');
