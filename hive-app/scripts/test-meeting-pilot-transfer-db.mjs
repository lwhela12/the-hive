// Invoked only from the disposable PostgreSQL fixture; the writer is fake.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {transferReviewedMeetingAction} from '../supabase/functions/_shared/hiveMeetingPilotTransfer.mjs';
const [psql,socket,sourceId]=process.argv.slice(2),operationId='99999999-0000-4000-8000-000000000033',taskId='d'.repeat(48);
if(!psql||!socket||!/^[a-f0-9-]{36}$/i.test(sourceId??''))throw Error('Disposable fixture arguments required');
const sql=q=>execFileSync(psql,['-X','-h',socket,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-c',`set role service_role; ${q}`],{encoding:'utf8'}).trim().split('\n').at(-1);
const repository={candidate:async id=>JSON.parse(sql(`select row_to_json(c)::text from hive_meeting_task_candidate('${id}') c`)),begin:async(id,op)=>sql(`select hive_begin_pilot_transfer('${id}','${op}')`),finish:async(id,op,task)=>sql(`select hive_finish_pilot_transfer('${id}','${op}','${task}','fixture readback')`)};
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
console.log('PASS: local meeting candidate, intent and simulated task readback coordinate once.');
