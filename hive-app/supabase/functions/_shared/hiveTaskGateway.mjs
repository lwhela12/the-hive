// The runtime supplies a verified-HIVE-token authorizer and the canonical DNA
// provider. Neither credentials nor a project name may come from the caller.
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
const taskId = value => typeof value === 'string' && /^[a-f0-9]{48}$/.test(value);
const validScope = scope => !!(scope && uuid(scope.subject) && typeof scope.project === 'string' && scope.project.trim() === scope.project && scope.project.length > 0 && scope.project.length <= 100);
function projectTask(row,project) {
  if (!row || !taskId(row.taskId) || row.project!==project || typeof row.title!=='string' || !row.title.trim() || row.title.length>240 || !['planned','open','in_progress','waiting','blocked','done'].includes(row.status) || !(row.ownerId===null || uuid(row.ownerId)) || !/^[a-f0-9]{64}$/.test(row.revision??'')) return null;
  if (row.dueDay!==null) {
    if (typeof row.dueDay!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.dueDay)) return null;
    const date=new Date(row.dueDay+'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==row.dueDay) return null;
  }
  return {taskId:row.taskId,title:row.title,status:row.status,ownerId:row.ownerId,dueDay:row.dueDay,revision:row.revision};
}
// Status changes are the first supported mutation. Other task edits must get
// their own validated contracts before the gateway accepts them.
function validCommand(command) {
  return !!(command && typeof command==='object' && !Array.isArray(command)
    && Object.keys(command).sort().join(',')==='kind,operationId,revision,value'
    && command.kind==='status' && ['planned','open','in_progress','waiting','blocked','done'].includes(command.value)
    && uuid(command.operationId) && /^[a-f0-9]{64}$/.test(command.revision??''));
}
const sameScope = (a,b) => validScope(a) && validScope(b) && a.subject === b.subject && a.project === b.project;

export function createHiveTaskGateway({authorize,provider}) {
  if (typeof authorize !== 'function' || !provider || !['list','read','change'].every(k => typeof provider[k] === 'function')) throw new Error('Missing gateway dependencies');
  async function scopeFor(token, communityId, vintage) {
    if (typeof token !== 'string' || !token || !uuid(communityId) || !Number.isInteger(vintage) || vintage < 2027 || vintage > 9999) return null;
    const scope = await authorize({token,communityId,vintage});
    return validScope(scope) ? scope : null;
  }
  async function allowedAgain(initial, token, communityId, vintage) {
    return sameScope(initial, await scopeFor(token,communityId,vintage));
  }
  async function list({token,communityId,vintage}) {
    const scope=await scopeFor(token,communityId,vintage);
    if (!scope) return {status:403};
    const rows=await provider.list({project:scope.project,communityId,vintage});
    if (!Array.isArray(rows) || rows.length>10000) return {status:503};
    const tasks=rows.map(row=>projectTask(row,scope.project));
    if (tasks.some(row=>!row) || new Set(tasks.map(row=>row.taskId)).size!==tasks.length) return {status:503};
    if (!await allowedAgain(scope,token,communityId,vintage)) return {status:403};
    return {status:200,tasks};
  }
  async function read({token,communityId,vintage,id}) {
    if (!taskId(id)) return {status:400};
    const scope=await scopeFor(token,communityId,vintage);
    if (!scope) return {status:403};
    const record=await provider.read(id,{project:scope.project,communityId,vintage});
    if (!record || record.taskId!==id || record.project!==scope.project) return {status:404};
    const task=projectTask(record,scope.project);
    if (!task) return {status:503};
    if (!await allowedAgain(scope,token,communityId,vintage)) return {status:403};
    return {status:200,task};
  }
  async function change({token,communityId,vintage,id,command}) {
    if (!taskId(id) || !validCommand(command)) return {status:400};
    const scope=await scopeFor(token,communityId,vintage);
    if (!scope) return {status:403};
    const record=await provider.read(id,{project:scope.project,communityId,vintage});
    if (!record || record.taskId!==id || record.project!==scope.project) return {status:404};
    if (!await allowedAgain(scope,token,communityId,vintage)) return {status:403};
    // The provider is responsible for revision and idempotency checks, and must
    // invoke authorizeWrite immediately before its actual canonical write.
    const authorizeWrite = async () => allowedAgain(scope,token,communityId,vintage);
    return provider.change({subject:scope.subject,project:scope.project,communityId,vintage,taskId:id,command,authorizeWrite});
  }
  return {list,read,change};
}
