// Exercise the actual Edge handler with isolated Supabase and mail doubles.
// No network, data store or email provider is contacted.
const fs=require('fs'),vm=require('vm'),assert=require('assert'),ts=require('typescript');
const file='supabase/functions/app-feedback/index.ts';
const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
let handler,scenario,rows,mails,callerHeader;const receipts=new Map();
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});
const modules={
 'https://deno.land/std@0.168.0/http/server.ts':{serve:fn=>handler=fn},
 'https://esm.sh/@supabase/supabase-js@2':{createClient:(_url,key,options)=>{
  if(key==='anon') {callerHeader=options.global.headers.Authorization;return {rpc:async()=>({data:scenario.area,error:scenario.areaError?{message:'unavailable'}:null})};}
  return {rpc:async(name,args)=>{assert.equal(name,'hive_save_annual_feedback');const previous=receipts.get(args.p_operation);if(previous){if(JSON.stringify(previous.payload)!==JSON.stringify(args.p_payload))return {data:null,error:{message:'mismatch'}};return {data:[{feedback_id:previous.id,created:false}],error:null}}const id='fixture-receipt';receipts.set(args.p_operation,{id,payload:args.p_payload});rows.push(args.p_payload);return {data:[{feedback_id:id,created:true}],error:null}},from:table=>{
   const chain={select:()=>chain,eq:()=>chain,maybeSingle:async()=>({data:table==='profiles'?{name:'Fixture',email:'test@example.org'}:table==='communities'?{name:'Tech HIVE'}:scenario.legacy?{community_id:'community',communities:{name:'Old HIVE'}}:null,error:null}),insert:record=>{rows.push(record);return chain},single:async()=>({data:{id:'fixture-id',created_at:'2026-11-23'},error:null})};return chain;
  }};
 }},
 '../_shared/cors.ts':{handleCors:()=>null,jsonResponse:json,errorResponse:(message,status=400)=>json({error:message},status)},
 '../_shared/auth.ts':{verifySupabaseJwt:async()=>({userId:'fixture-user',token:'verified-token'}),isAuthError:()=>false},
 'https://deno.land/std@0.168.0/encoding/base64.ts':{encode:()=>''},
 '../_shared/feedbackAttachments.ts':{validateFeedbackAttachmentList:()=>[],feedbackAttachmentsHtml:()=>'',FeedbackAttachmentValidationError:class extends Error{}},
 '../_shared/hiveMark.ts':{hiveMark:()=>({accent:'#000'}),hiveSealImg:()=>''},
};
const env={SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'service',SUPABASE_ANON_KEY:'anon',RESEND_API_KEY:'fixture'};
const context={exports:{},require:name=>{if(!modules[name])throw Error(`Unexpected import ${name}`);return modules[name]},Deno:{env:{get:key=>env[key]}},Response,Request,console,fetch:async(_url,options)=>{mails.push(JSON.parse(options.body));return {ok:true}},Uint8Array};
vm.runInNewContext(js,context,{filename:file});
async function send(payload,setup={}){scenario=setup;rows=[];mails=[];callerHeader=null;const response=await handler(new Request('https://example.invalid',{method:'POST',headers:{Authorization:'Bearer fixture','Content-Type':'application/json'},body:JSON.stringify(payload)}));return {status:response.status,body:await response.json(),rows,mails,callerHeader};}
(async()=>{
 const base={message:'Fixture report',where_in_app:'Meeting Helper',community_id:'community'};
 let result=await send({...base,vintage:2027},{area:'tech'});
 assert.equal(result.status,200);assert.equal(result.rows.length,1);assert.equal(result.rows[0].vintage,2027);assert.equal(result.rows[0].community_id,'community');assert.equal(result.rows[0].where_in_app,'Meeting Helper');assert.equal(result.callerHeader,'Bearer verified-token');assert.match(result.mails[0].html,/Tech HIVE · 2027/);
 const op='11111111-1111-4111-8111-111111111111';
 result=await send({...base,vintage:2027,operation_id:op},{area:'tech'});assert.equal(result.status,200);assert.equal(result.rows.length,1);assert.equal(result.mails.length,1);
 result=await send({...base,vintage:2027,operation_id:op},{area:'tech'});assert.equal(result.status,200);assert.equal(result.rows.length,0);assert.equal(result.mails.length,0);assert.equal(result.body.emailed,false);
 result=await send({...base,message:'different',vintage:2027,operation_id:op},{area:'tech'});assert.equal(result.status,500);assert.equal(result.mails.length,0);
 result=await send({...base,vintage:2027},{area:null});assert.equal(result.status,403);assert.equal(result.rows.length,0);assert.equal(result.mails.length,0);
 result=await send({...base,vintage:2027},{areaError:true});assert.equal(result.status,503);assert.equal(result.rows.length,0);assert.equal(result.mails.length,0);
 result=await send({...base,vintage:2027,community_id:null},{area:'tech'});assert.equal(result.status,400);assert.equal(result.rows.length,0);
 result=await send(base,{legacy:true});assert.equal(result.status,200);assert.equal(result.rows[0].community_id,'community');assert.ok(!('vintage' in result.rows[0]));assert.match(result.mails[0].html,/Old HIVE/);
 console.log('PASS: annual feedback handler checks caller membership, preserves page and vintage, rejects unauthorized or unavailable scope, and keeps legacy filing. Mail was simulated.');
})().catch(error=>{console.error(error);process.exitCode=1});
