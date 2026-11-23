#!/usr/bin/env node
// Explicit project, trusted service credential, and one pre-existing job required.
const {createClient}=require('@supabase/supabase-js');
const {configuration}=require('./run-vintage-file-copy.cjs');
const {processLegacyFile}=require('./lib/legacy-file-storage.cjs');
async function main(env=process.env,args=process.argv.slice(2)) {
  const {url,key,id}=configuration(env,args);
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  await processLegacyFile(client,id,env.HIVE_COPY_PROJECT_REF);
  console.log('Legacy file copied and verified.');
}
if(require.main===module) main().catch(error=>{console.error(error instanceof Error?error.message:'Legacy file import failed.');process.exitCode=1});
module.exports={main};
