#!/usr/bin/env node
// Trusted operator only. This script does nothing without an explicit project,
// service credential and a single pre-existing copy-job ID.
const {createClient} = require('@supabase/supabase-js');
const {processFileCopy} = require('./lib/vintage-file-storage.cjs');
function configuration(env, args) {
  const ref=env.HIVE_COPY_PROJECT_REF, key=env.HIVE_COPY_SERVICE_KEY, url=env.HIVE_COPY_SUPABASE_URL;
  const id=args[0];
  if (args.length !== 1 || !/^[a-z0-9]{20}$/.test(ref ?? '') || !key || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id ?? '')) throw new Error('Provide the exact project, service credential and one copy job.');
  let parsed;try { parsed=new URL(url); } catch { throw new Error('Invalid Supabase URL.'); }
  if (parsed.protocol !== 'https:' || parsed.hostname !== `${ref}.supabase.co` || parsed.port || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) throw new Error('Supabase URL does not match the selected project.');
  return {url:parsed.origin,key,id};
}
async function main(env=process.env,args=process.argv.slice(2)) {
  const {url,key,id}=configuration(env,args);
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  await processFileCopy(client,id);
  console.log('File copied and verified.');
}
if (require.main === module) main().catch(error=>{console.error(error instanceof Error?error.message:'File copy failed.');process.exitCode=1});
module.exports={configuration,main};
