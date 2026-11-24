// Exercise an unsigned invitation through the exported web login using synthetic data.
// The shared fixture blocks every external request; no provider or real invite is used.
const {spawnSync}=require('child_process');
const path=require('path');
const result=spawnSync(process.execPath,[path.join(__dirname,'test-2027-export-deep-link.cjs')],{
  stdio:'inherit',
  env:{...process.env,HIVE_TEST_UNSAFE:'0',HIVE_TEST_DESTINATION:'/annual-invite?token=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'},
});
if(result.error)throw result.error;
if(result.status!==0)process.exit(result.status??1);
