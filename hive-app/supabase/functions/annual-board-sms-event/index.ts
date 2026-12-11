import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { handleAnnualBoardSmsEvent } from '../_shared/annualBoardSmsEvent.mjs';

// Deployment, Twilio webhook registration, and live SMS events stay disabled by
// default (503) until TWILIO_AUTH_TOKEN, HIVE_BOARD_SMS_WEBHOOK_URL, and
// HIVE_BOARD_SMS_EVENTS_ENABLED=true are configured in the 2027 environment.
serve(async (req) => {
  const env = (name: string) => Deno.env.get(name) ?? '';
  const authToken = env('TWILIO_AUTH_TOKEN');
  const webhookBaseUrl = env('HIVE_BOARD_SMS_WEBHOOK_URL');
  const supabaseUrl = env('SUPABASE_URL');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');

  if (
    env('HIVE_BOARD_SMS_EVENTS_ENABLED') !== 'true'
    || !authToken
    || !webhookBaseUrl
    || !supabaseUrl
    || !serviceKey
  ) {
    return new Response('Unavailable', { status: 503 });
  }

  const client = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return handleAnnualBoardSmsEvent(req, {
    authToken,
    webhookBaseUrl,
    recordSent: async (noticeId: string, messageSid: string) => {
      const result = await client.rpc('hive_record_verified_board_sms_sent', {
        p_id: noticeId,
        p_message_sid: messageSid,
      });
      if (result.error) throw Error('Unavailable');
      return result.data;
    },
    recordKeyword: async (phoneE164: string, keyword: string) => {
      const result = await client.rpc('hive_record_inbound_sms_keyword', {
        p_phone_e164: phoneE164,
        p_keyword: keyword,
      });
      if (result.error) throw Error('Unavailable');
      return result.data;
    },
  });
});
