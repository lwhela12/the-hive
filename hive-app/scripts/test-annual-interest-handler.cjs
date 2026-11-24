// Actual handler with fake verification and database; no network or real data.
const fs=require('fs'),vm=require('vm'),assert=require('assert'),ts=require('typescript');
const src=fs.readFileSync('supabase/functions/annual-interest/index.ts','utf8');
const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
let handler,verification,writes,verifyCalls,dbResult;
const env={HIVE_2027_INTEREST_ENABLED:'true',HIVE_INTEREST_TURNSTILE_SECRET:'fixture-secret',HIVE_INTEREST_TURNSTILE_HOSTNAME:'hive.example.invalid',SUPABASE_URL:'https://db.example.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture-service'};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
const modules={
 'https://deno.land/std@0.168.0/http/server.ts':{serve:fn=>handler=fn},
 'https://esm.sh/@supabase/supabase-js@2':{createClient:()=>({rpc:async(name,args)=>{assert.equal(name,'hive_submit_2027_interest');writes.push(args);return dbResult}})},
 '../_shared/cors.ts':{handleCors:()=>null,jsonResponse:json,errorResponse:(message,status=400)=>json({error:message},status)},
};
const ctx={exports:{},require:name=>{if(!modules[name])throw Error(name);return modules[name]},Deno:{env:{get:key=>env[key]}},Response,Request,AbortSignal,TextDecoder,console,fetch:async(url,options)=>{verifyCalls++;assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');const body=JSON.parse(options.body);assert.equal(body.secret,'fixture-secret');return {ok:true,json:async()=>verification}}};vm.runInNewContext(js,ctx);
async function send(payload,status='received'){writes=[];verifyCalls=0;dbResult={data:status,error:null};const res=await handler(new Request('https://hive.example.invalid/interest',{method:'POST',body:JSON.stringify(payload)}));return {status:res.status,body:await res.json(),writes,verifyCalls}}
(async()=>{const input={area:'legacy',email:'Test@Example.invalid',name:'Fixture',message:'Hello',turnstileToken:'fixture-token'};verification={success:true,hostname:'hive.example.invalid',action:'hive-2027-interest'};
 let r=await send(input);assert.equal(r.status,200);assert.equal(r.body.status,'received');assert.equal(r.writes.length,1);assert.equal(r.writes[0].p_email,'test@example.invalid');
 r=await send(input,'busy');assert.equal(r.status,429);assert.match(r.body.error,/try again later/i);
 r=await send(input,'unavailable');assert.equal(r.status,503);
 env.HIVE_2027_INTEREST_ENABLED='false';r=await send(input);assert.equal(r.status,503);assert.equal(r.verifyCalls,0);assert.equal(r.writes.length,0);env.HIVE_2027_INTEREST_ENABLED='true';
 for(const bad of [{success:false},{success:true,hostname:'elsewhere.invalid',action:'hive-2027-interest'},{success:true,hostname:'hive.example.invalid',action:'other'},null]){verification=bad;r=await send(input);assert.equal(r.status,403);assert.equal(r.writes.length,0)}
 verification={success:true,hostname:'hive.example.invalid',action:'hive-2027-interest'};r=await send({...input,email:'a@b@example.invalid'});assert.equal(r.status,400);assert.equal(r.verifyCalls,0);assert.equal(r.writes.length,0);
 r=await send({...input,message:'😀'.repeat(2100)});assert.equal(r.status,413);assert.equal(r.verifyCalls,0);assert.equal(r.writes.length,0);
 r=await send({...input,message:'😀'.repeat(1000)});assert.equal(r.status,200);assert.equal(r.writes.length,1);
 console.log('PASS: disabled or unverified annual intake never writes; verified requests call only the private intake adapter. No network was used.');
})().catch(error=>{console.error(error);process.exitCode=1});
