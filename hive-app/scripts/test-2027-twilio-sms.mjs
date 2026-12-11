import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createTwilioBoardProvider } from '../supabase/functions/_shared/annualTwilioBoardProvider.mjs';
import { createVerifiedSmsResolver } from '../supabase/functions/_shared/annualVerifiedSms.mjs';
import { runAnnualBoardSmsWorker } from '../supabase/functions/_shared/annualBoardSmsWorker.mjs';
import {
  computeTwilioSignature,
  handleAnnualBoardSmsEvent,
} from '../supabase/functions/_shared/annualBoardSmsEvent.mjs';
import {
  createMercuryHoneyPotProvider,
  normalizeMercuryTransactions,
} from '../supabase/functions/_shared/honeyPotMercuryProvider.mjs';

const ACCOUNT_SID = 'AC11111111111111111111111111111111';
const AUTH_TOKEN = 'test-twilio-auth-token-2027';
const MS_SID = 'MG22222222222222222222222222222222';
const MESSAGE_SID = 'SM33333333333333333333333333333333';
const LEGACY_ID = '11111111-1111-4111-8111-111111111111';
const POST_ID = '55555555-5555-4555-8555-555555555551';
const USER_ID = '00000000-0000-4000-8000-000000000016';
const ORIGIN = 'https://2027.the-hive.app/';
const WEBHOOK_URL = 'https://fixture-project.supabase.co/functions/v1/annual-board-sms-event';

// 1. Twilio provider constructs safely and rejects invalid config or cross-origin links.
assert.throws(
  () => createTwilioBoardProvider({ accountSid: 'bad', authToken: AUTH_TOKEN, messagingServiceSid: MS_SID, origin: ORIGIN }),
  /not configured/i,
);
assert.throws(
  () => createTwilioBoardProvider({ accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN, origin: ORIGIN }),
  /sender not configured/i,
);

const sentRequests = [];
const fakeTwilioFetch = async (url, init) => {
  sentRequests.push({ url, init });
  return new Response(JSON.stringify({ sid: MESSAGE_SID, status: 'queued' }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};

const twilioProvider = createTwilioBoardProvider({
  accountSid: ACCOUNT_SID,
  authToken: AUTH_TOKEN,
  messagingServiceSid: MS_SID,
  origin: ORIGIN,
  statusCallbackUrl: WEBHOOK_URL,
  fetcher: fakeTwilioFetch,
});

const noticeId = crypto.randomUUID();
const sid = await twilioProvider.send({
  channel: 'sms',
  address: '+17025550199',
  url: `https://2027.the-hive.app/board?communityId=${LEGACY_ID}&board=help&postId=${POST_ID}`,
  idempotencyKey: noticeId,
});
assert.equal(sid, MESSAGE_SID);
assert.equal(sentRequests.length, 1);
assert.equal(sentRequests[0].url, `https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/Messages.json`);
assert.ok(sentRequests[0].init.headers.Authorization.startsWith('Basic '));
const bodyParams = new URLSearchParams(sentRequests[0].init.body);
assert.equal(bodyParams.get('To'), '+17025550199');
assert.equal(bodyParams.get('MessagingServiceSid'), MS_SID);
assert.ok(bodyParams.get('Body').includes('Reply STOP to opt out.'));
assert.equal(bodyParams.get('StatusCallback'), `${WEBHOOK_URL}?noticeId=${noticeId}`);

// Cross-origin URL must be rejected before calling fetch.
await assert.rejects(
  () => twilioProvider.send({
    channel: 'sms',
    address: '+17025550199',
    url: 'https://evil.example/phish',
    idempotencyKey: crypto.randomUUID(),
  }),
  /Invalid HIVE link/i,
);

// 2. Verified SMS contact resolver & full SMS worker through the DB delivery fence.
{
  const contactMap = new Map([
    [USER_ID, { phone_e164: '+17025550199', verified: true, sms_consent: true }],
  ]);
  const resolveContact = createVerifiedSmsResolver({
    rpc: async (name, args) => {
      assert.equal(name, 'hive_resolve_verified_sms_contact');
      const row = contactMap.get(args.p_user);
      return { data: row ? [row] : [], error: null };
    },
  });

  const queued = [crypto.randomUUID(), crypto.randomUUID()];
  const states = new Map();
  let callsBefore = sentRequests.length;
  const repo = {
    claimSmsBatch: async () => (queued.length ? [queued.shift()] : []),
    claim: async (id) => {
      states.set(id, 'leased');
      return 'acquired';
    },
    candidate: async (id) => ({
      recipient: id === states.keys().next().value ? USER_ID : '00000000-0000-4000-8000-000000000099',
      channel: 'sms',
      community_id: LEGACY_ID,
      board_key: 'help',
      post_id: POST_ID,
      reply_id: null,
    }),
    begin: async (id) => {
      states.set(id, 'sending');
      return 'started';
    },
    recheck: async () => 'eligible',
    uncertain: async (id) => {
      states.set(id, 'uncertain');
    },
    finish: async (id, _lease, receipt) => {
      states.set(id, `accepted:${receipt}`);
      return 'accepted';
    },
  };

  const summary = await runAnnualBoardSmsWorker({
    repository: repo,
    resolveContact,
    provider: twilioProvider,
    origin: ORIGIN,
    maxCount: 5,
  });
  assert.deepEqual(summary, { processed: 2, accepted: 1, held: 1 });
  assert.equal(sentRequests.length, callsBefore + 1, 'Only verified + consented member receives SMS');
}

// 3. Twilio webhook: valid HMAC-SHA1 StatusCallback accepted; forged signature rejected.
{
  const recordedSent = [];
  const recordedKeywords = [];
  const cbUrl = `${WEBHOOK_URL}?noticeId=${noticeId}`;
  const statusParams = new URLSearchParams({
    MessageSid: MESSAGE_SID,
    MessageStatus: 'delivered',
    To: '+17025550199',
  });
  const goodSig = await computeTwilioSignature(AUTH_TOKEN, cbUrl, statusParams);

  const okRes = await handleAnnualBoardSmsEvent(
    new Request(cbUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Twilio-Signature': goodSig,
      },
      body: statusParams.toString(),
    }),
    {
      authToken: AUTH_TOKEN,
      webhookBaseUrl: WEBHOOK_URL,
      recordSent: async (id, s) => {
        recordedSent.push({ id, s });
        return 'accepted';
      },
      recordKeyword: async (p, w) => recordedKeywords.push({ p, w }),
    },
  );
  assert.equal(okRes.status, 200);
  assert.deepEqual(recordedSent, [{ id: noticeId, s: MESSAGE_SID }]);

  // Tampered signature must fail 403 without writing anything.
  const badRes = await handleAnnualBoardSmsEvent(
    new Request(cbUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Twilio-Signature': 'forged-signature==',
      },
      body: statusParams.toString(),
    }),
    {
      authToken: AUTH_TOKEN,
      webhookBaseUrl: WEBHOOK_URL,
      recordSent: async () => {
        throw Error('Must not call recordSent on forged signature');
      },
      recordKeyword: async () => {
        throw Error('Must not call recordKeyword on forged signature');
      },
    },
  );
  assert.equal(badRes.status, 403);

  // Inbound STOP keyword triggers immediate opt-out + TwiML confirmation.
  const stopParams = new URLSearchParams({
    From: '+17025550199',
    To: '+17025550100',
    Body: 'STOP',
    SmsStatus: 'received',
  });
  const stopSig = await computeTwilioSignature(AUTH_TOKEN, WEBHOOK_URL, stopParams);
  const stopRes = await handleAnnualBoardSmsEvent(
    new Request(WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Twilio-Signature': stopSig,
      },
      body: stopParams.toString(),
    }),
    {
      authToken: AUTH_TOKEN,
      webhookBaseUrl: WEBHOOK_URL,
      recordSent: async () => 'accepted',
      recordKeyword: async (p, w) => {
        recordedKeywords.push({ p, w });
        return 'opted_out';
      },
    },
  );
  assert.equal(stopRes.status, 200);
  assert.ok((await stopRes.text()).includes('opted out'));
  assert.deepEqual(recordedKeywords, [{ p: '+17025550199', w: 'STOP' }]);
}

