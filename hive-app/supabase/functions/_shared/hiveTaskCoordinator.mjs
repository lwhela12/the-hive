const encoder=new TextEncoder();
async function digestCommand(command){const bytes=await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(command)));return [...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('');}
/** Service-only RPC adapter. The callback is not allowed to invent a receipt. */
export function createHiveTaskCoordinator(serviceClient) {
 if(!serviceClient || typeof serviceClient.rpc!=='function')throw Error('coordinator_not_configured');
 return async ({subject,taskId,command},run)=>{
  const lease=crypto.randomUUID(),digest=await digestCommand(command);
  async function call(action,revision=null){
   const response=await serviceClient.rpc('hive_task_operation',{p_action:action,p_actor:subject,p_task:taskId,p_operation:command.operationId,p_digest:digest,p_lease:lease,p_revision:revision});
   if(response.error||typeof response.data!=='string')throw Error('coordinator_unavailable');return response.data;
  }
  try {
   if(await call('acquire')!=='acquired')return {status:409,code:'operation_held'};
   try {
    return await run({beginWrite:async()=>await call('begin_write')==='recorded',resetUnwritten:async()=>await call('reset_unwritten')==='reset',confirm:async revision=>await call('confirm',revision)==='confirmed'});
   } finally {try{await call('release')}catch{/* A failed release remains held for review. */}}
  } catch {return {status:503,code:'coordinator_unavailable'};}
 };
}
