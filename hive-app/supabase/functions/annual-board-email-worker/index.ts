import {withSupabase} from 'npm:@supabase/server@1.9.2';
import {createAnnualBoardRepository} from '../_shared/annualBoardRepository.mjs';
import {createVerifiedEmailResolver} from '../_shared/annualVerifiedEmail.mjs';
import {createResendBoardProvider} from '../_shared/annualResendBoardProvider.mjs';
import {runAnnualBoardEmailWorker} from '../_shared/annualBoardEmailWorker.mjs';

// No scheduler is installed. Secret-key authentication is performed by the
// Supabase server wrapper before this handler can read or send anything.
Deno.serve(withSupabase({auth:'secret'},async(req,ctx)=>{
 if(req.method!=='POST')return new Response('Method not allowed',{status:405});
 const env=(name:string)=>Deno.env.get(name)??'';
 const apiKey=env('RESEND_API_KEY'),from=env('HIVE_BOARD_EMAIL_FROM'),origin=env('HIVE_2027_APP_ORIGIN');
 if(env('HIVE_BOARD_EMAIL_WORKER_ENABLED')!=='true'||env('HIVE_BOARD_EMAIL_EVENTS_ENABLED')!=='true'||!env('HIVE_BOARD_WEBHOOK_SECRET')||!apiKey||!from||!origin)return new Response('Unavailable',{status:503});
 try{
  const repository=createAnnualBoardRepository(ctx.supabaseAdmin),resolveContact=createVerifiedEmailResolver(ctx.supabaseAdmin),provider=createResendBoardProvider({apiKey,from,origin});
  const result=await runAnnualBoardEmailWorker({repository,resolveContact,provider,origin});
  return Response.json(result);
 }catch{return new Response('Worker unavailable',{status:503})}
}));
