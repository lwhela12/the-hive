import {projectHiveDnaGrid} from './hiveDnaProjection.mjs';
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
/** Trusted server only: the grid reader must verify file identity and owner grant. */
export function createHiveDnaReader({serviceClient,fetchVerifiedGrid}) {
 if(!serviceClient || typeof serviceClient.from!=='function' || typeof fetchVerifiedGrid!=='function')throw Error('reader_not_configured');
 return async ({communityId,vintage,project})=>{
  if(!uuid(communityId)||!Number.isInteger(vintage)||vintage<2027||typeof project!=='string'||!project.trim())throw Error('invalid_scope');
  const mapping=await serviceClient.from('hive_vintage_task_owner_mapping').select('dna_owner,user_id').eq('community_id',communityId).eq('vintage',vintage);
  if(mapping.error||!Array.isArray(mapping.data)||mapping.data.length>500)throw Error('mapping_unavailable');
  const owners=new Map();
  for(const row of mapping.data) {
   if(typeof row.dna_owner!=='string'||!row.dna_owner.trim()||row.dna_owner!==row.dna_owner.trim()||!uuid(row.user_id)||owners.has(row.dna_owner))throw Error('invalid_mapping');
   owners.set(row.dna_owner,row.user_id);
  }
  const rows=await fetchVerifiedGrid();
  return projectHiveDnaGrid(rows,project,owners);
 };
}
