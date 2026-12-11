import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { deliverAnnualBoardNotice } from '../supabase/functions/_shared/annualBoardDelivery.mjs';

const LEGACY_ID = '11111111-1111-4111-8111-111111111111';
const POST_ID = '55555555-5555-4555-8555-555555555551';
const REPLY_ID = '55555555-5555-4555-8555-555555555552';
const MEMBER_ID = '00000000-0000-4000-8000-000000000021';

// Strictly non-delivering provider (records attempts in memory, zero network I/O).
function makeNonDeliveringProvider({ failFirst = false } = {}) {
  let calls = 0;
  const attempts = [];
  return {
    attempts,
    async send(payload) {
      calls += 1;
      attempts.push({ call: calls, ...payload });
      if (failFirst && calls === 1) {
        throw new Error('Simulated transient provider timeout (non-delivering)');
      }
      return `sim-receipt-${payload.idempotencyKey}`;
    },
  };
}

function makeFixtureRepo({ channel = 'email', eligible = true, boardKey = 'help', replyId = REPLY_ID, communityId = LEGACY_ID } = {}) {
  const states = new Map();
  let isEligible = eligible;
  return {
    states,
    setEligible(v) { isEligible = v; },
    async claim(id) {
      if (states.get(id) === 'accepted') return 'already_accepted';
      states.set(id, 'claimed');
      return 'acquired';
    },
    async candidate() {
      return {
        recipient: MEMBER_ID,
        channel,
        community_id: communityId,
        board_key: boardKey,
        post_id: POST_ID,
        reply_id: replyId,
      };
    },
    async begin(id) {
      states.set(id, 'sending');
      return 'started';
    },
    async recheck() {
      return isEligible ? 'eligible' : 'not_eligible';
    },
    async uncertain(id) {
      states.set(id, 'uncertain');
    },
    async finish(id, _lease, receipt) {
      states.set(id, `accepted:${receipt}`);
      return 'accepted';
    },
  };
}

// 1. Channel preference & SMS consent: SMS without explicit smsConsent is blocked (opt-out / unconsented).
{
  const noticeId = crypto.randomUUID();
  const repo = makeFixtureRepo({ channel: 'sms', eligible: true });
  const provider = makeNonDeliveringProvider();
  const res = await deliverAnnualBoardNotice({
    id: noticeId,
    lease: crypto.randomUUID(),
    origin: 'https://fixture.invalid/',
    repository: repo,
    resolveContact: async () => ({ address: '+15550100100', verified: true, smsConsent: false }),
    provider,
  });
  assert.equal(res.status, 'contact_unavailable');
  assert.equal(provider.attempts.length, 0, 'Unconsented SMS must never call provider');
}

// 2. Mid-flight opt-out / revocation: member opts out between claim and send -> withheld, zero sends!
{
  const noticeId = crypto.randomUUID();
  const repo = makeFixtureRepo({ channel: 'email', eligible: false });
  const provider = makeNonDeliveringProvider();
  const res = await deliverAnnualBoardNotice({
    id: noticeId,
    lease: crypto.randomUUID(),
    origin: 'https://fixture.invalid/',
    repository: repo,
    resolveContact: async () => ({ address: 'member@example.invalid', verified: true }),
    provider,
  });
  assert.equal(res.status, 'withheld');
  assert.equal(provider.attempts.length, 0, 'Opted-out member must be withheld before provider call');
}

// 3. Failed send -> marked uncertain -> retried with same idempotencyKey -> accepted with exact deep link!
{
  const noticeId = crypto.randomUUID();
  const repo = makeFixtureRepo({ channel: 'email', eligible: true, boardKey: 'approved', replyId: REPLY_ID });
  const provider = makeNonDeliveringProvider({ failFirst: true });

  const first = await deliverAnnualBoardNotice({
    id: noticeId,
    lease: crypto.randomUUID(),
    origin: 'https://fixture.invalid/',
    repository: repo,
    resolveContact: async () => ({ address: 'member@example.invalid', verified: true }),
    provider,
  });
  assert.equal(first.status, 'uncertain');
  assert.equal(repo.states.get(noticeId), 'uncertain');

  const second = await deliverAnnualBoardNotice({
    id: noticeId,
    lease: crypto.randomUUID(),
    origin: 'https://fixture.invalid/',
    repository: repo,
    resolveContact: async () => ({ address: 'member@example.invalid', verified: true }),
    provider,
  });
  assert.equal(second.status, 'accepted');
  assert.equal(provider.attempts.length, 2);
  assert.equal(provider.attempts[0].idempotencyKey, noticeId);
  assert.equal(provider.attempts[1].idempotencyKey, noticeId);
  assert.equal(
    provider.attempts[1].url,
    `https://fixture.invalid/board?communityId=${LEGACY_ID}&board=approved&postId=${POST_ID}&replyId=${REPLY_ID}`,
  );
}

// 4. Invalid / non-HTTPS or path-injected origin link fails closed before touching provider.
{
  const repo = makeFixtureRepo({ channel: 'email', eligible: true });
  const provider = makeNonDeliveringProvider();
  const badOrigin = await deliverAnnualBoardNotice({
    id: crypto.randomUUID(),
    lease: crypto.randomUUID(),
    origin: 'http://insecure.invalid/',
    repository: repo,
    resolveContact: async () => ({ address: 'member@example.invalid', verified: true }),
    provider,
  });
  assert.equal(badOrigin.status, 'invalid_link');
  assert.equal(provider.attempts.length, 0);
}

// 5. Invalid board key (e.g. retired brag/lessons board) fails closed.
{
  const repo = makeFixtureRepo({ channel: 'email', eligible: true, boardKey: 'lessons' });
  const provider = makeNonDeliveringProvider();
  const badBoard = await deliverAnnualBoardNotice({
    id: crypto.randomUUID(),
    lease: crypto.randomUUID(),
    origin: 'https://fixture.invalid/',
    repository: repo,
    resolveContact: async () => ({ address: 'member@example.invalid', verified: true }),
    provider,
  });
  assert.equal(badBoard.status, 'invalid_link');
  assert.equal(provider.attempts.length, 0);
}

console.log('PASS: 2027 notifications (channel consent, opt-out withholding, failed->uncertain->retried idempotency, deep-link validation) verified against non-delivering provider with zero network calls.');
