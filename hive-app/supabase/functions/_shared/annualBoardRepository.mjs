// Trusted server-side adapter. It does not schedule or send notifications.
export function createAnnualBoardRepository(client){
 if(typeof client?.rpc!=='function')throw Error('Notice repository unavailable');
 async function call(name,args){const result=await client.rpc(name,args);if(result.error)throw Error('Notice repository unavailable');return result.data}
 async function state(name,args){const result=await call(name,args);if(typeof result!=='string'||!result)throw Error('Invalid notice state');return result}
 return {
  claim:(id,lease)=>state('hive_claim_board_notice',{p_id:id,p_lease:lease}),
  claimEmailBatch:async(lease,limit)=>{const rows=await call('hive_claim_board_email_batch',{p_lease:lease,p_limit:limit});if(!Array.isArray(rows)||rows.length>limit||rows.some(row=>typeof row?.notice_id!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(row.notice_id)))throw Error('Invalid notice batch');return rows.map(row=>row.notice_id)},
  claimSmsBatch:async(lease,limit)=>{const rows=await call('hive_claim_board_sms_batch',{p_lease:lease,p_limit:limit});if(!Array.isArray(rows)||rows.length>limit||rows.some(row=>typeof row?.notice_id!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(row.notice_id)))throw Error('Invalid notice batch');return rows.map(row=>row.notice_id)},
  candidate:async id=>{const rows=await call('hive_board_notice_candidate',{p_id:id});if(!Array.isArray(rows)||rows.length>1)throw Error('Invalid notice candidate');return rows[0]??null},
  begin:(id,lease)=>state('hive_begin_board_notice_send',{p_id:id,p_lease:lease}),
  recheck:(id,lease)=>state('hive_recheck_board_notice_send',{p_id:id,p_lease:lease}),
  finish:(id,lease,receipt)=>state('hive_finish_board_notice_send',{p_id:id,p_lease:lease,p_receipt:receipt}),
  uncertain:(id,lease)=>state('hive_mark_board_notice_uncertain',{p_id:id,p_lease:lease}),
 };
}
