// Exercise the auth shell's real initialization callback with deferred database responses.
const fs=require('fs'),path=require('path'),vm=require('vm');
const ts=require('typescript');
const source=fs.readFileSync(path.join(__dirname,'../app/_layout.tsx'),'utf8');
const start=source.indexOf('const initializeUserData = useCallback('),end=source.indexOf('\n  }, []);',start);
if(start<0||end<0)throw Error('auth initialization callback not found');
const fragment=source.slice(start,end)+'\n  }, []);\nthis.initializeUserData = initializeUserData;';
const js=ts.transpileModule(fragment,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.None}}).outputText;
const requests=[], changes=[];let refs;
const state=(name)=>(value)=>changes.push([name,value]);
const sandbox={console,process:{env:{EXPO_PUBLIC_HIVE_VINTAGE:'2027'}},useCallback:f=>f,withDeadline:x=>x,SESSION_DEADLINE_MS:1000,
 initializingRef:{current:false},initializingUserIdRef:{current:null},membershipLoadGenerationRef:{current:0},
 setStartupFailure:state('failure'),setProfile:state('profile'),setMemberships:state('memberships'),setCommunity:state('community'),setCommunityId:state('communityId'),setCommunityRole:state('role'),setHivePickerOpen:state('picker'),setLoading:state('loading'),setWholeHive:state('wide'),
 chooseAnnualMembership:(items,id)=>items.find(x=>x.community_id===id)||items[0]||null,AsyncStorage:{getItem:async()=>null},
 supabase:{from:()=>({select:()=>({eq:()=>({single:async()=>({data:{id:'member'},error:null})})})}),rpc:()=>new Promise(resolve=>requests.push(resolve))}
};
vm.runInNewContext(js,sandbox);const user={id:'member'};
(async()=>{
 const old=sandbox.initializeUserData('member',user);await Promise.resolve();
 // refreshProfile deliberately starts a new check while the first is pending.
 sandbox.initializingRef.current=false;sandbox.initializingUserIdRef.current=null;
 const fresh=sandbox.initializeUserData('member',user);await Promise.resolve();
 if(requests.length!==2)throw Error('expected two independent checks');
 requests[1]({data:[],error:null});await fresh;
 if(!changes.some(([name,value])=>name==='communityId'&&value===null)||!changes.some(([name,value])=>name==='memberships'&&Array.isArray(value)&&value.length===0))throw Error('revocation did not clear selected HIVE');
 const marker=changes.length;
 requests[0]({data:[{community_id:'old-hive',role:'member',community:{id:'old-hive'}}],error:null});await old;
 if(changes.slice(marker).some(([name])=>['memberships','communityId','community','role'].includes(name)))throw Error('older result overwrote new membership state');
 const pending=sandbox.initializeUserData('member',user);await Promise.resolve();sandbox.membershipLoadGenerationRef.current++;sandbox.initializingUserIdRef.current=null;sandbox.initializingRef.current=false;const before=changes.length;
 requests[2]({data:[{community_id:'old-hive',role:'member',community:{id:'old-hive'}}],error:null});await pending;
 if(changes.slice(before).some(([name])=>['memberships','communityId','community','role','profile'].includes(name)))throw Error('signed-out request restored access');
 const failed=sandbox.initializeUserData('member',user);await Promise.resolve();const previous=changes.length;requests[3]({data:null,error:{message:'offline'}});await failed;
 if(!changes.slice(previous).some(([name,value])=>name==='failure'&&value==='connection'))throw Error('failed membership check not reported as connection problem');
 if(changes.slice(previous).some(([name,value])=>name==='memberships'&&Array.isArray(value)&&value.length===0))throw Error('connection failure was reported as revocation');
 const remaining=sandbox.initializeUserData('member',user);await Promise.resolve();const prior=changes.length;requests[4]({data:[{community_id:'remaining-hive',role:'member',community:{id:'remaining-hive'}}],error:null});await remaining;
 if(!changes.slice(prior).some(([name,value])=>name==='communityId'&&value==='remaining-hive'))throw Error('remaining HIVE not selected');
 console.log('PASS: removal clears or changes the selected HIVE, stale responses cannot restore it, and connection failure is distinct.');
})().catch(e=>{console.error(e);process.exitCode=1});
