import {projectHiveDnaGrid} from './hiveDnaProjection.mjs';
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
/** Trusted server only: the grid reader must verify file identity and owner grant. */
export function createHiveDnaReader({serviceClient,fetchVerifiedGrid}) {
 if(!serviceClient || typeof serviceClient.rpc!=='function' || typeof fetchVerifiedGrid!=='function')throw Error('reader_not_configured');
 return async ({communityId,vintage,project})=>{
  if(!uuid(communityId)||!Number.isInteger(vintage)||vintage<2027||typeof project!=='string'||!project.trim())throw Error('invalid_scope');
  async function activeMappings(){
  const mapping=await serviceClient.rpc('hive_active_task_owner_mappings',{p_community:communityId,p_vintage:vintage});
  if(mapping.error||!Array.isArray(mapping.data)||mapping.data.length>500)throw Error('mapping_unavailable');
  const owners=new Map();
  for(const row of mapping.data) {
   if(typeof row.dna_owner!=='string'||!row.dna_owner.trim()||row.dna_owner!==row.dna_owner.trim()||!uuid(row.user_id)||owners.has(row.dna_owner))throw Error('invalid_mapping');
   owners.set(row.dna_owner,row.user_id);
  }
  return owners;
  }
  const owners=await activeMappings();
  const rows=await fetchVerifiedGrid();
  const tasks=await projectHiveDnaGrid(rows,project,owners);
  const rechecked=await activeMappings();
  if(owners.size!==rechecked.size||[...owners].some(([label,id])=>rechecked.get(label)!==id))throw Error('mapping_changed');
  return tasks;
 };
}
