// Convert a verified native DNA grid to a single HIVE's task feed. This module
// does not authenticate, fetch credentials, mutate, or grant access.
const headers=['Project','Outcome / thought','Type','Status','Next step / dependency','Owner','Date / type','Context / verification','Source','Task ID','Effective Status','Focus','Date kind','Date','Checklist','Last detail operation','Creation operation'];
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s);
const statuses=new Map([['planned','planned'],['open','open'],['in progress','in_progress'],['in_progress','in_progress'],['waiting','waiting'],['waiting / later','waiting'],['blocked','blocked'],['done','done'],['complete','done'],['completed','done']]);
const encoder=new TextEncoder();
async function revision(row){const digest=await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(row)));return [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');}
/** Refuse ambiguous identities, legacy/unmanaged rows or dates rather than hiding them. */
export async function projectHiveDnaGrid(rows,project,owners) {
 if(!Array.isArray(rows)||rows.length>10000||!Array.isArray(rows[0])||!headers.every((h,i)=>rows[0][i]===h)||typeof project!=='string'||!project.trim()||!(owners instanceof Map))throw Error('invalid_grid');
 const results=[],ids=new Set(),globalIds=new Map();
 for(const row of rows.slice(1)) {
  if(!Array.isArray(row)||row.length>17||!row.every(value=>typeof value==='string'))throw Error('invalid_row');
  const key=row[9]??'';if(/^[a-f0-9]{48}$/.test(key))globalIds.set(key,(globalIds.get(key)??0)+1);
 }
 for(const row of rows.slice(1)) {
  if(!Array.isArray(row)||row.length>17||!row.every(value=>typeof value==='string'))throw Error('invalid_row');
  if((row[0]??'').trim()!==project)continue;
  const title=(row[1]??'').trim(),status=statuses.get((row[3]??'').trim().toLowerCase()),id=row[9]??'',owner=(row[5]??'').trim(),day=(row[13]??'').trim();
  if(!title||title.length>240||!status||!/^[a-f0-9]{48}$/.test(id)||ids.has(id)||globalIds.get(id)!==1)throw Error('unmanaged_task');
  if(owner && (!owners.has(owner)||!uuid(owners.get(owner))))throw Error('unmapped_owner');
  if(day){const date=new Date(day+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==day||!row[12])throw Error('invalid_date');}
  else if(row[12] || row[6])throw Error('unmanaged_date');
  // Include every source cell, including status and checklist, in the revision.
  ids.add(id);results.push({taskId:id,project,title,status,ownerId:owner?owners.get(owner):null,dueDay:day||null,revision:await revision(row)});
 }
 return results;
}
