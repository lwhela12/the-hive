// Actual local Edge handler + disposable PostgreSQL receipt and owner recovery.
// Authentication, storage objects, and mail provider are simulated. No network.
const fs=require('fs'),vm=require('vm'),assert=require('assert'),ts=require('typescript'),{execFileSync}=require('child_process');
const [psql,socket]=process.argv.slice(2),actor='00000000-0000-4000-8000-000000000004',community='11111111-1111-4111-8111-111111111111',operation='99999999-1111-4111-8111-111111111111';
const quote=value=>"'"+String(value).replace(/'/g,"''")+"'";
function sql(query){return execFileSync(psql,['-X','-h',socket,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-c',query],{encoding:'utf8'}).trim().split('\n').at(-1)}
let handler,mails=0;const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});
const modules={
 'https://deno.land/std@0.168.0/http/server.ts':{serve:fn=>handler=fn},
 'https://esm.sh/@supabase/supabase-js@2':{createClient:(_url,key)=>key==='anon'?{rpc:async()=>({data:'legacy',error:null})}:{rpc:async(name,args)=>{try{assert.equal(name,'hive_save_annual_feedback');const q=`set role service_role; select row_to_json(x) from ${name}(${quote(args.p_actor)}::uuid,${quote(args.p_operation)}::uuid,${quote(JSON.stringify(args.p_payload))}::jsonb) x`;return {data:[JSON.parse(sql(q))],error:null}}catch(e){return {data:null,error:{message:e.message}}}},from:table=>{const chain={select:()=>chain,eq:()=>chain,maybeSingle:async()=>({data:table==='profiles'?{name:'Fixture',email:'fixture@example.test'}:{name:'Legacy HIVE'},error:null})};return chain}}},
 '../_shared/cors.ts':{handleCors:()=>null,jsonResponse:json,errorResponse:(message,status=400)=>json({error:message},status)},
 '../_shared/auth.ts':{verifySupabaseJwt:async()=>({userId:actor,token:'test-token'}),isAuthError:()=>false},
 'https://deno.land/std@0.168.0/encoding/base64.ts':{encode:()=>''},
 '../_shared/feedbackAttachments.ts':{validateFeedbackAttachmentList:()=>[],feedbackAttachmentsHtml:()=>'',FeedbackAttachmentValidationError:class extends Error{}},
 '../_shared/hiveMark.ts':{hiveMark:()=>({accent:'#000'}),hiveSealImg:()=>''},
};
const js=ts.transpileModule(fs.readFileSync('supabase/functions/app-feedback/index.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
vm.runInNewContext(js,{exports:{},require:n=>{if(!modules[n])throw Error(n);return modules[n]},Deno:{env:{get:k=>({SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'service',SUPABASE_ANON_KEY:'anon',RESEND_API_KEY:'test'})[k]}},Response,Request,console,fetch:async()=>{mails++;return {ok:true}},Uint8Array});
async function send(){const r=await handler(new Request('https://example.invalid',{method:'POST',body:JSON.stringify({message:'Integrated feedback fixture',kind:'bug',community_id:community,vintage:2027,operation_id:operation,where_in_app:'Meeting guide'})}));assert.equal(r.status,200);return r.json()}
(async()=>{const first=await send(),second=await send();assert.equal(first.id,second.id);assert.equal(mails,1);assert.equal(second.emailed,false);const owner=`set role authenticated; select set_config('request.jwt.claim.sub',${quote(actor)},false); `;assert.equal(sql(owner+`select count(*) from hive_annual_feedback_recovery(${quote(community)}::uuid) where feedback_id=${quote(first.id)}::uuid`),'1');assert.equal(sql(owner+`select hive_mark_annual_feedback_read(${quote(community)}::uuid,${quote(first.id)}::uuid)`),'read');assert.equal(sql(`select count(*) from app_feedback where message='Integrated feedback fixture'`),'1');console.log('PASS: actual handler and disposable DB save once, simulate one email, recover as owner and mark read.');})().catch(e=>{console.error(e);process.exitCode=1});
