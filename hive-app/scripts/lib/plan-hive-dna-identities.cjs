const {createHash,randomBytes}=require('node:crypto');
const header=['Project','Outcome / thought','Type','Status','Next step / dependency','Owner','Date / type','Context / verification','Source','Task ID'];
const projects=new Set(['HIVE / 2027 Legacy HIVE','HIVE / 2027 Tech HIVE']);
const fingerprint=row=>createHash('sha256').update(JSON.stringify(Array.from({length:10},(_,i)=>row[i]??''))).digest('hex');
/** Dry run only. The returned plan is not a write or authorization to write. */
function planHiveDnaIdentities(rows,makeId=()=>randomBytes(24).toString('hex')) {
 if(!Array.isArray(rows)||!header.every((h,i)=>rows[0]?.[i]===h))throw Error('Unexpected DNA headers');
 const known=new Set(), plan=[], sourceCounts=new Map();
 for(const row of rows.slice(1)) {
  if(!Array.isArray(row)||!row.every(value=>typeof value==='string'))throw Error('Unexpected DNA row');
  const id=row[9]??'';if(id){if(!/^[a-f0-9]{48}$/.test(id)||known.has(id))throw Error('Existing task ID needs review');known.add(id);}
  if(projects.has(row[0])) {const hash=fingerprint(row);sourceCounts.set(hash,(sourceCounts.get(hash)??0)+1);}
 }
 for(let i=1;i<rows.length;i++) {
  const row=rows[i];if(!projects.has(row[0])||row[9])continue;
  const before=fingerprint(row);if(sourceCounts.get(before)!==1)throw Error('Ambiguous identical source rows');
  const id=makeId();if(!/^[a-f0-9]{48}$/.test(id)||known.has(id))throw Error('Generated task ID collision');known.add(id);
  plan.push({project:row[0],rowIndex:i+1,before,id});
 }
 return plan;
}
// This is a snapshot check, not an atomic write precondition.
function rowStillMatches(row,item){return Array.isArray(row)&&projects.has(item?.project)&&row[0]===item.project&&!(row[9]??'')&&fingerprint(row)===item.before;}
module.exports={planHiveDnaIdentities,rowStillMatches};
