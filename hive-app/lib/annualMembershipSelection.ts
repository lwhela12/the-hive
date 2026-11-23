/** Fail closed on malformed annual membership data; never fall back to old roles. */
export function chooseAnnualMembership<T extends {community_id:string;role:string;community:{id:string;name:string;slug:string}}>(rows:T[],remembered:string|null):T|null {
 if (!Array.isArray(rows) || rows.some(row=>!row || !row.community_id || !row.community || row.community.id!==row.community_id || typeof row.community.name!=='string' || !row.community.name.trim() || typeof row.community.slug!=='string' || !row.community.slug.trim() || !['member','admin'].includes(row.role)) || new Set(rows.map(row=>row.community_id)).size!==rows.length) throw new Error('Annual membership data unavailable');
 return rows.find(row=>row.community_id===remembered)??rows[0]??null;
}
