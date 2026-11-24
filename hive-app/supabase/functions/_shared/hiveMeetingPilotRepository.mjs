// Server-only adapter for the pilot ledger. It neither writes DNA nor runs on a schedule.
export function createMeetingPilotRepository(client){
 if(typeof client?.rpc!=='function')throw Error('Pilot repository unavailable');
 async function call(name,args){const response=await client.rpc(name,args);if(!response||response.error)throw Error('Pilot repository unavailable');return response.data}
 async function state(name,args,allowed){const value=await call(name,args);if(typeof value!=='string'||!allowed.includes(value))throw Error('Invalid pilot state');return value}
 return {
  candidate:async source=>{const rows=await call('hive_meeting_task_candidate',{p_source:source});if(!Array.isArray(rows)||rows.length>1)throw Error('Invalid pilot candidate');return rows[0]??null},
  begin:(source,operation)=>state('hive_begin_pilot_transfer',{p_source:source,p_operation:operation},['started','already_started','confirmed','needs_review','held','uncertain','review_required','source_changed','owner_unresolved','missing']),
  hold:(source,operation,next,reason,task)=>state('hive_hold_pilot_transfer',{p_source:source,p_operation:operation,p_state:next,p_reason:reason,p_task_id:task},['held','uncertain','review_required','missing']),
  finish:(source,operation,task,evidence)=>state('hive_finish_pilot_transfer',{p_source:source,p_operation:operation,p_task_id:task,p_evidence:evidence},['confirmed','needs_review','uncertain','review_required','missing']),
 };
}
