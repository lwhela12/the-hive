import {serve} from 'https://deno.land/std@0.168.0/http/server.ts';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {Resend} from 'npm:resend@6.34.1';
import {handleAnnualBoardEmailEvent} from '../_shared/annualBoardEmailEvent.mjs';

// Deployment, JWT routing, signing-secret setup and the actual provider webhook
// are intentionally not enabled by this source file.
serve(async req=>{
 const env=(name:string)=>Deno.env.get(name)??'';
 const secret=env('HIVE_BOARD_WEBHOOK_SECRET'),url=env('SUPABASE_URL'),key=env('SUPABASE_SERVICE_ROLE_KEY');
 if(env('HIVE_BOARD_EMAIL_EVENTS_ENABLED')!=='true'||!secret||!url||!key)return new Response('Unavailable',{status:503});
 const verifier=new Resend('webhook-verification-only');
 return handleAnnualBoardEmailEvent(req,{
  verify:(payload:string,headers:{id:string;timestamp:string;signature:string})=>verifier.webhooks.verify({payload,headers,webhookSecret:secret}),
  record:async(id:string,receipt:string)=>{const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});const result=await client.rpc('hive_record_verified_board_email_sent',{p_id:id,p_receipt:receipt});if(result.error)throw Error('Unavailable');return result.data},
 });
});
