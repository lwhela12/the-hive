// Read adapter for the gateway. A write implementation is deliberately not
// supplied until the canonical store supports revision fencing and receipts.
export function createHiveDnaProvider({readProject}) {
 if(typeof readProject!=='function')throw Error('reader_not_configured');
 return {
  list: scope => readProject(scope),
  async read(id,scope) {
   const records=await readProject(scope);
   const matches=records.filter(record=>record.taskId===id);
   if(matches.length>1)throw Error('duplicate_task');
   return matches[0]??null;
  },
  async change() { return {status:503,code:'unavailable'}; },
 };
}
