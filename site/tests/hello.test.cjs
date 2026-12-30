const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');

// Run the actual function with transport, clock-independent IDs and metrics isolated.
const source = fs
  .readFileSync(path.join(__dirname, '../api/hello.js'), 'utf8')
  .replace("import { metric } from '@vercel/functions';", '')
  .replace("import { randomUUID } from 'node:crypto';", '')
  .replace('export default async function handler', 'async function handler');
const sample = {
  topic: 'feedback',
  name: 'Test Visitor',
  email: 'sample@example.org',
  message: 'A <test> note',
  operationId: randomUUID(),
};
function offline(replies) {
  const calls = [],
    logs = [];
  const handler = new vm.Script(source + '\nhandler;').runInNewContext({
    metric() {},
    AbortSignal,
    randomUUID,
    process: { env: { RESEND_API_KEY: 'unit-test-only' } },
    console: { error: (entry) => logs.push(entry), warn: (entry) => logs.push(entry) },
    fetch: async (url, options) => {
      calls.push({ url, headers: options.headers, body: JSON.parse(options.body) });
      const reply = replies.shift();
      if (reply === 'network') throw Error('Interruption');
      return { ok: !!reply, json: async () => reply };
    },
  });
  async function submit(body = sample) {
    const res = {
      status(n) {
        this.code = n;
        return this;
      },
      json(value) {
        this.result = value;
        return this;
      },
    };
    await handler({ method: 'POST', headers: {}, body }, res);
    return res;
  }
  return { calls, submit, logs };
}
const mail = { id: 'confirmed' };
const card = { ok: true, taskId: 'one', planet: 'HIVE' };

test('explicit site feedback uses the existing mail route and one HIVE review card', async () => {
  const t = offline([mail, card]);
  const res = await t.submit({ ...sample, planet: 'other', site: 'other', page: 'other' });
  assert.equal(res.code, 200);
  assert.equal(t.calls.length, 2);
  const [email, review] = t.calls;
  assert.equal(email.body.subject, 'Site feedback — HIVE');
  assert.equal(email.body.reply_to, sample.email);
  assert.ok(email.body.html.includes('&lt;test&gt;'));
  assert.equal(review.url, 'https://savedyouaseatstudios.com/api/studio/site-feedback');
  assert.equal(review.body.planet, 'HIVE');
  assert.equal(review.body.message, sample.message);
  assert.equal(review.body.operationId, email.headers['Idempotency-Key']);
  assert.ok(!JSON.stringify(review).includes(sample.name));
  assert.ok(!JSON.stringify(review).includes(sample.email));
});

test('questions, local causes and hellos stay in the inbox', async () => {
  for (const [topic, subject] of [
    ['question', 'Question'],
    ['cause', 'HIVE Help'],
    ['hello', 'Hello'],
  ]) {
    const t = offline([mail]);
    assert.equal((await t.submit({ ...sample, topic })).code, 200);
    assert.equal(t.calls.length, 1);
    assert.equal(t.calls[0].body.subject, subject + ' — HIVE');
  }
});

test('a partial failure remains retryable with one stable ID and no request text in logs', async () => {
  for (const failure of [null, 'network', {}, { ...card, planet: 'other' }]) {
    const t = offline([mail, failure, mail, card]);
    const res = await t.submit();
    assert.equal(res.code, 503);
    assert.equal(res.result.mailAccepted, true);
    assert.equal((await t.submit()).code, 200);
    assert.deepEqual(t.calls[0], t.calls[2]);
    assert.deepEqual(t.calls[1], t.calls[3]);
    assert.ok(!JSON.stringify(t.logs).includes(sample.message));
  }
});

test('unconfirmed email does not report success or post a card', async () => {
  for (const failure of [null, {}, 'network']) {
    const t = offline([failure]);
    assert.equal((await t.submit()).code, 502);
    assert.equal(t.calls.length, 1);
  }
});
test('empty, invalid and honeypot requests do not notify anyone', async () => {
  const t = offline([]);
  for (const bad of [
    { message: ' ' },
    { topic: 'toString' },
    { topic: 'wish' },
    { topic: 'cause', message: '' },
    { email: 'unknown' },
    { message: 'x'.repeat(5001) },
  ]) {
    assert.equal((await t.submit({ ...sample, ...bad })).code, 400);
  }
  await t.submit({ ...sample, 'hive-jar': 'spam' });
  assert.equal(t.calls.length, 0);
});

