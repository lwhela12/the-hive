// Isolated fixture: capture the server and replace every network request.
const notice='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',user='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',receipt='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const values:Record<string,string>={SUPABASE_URL:'https://fixture.invalid',SUPABASE_SECRET_KEYS:JSON.stringify({default:'sb_secret_fixture'}),SUPABASE_PUBLISHABLE_KEYS:JSON.stringify({default:'sb_publishable_fixture'}),HIVE_BOARD_EMAIL_WORKER_ENABLED:'true',HIVE_BOARD_EMAIL_EVENTS_ENABLED:'true',HIVE_BOARD_WEBHOOK_SECRET:'fixture',RESEND_API_KEY:'fixture',HIVE_BOARD_EMAIL_FROM:'HIVE <hive@example.invalid>',HIVE_2027_APP_ORIGIN:'https://hive.example.invalid'};
for(const [key,value] of Object.entries(values))Deno.env.set(key,value);
let handler:((r:Request)=>Promise<Response>)|undefined,claims=0,sends=0,lookups=0,eligible=true;
// @ts-ignore fixture captures the server instead of binding a port
Deno.serve=fn=>{handler=fn;return {}};
globalThis.fetch=async(input,init)=>{
 const url=new URL(input instanceof Request?input.url:String(input));let data:unknown;
 if(url.origin==='https://fixture.invalid'&&url.pathname.startsWith('/rest/v1/rpc/')){
  const rpc=url.pathname.split('/').pop();
  if(rpc==='hive_claim_board_email_batch')data=++claims===1?[{notice_id:notice}]:[];
  else if(rpc==='hive_claim_board_notice')data='acquired';
  else if(rpc==='hive_board_notice_candidate')data=[{recipient:user,community_id:user,channel:'email',board_key:'help',post_id:notice,reply_id:null}];
  else if(rpc==='hive_begin_board_notice_send')data='started';
  else if(rpc==='hive_recheck_board_notice_send')data=eligible?'eligible':'not_eligible';
  else if(rpc==='hive_mark_board_notice_uncertain')data='uncertain';
  else if(rpc==='hive_finish_board_notice_send')data='accepted';
  else throw Error(`Unexpected fixture RPC ${rpc}`);
 }else if(url.origin==='https://fixture.invalid'&&url.pathname===`/auth/v1/admin/users/${user}`){lookups++;data={id:user,email:'member@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z'}}
 else if(url.origin==='https://api.resend.com'&&url.pathname==='/emails'){
  sends++;const request=JSON.parse(String(init?.body));if(request.to?.[0]!=='member@example.invalid'||request.tags?.[0]?.value!==notice)throw Error('Unexpected simulated email');data={id:receipt};
 }else throw Error(`Unexpected network target ${url.origin}${url.pathname}`);
 return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
};
await import('../supabase/functions/annual-board-email-worker/index.ts');
if(!handler)throw Error('Worker handler missing');
const response=await handler(new Request('https://fixture.invalid/',{method:'POST',headers:{apikey:'sb_secret_fixture'}}));
const result=await response.json();
if(response.status!==200||result.processed!==1||result.accepted!==1||result.held!==0||sends!==1||lookups!==2)throw Error(`Unexpected fixture result ${response.status} ${JSON.stringify(result)} ${sends}/${lookups}`);
claims=0;sends=0;lookups=0;eligible=false;
const withheld=await handler(new Request('https://fixture.invalid/',{method:'POST',headers:{apikey:'sb_secret_fixture'}}));
const withheldResult=await withheld.json();
if(withheld.status!==200||withheldResult.processed!==1||withheldResult.held!==1||sends!==0)throw Error('Ineligible fixture was not withheld');
console.log('PASS: Deno worker used real adapters with simulated Auth, queue and provider; no network access was granted.');