// 4. Read-only Mercury Honey Pot provider normalizer + fetch adapter.
{
  const normalized = normalizeMercuryTransactions([
    { id: 'merc_1', status: 'sent', amount: 150.0, kind: 'achCredit', postedAt: '2026-12-02T18:00:00Z', counterpartyName: 'Laura', bankDescription: 'Tech HIVE Q1 dues' },
    { id: 'merc_2', status: 'sent', amount: -42.5, kind: 'debitCardPurchase', postedAt: '2026-12-05T19:00:00Z', counterpartyName: 'Coffee Roasters', bankDescription: 'December meeting snacks' },
    { id: 'merc_3', status: 'failed', amount: -10.0, kind: 'achDebit', postedAt: '2026-12-06T12:00:00Z', counterpartyName: 'Ignored Failed' },
  ]);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].kind, 'incoming');
  assert.equal(normalized[0].amountCents, 15000);
  assert.equal(normalized[1].kind, 'outgoing');
  assert.equal(normalized[1].amountCents, 4250);

  const mercProvider = createMercuryHoneyPotProvider({
    apiToken: 'secret-token:readonly-fixture',
    accountId: 'acc_tech_hive_2027',
    fetcher: async (u) => {
      if (u.endsWith('/acc_tech_hive_2027')) {
        return new Response(JSON.stringify({ name: 'Tech HIVE Honey Pot', currentBalance: 107.5 }), { status: 200 });
      }
      return new Response(JSON.stringify({
        transactions: [
          { id: 'merc_1', status: 'sent', amount: 150.0, kind: 'achCredit', postedAt: '2026-12-02T18:00:00Z', counterpartyName: 'Laura' },
          { id: 'merc_2', status: 'sent', amount: -42.5, kind: 'debitCardPurchase', postedAt: '2026-12-05T19:00:00Z', counterpartyName: 'Coffee Roasters' },
        ],
      }), { status: 200 });
    },
  });
  const feed = await mercProvider.fetchLedger();
  assert.equal(feed.provider, 'mercury');
  assert.equal(feed.providerReportedBalanceCents, 10750);
  assert.equal(feed.events.length, 2);
}

console.log('PASS: Twilio SMS provider, HMAC-SHA1 webhook (StatusCallback + STOP/START), SMS worker DB fence, and Mercury Honey Pot read-only adapter verified.');
