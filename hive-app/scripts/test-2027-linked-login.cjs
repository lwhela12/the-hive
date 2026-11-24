// Run against a fresh synthetic 2027 web export; the shared fixture blocks external traffic.
const {spawnSync}=require('child_process');
const path=require('path');
for(const route of ['/vintage-event','/vintage-meeting-guide']){
 const destination=route+'?communityId=22222222-2222-4222-8222-222222222222&eventId=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 const result=spawnSync(process.execPath,[path.join(__dirname,'test-2027-export-deep-link.cjs')],{stdio:'inherit',env:{...process.env,HIVE_TEST_UNSAFE:'0',HIVE_TEST_DESTINATION:destination}});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status??1);
}
