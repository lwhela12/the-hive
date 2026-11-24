// Candidate orchestration only. No provider, scheduler, credentials or live
// worker is installed. A real writer must prove source identity, idempotency,
// authorization at write time and readback before this can be enabled.
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const TASK=/^[a-f0-9]{48}$/;
const day=value=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(`${value}T00:00:00Z`);return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value};
const usable=c=>c?.result==='queued'&&UUID.test(c.meeting_id??'')&&UUID.test(c.community_id??'')&&UUID.test(c.assigned_to??'')&&typeof c.description==='string'&&c.description.trim().length>0&&c.description.length<=2000&&(c.due_date===null||day(c.due_date))&&typeof c.completed==='boolean';
const same=(a,b)=>['meeting_id','community_id','description','assigned_to','due_date','completed'].every(k=>a[k]===b[k]);

export async function transferReviewedMeetingAction({sourceId,operationId,repository,writer}){
 if(!UUID.test(sourceId??'')||!UUID.test(operationId??''))return {status:'invalid'};
 const initial=await repository.candidate(sourceId);
 // A confirmed source alone does not prove this operation owns its receipt.
 if(initial?.result==='confirmed')return {status:await repository.begin(sourceId,operationId)};
 if(!usable(initial))return {status:initial?.result==='queued'?'invalid_candidate':initial?.result??'unavailable'};
 const started=await repository.begin(sourceId,operationId);
 if(started!=='started')return {status:started};
 const hold=async(state,reason,taskId=null)=>{try{const result=await repository.hold(sourceId,operationId,state,reason,taskId);return {status:result===state?state:'reconcile'}}catch{return {status:'reconcile'}}};
 let before;try{before=await repository.candidate(sourceId)}catch{return hold('held','Source could not be rechecked before writing')}
 if(!usable(before)||!same(initial,before))return hold('held','Source changed before writing');
 // A caller must invoke this callback immediately before its real write.
 let authorized=false;const authorizeWrite=async()=>{const latest=await repository.candidate(sourceId);authorized=usable(latest)&&same(initial,latest);return authorized};
 let created;
 try{created=await writer.create({sourceId,operationId,action:initial,authorizeWrite})}catch{return hold('uncertain','Writer response was not confirmed')}
 const returnedId=TASK.test(created?.taskId??'')?created.taskId:null;
 if(!authorized||!returnedId)return hold('uncertain','Writer authorization or task identity was not confirmed',returnedId);
 let readback;
 try{readback=await writer.read(created.taskId)}catch{return hold('uncertain','Task readback was unavailable',returnedId)}
 if(!readback||readback.taskId!==created.taskId||readback.sourceId!==sourceId||readback.operationId!==operationId||!same(initial,readback.action??{}))return hold('uncertain','Task readback did not match',returnedId);
 // The database rechecks the source at finish. A trusted provider supplies a
 // durable readback reference; this module cannot itself verify its truth.
 if(typeof readback.evidence!=='string'||!readback.evidence.trim()||readback.evidence.length>2000)return hold('uncertain','Task readback evidence was unavailable',returnedId);
 try{return {status:await repository.finish(sourceId,operationId,created.taskId,readback.evidence)}}catch{return {status:'reconcile'}}
}