test('generic marketing requests are rejected on the local-cause form without mail or cards', async () => {
  const t = offline([]);
  for (const message of [
    'Hello! Please add me for news about special offers. Thank you. Please send me news and updates by email.',
    '  HI!   Please add me to receive news on special offers! ',
    'Please send me news and updates by email.',
  ]) {
    const res = await t.submit({ ...sample, topic: 'cause', message });
    assert.equal(res.code, 400);
    assert.equal(res.result.error, 'cause_details_required');
  }
  assert.equal(t.calls.length, 0);
});

test('a cause that also asks for email updates still reaches the inbox', async () => {
  const t = offline([mail]);
  const message = 'Please support the Oak Street Food Pantry. Please send me news and updates by email.';
  const res = await t.submit({ ...sample, topic: 'cause', message });
  assert.equal(res.code, 200);
  assert.equal(t.calls.length, 1);
  assert.equal(t.calls[0].body.reply_to, sample.email);
  assert.match(t.calls[0].body.text, /Oak Street Food Pantry/);
});

test('known feedback spam stops before both email and Studio', async () => {
  const t = offline([]);
  for (const message of [
    "Hey there,\r\n\r\nYou're reading this because I just filled in your contact form. If I were a customer, how fast would I get a call back?\r\n\r\nPeople who fill in a form usually contact other businesses too.",
    'You’re reading this because I just filled in your contact form! If I were a customer how fast would I get a callback?',
    'Salam, qiymətinizi bilmək istədim.',
    '  SALAM!   QİYMƏTİNİZİ BİLMƏK İSTƏDİM? ',
  ]) {
    const res = await t.submit({ ...sample, message });
    assert.equal(res.code, 200);
    assert.equal(res.result.ok, true);
  }
  assert.equal(t.calls.length, 0);
  assert.equal(t.logs.length, 0);
});

test('normal price and callback questions still reach review, including in Azerbaijani', async () => {
  for (const message of [
    'Hey there, how fast would I get a call back about my ticket?',
    'Salam, qiymətinizi bilmək istədim. Bumblebee Ball 2027?',
    'What does it cost to join Tech HIVE?',
  ]) {
    const t = offline([mail, card]);
    assert.equal((await t.submit({ ...sample, message })).code, 200);
    assert.equal(t.calls.length, 2);
    assert.equal(t.calls[1].body.message, message);
  }
});

test('an explicit ignored receipt from Studio does not encourage a repeat submission', async () => {
  const t = offline([mail, { ok: true, ignored: true }]);
  assert.equal((await t.submit()).code, 200);
  assert.equal(t.calls.length, 2);
});

test('campaigns across topics stop before email and uncertain notes require private storage', async () => {
  for (const topic of ['cause', 'feedback', 'question', 'hello']) {
    const t = offline([{ held: true }, null]);
    await t.submit({ ...sample, topic, message: "Hi team, You’re reading this because I just filled in your contact form. If I were a real customer, the wait ..." });
    assert.equal(t.calls.length, 0);
    const body = { ...sample, topic, message: 'I would like more information. Please contact me by email — legacy hive & tech hive.' };
    assert.equal((await t.submit(body)).code, 200);
    assert.equal((await t.submit(body)).code, 503);
    assert.equal(t.calls.length, 2);
    assert.ok(t.calls.every(c => c.body.reviewOnly && c.body.senderEmail === sample.email && c.url.startsWith('https://savedyouaseatstudios.com/')));
  }
});
test('trap does not consume quota and short notes from unrelated addresses pass until ninth try', async () => {
  const t = offline(Array(8).fill(mail));
  const body = { ...sample, name: 'Al', email: 'bluebird@example.org', topic: 'question', message: 'When?' };
  await t.submit({ ...body, 'hive-jar': 'filled' });
  for (let i = 0; i < 8; i++) assert.equal((await t.submit(body)).code, 200);
  assert.equal((await t.submit(body)).code, 429);
  assert.equal(t.calls.length, 8);
});
