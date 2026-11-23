import { supabase } from './supabase';
import type { HiveTask } from './hiveTaskView';
const uuid=(value: unknown): value is string => typeof value==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
function task(value: unknown): value is HiveTask {
  if (!value || typeof value!=='object') return false;
  const row=value as Record<string,unknown>;
  if (typeof row.taskId!=='string' || !/^[a-f0-9]{48}$/.test(row.taskId) || typeof row.title!=='string' || !row.title.trim() || row.title.length>240 || !['planned','open','in_progress','waiting','blocked','done'].includes(row.status as string) || !(row.ownerId===null || uuid(row.ownerId)) || typeof row.revision!=='string' || !/^[a-f0-9]{64}$/.test(row.revision)) return false;
  if (row.dueDay===null) return true;
  if (typeof row.dueDay!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.dueDay)) return false;
  const date=new Date(row.dueDay+'T00:00:00Z');return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===row.dueDay;
}
/** Only the configured edge service provides tasks. Errors never become []. */
export async function loadHiveCanonicalTasks({memberId,communityId,vintage}:{memberId:string;communityId:string;vintage:number}):Promise<HiveTask[]> {
  const session=await supabase.auth.getSession();
  if (session.error || session.data.session?.user.id!==memberId || !uuid(communityId) || !Number.isInteger(vintage) || vintage<2027) throw new Error('Task access unavailable');
  const {data,error}=await supabase.functions.invoke('hive-vintage-tasks',{body:{operation:'list',communityId,vintage}});
  if (error || !data || !Array.isArray(data.tasks) || data.tasks.length>10000 || !data.tasks.every(task) || new Set(data.tasks.map((row:HiveTask)=>row.taskId)).size!==data.tasks.length) throw new Error('Tasks unavailable');
  return data.tasks;
}

export type HiveStatusCommand = {kind:'status';value:HiveTask['status'];revision:string;operationId:string};
/** An ambiguous response stays unconfirmed so a retry can retain its operation ID. */
export async function changeHiveCanonicalStatus(selection:{memberId:string;communityId:string;vintage:number},id:string,command:HiveStatusCommand):Promise<{kind:'confirmed'|'conflict'|'unconfirmed'}> {
  const session=await supabase.auth.getSession();
  if(session.error || session.data.session?.user.id!==selection.memberId || !uuid(selection.communityId) || !/^[a-f0-9]{48}$/.test(id)) return {kind:'unconfirmed'};
  const {data,error}=await supabase.functions.invoke('hive-vintage-tasks',{body:{operation:'change',communityId:selection.communityId,vintage:selection.vintage,id,command}});
  if (!error && data?.ok===true) return {kind:'confirmed'};
  const context=error && 'context' in error ? error.context : null;
  if(context instanceof Response && context.status===409) {
    try { const body=await context.clone().json(); if(body?.error==='conflict') return {kind:'conflict'}; } catch { /* keep uncertain */ }
  }
  return {kind:'unconfirmed'};
}
