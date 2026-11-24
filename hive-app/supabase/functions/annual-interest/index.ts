import {serve} from 'https://deno.land/std@0.168.0/http/server.ts';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {handleCors,jsonResponse,errorResponse} from '../_shared/cors.ts';

// Disabled until a verified HIVE hostname, Turnstile widget/secret, abuse
// limits and the separate 2027 intake deployment are deliberately configured.
serve(async(req)=>{
 const cors=handleCors(req);if(cors)return cors;
 if(req.method!=='POST')return errorResponse('Method not allowed',405);
 const env=(name:string)=>Deno.env.get(name)??'';
 const secret=env('HIVE_INTEREST_TURNSTILE_SECRET'),hostname=env('HIVE_INTEREST_TURNSTILE_HOSTNAME').trim().toLowerCase();
 const url=env('SUPABASE_URL'),serviceKey=env('SUPABASE_SERVICE_ROLE_KEY');
 if(env('HIVE_2027_INTEREST_ENABLED')!=='true'||!secret||!hostname||!url||!serviceKey)return errorResponse('2027 interest is not available yet.',503);
 // Bound the bytes while reading, rather than buffering an unlimited request first.
 let value:unknown;
 try{
  const reader=req.body?.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let bytes=0,raw='';
  if(reader){
   while(true){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;
    if(bytes>8192){await reader.cancel().catch(()=>{});return errorResponse('Request is too large.',413)}
    raw+=decoder.decode(part.value,{stream:true});
   }
  }
  raw+=decoder.decode();value=JSON.parse(raw);
 }catch{return errorResponse('Please check the form.',400)}
 if(!value||typeof value!=='object'||Array.isArray(value))return errorResponse('Please check the form.',400);
 const body=value as Record<string,unknown>;
 const area=body.area,email=typeof body.email==='string'?body.email.trim().toLowerCase():'',name=body.name==null?'':body.name,message=body.message==null?'':body.message,token=body.turnstileToken;
 if((area!=='legacy'&&area!=='tech')||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof name!=='string'||name.length>120||typeof message!=='string'||message.length>4000||typeof token!=='string'||!token||token.length>2048)return errorResponse('Please check the form.',400);
 let verified:Record<string,unknown>;
 try{
  const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret,response:token}),signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error('unavailable');verified=await response.json();
 }catch{return errorResponse('Verification is unavailable. Please try again.',503)}
 if(!verified||typeof verified!=='object'||Array.isArray(verified)||verified.success!==true||typeof verified.hostname!=='string'||verified.hostname.toLowerCase()!==hostname||verified.action!=='hive-2027-interest')return errorResponse('Verification did not finish. Please try again.',403);
 try{
  const admin=createClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
  const result=await admin.rpc('hive_submit_2027_interest',{p_area:area,p_email:email,p_name:name,p_message:message});
  if(result.error||!['received','closed','busy','unavailable'].includes(result.data))throw Error('unavailable');
  if(result.data==='unavailable')return errorResponse('2027 interest is not available yet.',503);
  if(result.data==='busy')return errorResponse('The form is busy. Please try again later.',429);
  return jsonResponse({status:result.data});
 }catch{return errorResponse('Could not save your request. Please try again.',503)}
});
