import { withSupabase } from 'npm:@supabase/server@1.9.2';
import { createAnnualBoardRepository } from '../_shared/annualBoardRepository.mjs';
import { createVerifiedSmsResolver } from '../_shared/annualVerifiedSms.mjs';
import { createTwilioBoardProvider } from '../_shared/annualTwilioBoardProvider.mjs';
import { runAnnualBoardSmsWorker } from '../_shared/annualBoardSmsWorker.mjs';

// No scheduler is installed. Secret-key authentication is enforced by Supabase
// before this handler can claim or send any SMS notice.
// Remains fail-closed (503) until Twilio secrets and SMS flags are enabled.
Deno.serve(withSupabase({ auth: 'secret' }, async (req, ctx) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }
  const env = (name: string) => Deno.env.get(name) ?? '';
  const accountSid = env('TWILIO_ACCOUNT_SID');
  const authToken = env('TWILIO_AUTH_TOKEN');
  const messagingServiceSid = env('TWILIO_MESSAGING_SERVICE_SID');
  const from = env('TWILIO_FROM_NUMBER');
  const origin = env('HIVE_2027_APP_ORIGIN');
  const statusCallbackUrl = env('HIVE_BOARD_SMS_WEBHOOK_URL');

  if (
    env('HIVE_BOARD_SMS_WORKER_ENABLED') !== 'true'
    || env('HIVE_BOARD_SMS_EVENTS_ENABLED') !== 'true'
    || !accountSid
    || !authToken
    || (!messagingServiceSid && !from)
    || !origin
  ) {
    return new Response('Unavailable', { status: 503 });
  }

  try {
    const repository = createAnnualBoardRepository(ctx.supabaseAdmin);
    const resolveContact = createVerifiedSmsResolver(ctx.supabaseAdmin);
    const provider = createTwilioBoardProvider({
      accountSid,
      authToken,
      messagingServiceSid,
      from,
      origin,
      statusCallbackUrl,
    });
    const result = await runAnnualBoardSmsWorker({
      repository,
      resolveContact,
      provider,
      origin,
    });
    return Response.json(result);
  } catch {
    return new Response('Worker unavailable', { status: 503 });
  }
}));
