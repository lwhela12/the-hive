const fs=require('fs'),vm=require('vm'),assert=require('assert'),ts=require('typescript');
(async()=>{let handler,runs=0;const env={HIVE_BOARD_EMAIL_WORKER_ENABLED:'false',HIVE_BOARD_EMAIL_EVENTS_ENABLED:'true',HIVE_BOARD_WEBHOOK_SECRET:'fixture',RESEND_API_KEY:'fixture',HIVE_BOARD_EMAIL_FROM:'fixture@example.invalid',HIVE_2027_APP_ORIGIN:'https://hive.example.invalid'};
 // Use the actual library with entirely synthetic local environment values.
 process.env.SUPABASE_URL='https://fixture.invalid';process.env.SUPABASE_SECRET_KEYS=JSON.stringify({default:'sb_secret_fixture'});process.env.SUPABASE_PUBLISHABLE_KEYS=JSON.stringify({default:'sb_publishable_fixture'});
 const {withSupabase}=require(process.env.HIVE_SUPABASE_SERVER_FIXTURE||'/private/tmp/hive-server-sdk/node_modules/@supabase/server/dist/index.cjs');
 const modules={'npm:@supabase/server@1.9.2':{withSupabase},'../_shared/annualBoardRepository.mjs':{createAnnualBoardRepository:()=>({})},'../_shared/annualVerifiedEmail.mjs':{createVerifiedEmailResolver:()=>()=>null},'../_shared/annualResendBoardProvider.mjs':{createResendBoardProvider:()=>({})},'../_shared/annualBoardEmailWorker.mjs':{runAnnualBoardEmailWorker:async()=>{runs++;return {processed:0,accepted:0,held:0}}}};
 const js=ts.transpileModule(fs.readFileSync('supabase/functions/annual-board-email-worker/index.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 vm.runInNewContext(js,{exports:{},require:name=>{if(!modules[name])throw Error(name);return modules[name]},Deno:{serve:fn=>handler=fn,env:{get:name=>env[name]}},Response});
 const request=(key,method='POST')=>new Request('https://fixture.invalid/',{method,headers:key?{apikey:key}:{}});
 assert.equal((await handler(request(''))).status,401);assert.equal(runs,0);
 assert.equal((await handler(request('wrong-key'))).status,401);assert.equal(runs,0);
 assert.equal((await handler(request('sb_secret_fixture'))).status,503);assert.equal(runs,0);
 env.HIVE_BOARD_EMAIL_WORKER_ENABLED='true';env.HIVE_BOARD_EMAIL_EVENTS_ENABLED='false';assert.equal((await handler(request('sb_secret_fixture'))).status,503);assert.equal(runs,0);
 env.HIVE_BOARD_EMAIL_EVENTS_ENABLED='true';assert.equal((await handler(request('sb_secret_fixture','GET'))).status,405);assert.equal(runs,0);
 assert.equal((await handler(request('sb_secret_fixture'))).status,200);assert.equal(runs,1);
 const config=fs.readFileSync('supabase/config.toml','utf8');assert.match(config,/\[functions\.annual-board-email-worker\]\s*\nverify_jwt\s*=\s*false/);
 console.log('PASS: actual Supabase wrapper rejects missing/wrong keys; disabled and event-configuration gates protect worker invocation.');
})().catch(e=>{console.error(e);process.exitCode=1});
