import {serve} from 'https://deno.land/std@0.168.0/http/server.ts';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {handleCors,jsonResponse,errorResponse} from '../_shared/cors.ts';
import {verifySupabaseJwt,isAuthError} from '../_shared/auth.ts';
import {feedbackAttachmentStoragePath,validateFeedbackAttachmentList} from '../_shared/feedbackAttachments.ts';

// Owner-only, selected-vintage access; links expire and never make the bucket public.
serve(async req=>{
 const cors=handleCors(req);if(cors)return cors;if(req.method!=='POST')return errorResponse('Method not allowed',405);
 const auth=await verifySupabaseJwt(req.headers.get('Authorization'));if(isAuthError(auth))return errorResponse(auth.error,auth.status);
 let body:{community_id?:unknown;feedback_id?:unknown};try{body=await req.json()}catch{return errorResponse('Invalid request',400)}
 const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
 if(!body||typeof body.community_id!=='string'||!uuid.test(body.community_id)||typeof body.feedback_id!=='string'||!uuid.test(body.feedback_id))return errorResponse('Invalid request',400);
 const url=Deno.env.get('SUPABASE_URL')??'',anon=Deno.env.get('SUPABASE_ANON_KEY')??'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
 if(!url||!anon||!service)return errorResponse('Feedback attachments unavailable',503);
 const caller=createClient(url,anon,{global:{headers:{Authorization:`Bearer ${auth.token}`}},auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
 try{
  const [owner,admin,area]=await Promise.all([caller.rpc('is_hive_owner'),caller.rpc('hive_vintage_is_admin',{p_community:body.community_id,p_vintage:2027}),caller.rpc('hive_vintage_selected_area',{p_community:body.community_id,p_vintage:2027})]);
  if(owner.error||admin.error||area.error)return errorResponse('Could not verify access',503);
  if(owner.data!==true||admin.data!==true||!['legacy','tech'].includes(area.data))return errorResponse('Feedback unavailable',403);
  const db=createClient(url,service,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
  const row=await db.from('app_feedback').select('author_id,attachments').eq('id',body.feedback_id).eq('community_id',body.community_id).eq('vintage',2027).maybeSingle();
  if(row.error)return errorResponse('Feedback unavailable',503);if(!row.data)return errorResponse('Feedback unavailable',404);
  const original=await db.rpc('hive_annual_feedback_attachment_owner',{p_community:body.community_id,p_feedback:body.feedback_id});
  if(original.error)return errorResponse('Feedback unavailable',503);if(typeof original.data!=='string')return errorResponse('Feedback unavailable',404);
  const raw=validateFeedbackAttachmentList(row.data.attachments);const links=[];
  for(const attachment of raw){const item=attachment as {url?:unknown;filename?:unknown};const path=feedbackAttachmentStoragePath(item?.url,original.data,url);if(!path)throw Error('Invalid attachment');
   const signed=await db.storage.from('attachments').createSignedUrl(path,60);if(signed.error||typeof signed.data?.signedUrl!=='string')throw Error('Attachment unavailable');
   links.push({filename:typeof item.filename==='string'?item.filename.replace(/[\r\n]/g,' ').slice(0,200):'Attachment',url:signed.data.signedUrl});
  }
  const response=jsonResponse({attachments:links});response.headers.set('Cache-Control','no-store');return response;
 }catch{return errorResponse('Feedback attachments unavailable',503)}
});
