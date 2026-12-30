const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadHandler, createForms, before, after } = require('./fixtures/interest.cjs');

const cases = [
  ['ordinary valid email', 'jane@example.com', true],
  ['s in local part', 'sam@example.com', true],
  ['s in domain', 'jane@site.com', true],
  ['trimmed valid email', '  sam@example.com  ', true],
  ['space in local part', 'jane example@example.com', false],
  ['space in domain', 'jane@exam ple.com', false],
  ['tab in local part', 'jane\texample@example.com', false],
  ['newline in domain', 'jane@exam\nple.com', false],
  ['missing domain dot', 'jane@examplecom', false],
  ['missing at sign', 'jane.example.com', false],
  ['multiple at signs', 'jane@@example.com', false],
  ['empty email', '', false],
];

function offline(time = { now: before }) {
  const writes = [];
  const request = loadHandler(async (url, options) => {
    assert.equal(url, 'https://offline.invalid/rest/v1/rpc/join_waitlist');
    assert.equal(options.method, 'POST');
    writes.push({ data: JSON.parse(options.body), operation: options.headers['X-Request-ID'] });
    return { ok: true };
  }, time);
  const send = async (url, options) => {
    assert.equal(url, '/api/interested');
    const res = await request(options.method, {}, options.body);
    return { ok: res.statusCode === 200, json: async () => res.body };
  };
  return { request, writes, send };
}

for (const hive of ['default', 'tech']) {
  const label = hive === 'tech' ? 'Tech HIVE' : 'Legacy HIVE';
  test(hive + ': newsletter GET asks for explicit consent and writes only on a valid submit', async t => {
    const { request, writes, send } = offline();
    const res = await request('GET', { hive, name: 'Offline' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['Content-Type'], 'text/html; charset=utf-8');
    assert.equal(res.headers['Cache-Control'], 'no-store');
    assert.ok(res.body.includes(label));
    assert.ok(res.body.includes('Membership is by invitation'));
    assert.equal(writes.length, 0);
    for (const [title, value, valid] of cases) {
      await t.test(title, async () => {
        const initial = writes.length;
        const [entry] = createForms(send, res.body);
        entry.input.value = value;
        const sending = entry.submit();
        assert.equal(entry.button.disabled, valid);
        await sending;
        assert.equal(writes.length - initial, valid ? 1 : 0);
        if (!valid) {
          assert.match(entry.status.textContent, /email looks off/);
          assert.equal((await request('POST', { hive, email: value })).body.ok, false);
          assert.equal(writes.length, initial);
          return;
        }
        assert.deepEqual(writes.at(-1).data, {
          p_email: value.trim().toLowerCase(), p_name: 'Offline', p_interested_in: hive, p_source: 'newsletter'
        });
        assert.match(writes.at(-1).operation, /^[a-f0-9-]{36}$/i);
        assert.equal(entry.input.hidden && entry.button.hidden, true);
        assert.ok(entry.status.textContent.includes(label));
        assert.match(entry.status.textContent, /If Nat and Lucas invite you/);
      });
    }
  });

  test(hive + ': prefilled and already-open newsletter links still work', async () => {
    const { request, writes, send } = offline();
    const query = { hive, email: ' SAM@EXAMPLE.COM ', name: 'Offline' };
    const res = await request('GET', query);
    const [entry] = createForms(send, res.body);
    assert.equal(writes.length, 0);
    assert.equal(entry.input.value, 'sam@example.com');
    assert.equal(entry.input.readOnly, true);
    await entry.submit();
    assert.equal((await request('POST', query)).body.ok, true);
    assert.equal(writes.length, 2);
    assert.deepEqual(writes[0].data, writes[1].data);
    assert.deepEqual(writes[0].data, {
      p_email: 'sam@example.com', p_name: 'Offline', p_interested_in: hive, p_source: 'newsletter',
    });
  });

  test(hive + ': homepage uses its JSON body and writes once', async () => {
    const { request, writes } = offline();
    const body = { email: ' Member@Example.com ', hive, operationId: '00000000-0101-4000-8000-000000000001' };
    const res = await request('POST', {}, hive === 'tech' ? body : JSON.stringify(body));
    assert.equal(res.body.ok, true);
    assert.equal(writes[0].operation, body.operationId);
    assert.deepEqual(writes[0].data, {
      p_email: 'member@example.com', p_name: null, p_interested_in: hive, p_source: 'public-site',
    });
    for (const bad of ['{', 'null', { ...body, hive: 'unrelated' }, { ...body, email: 'broken' }, { ...body, hive: ['default','tech'] }]) {
      assert.equal((await request('POST', {}, bad)).body.ok, false);
    }
    assert.equal(writes.length, 1);
  });
}

test('Legacy closes at midnight Pacific on January 1 on both routes. Tech stays open.', async () => {
  const time = { now: before };
  const { request, writes } = offline(time);
  const body = { hive: 'default', email: 'timely@example.invalid' };
  assert.equal((await request('POST', {}, body)).body.ok, true);
  time.now = after;
  for (const hive of ['default', 'og', 'Legacy', ' DEFAULT ']) {
    const query = { ...body, hive };
    const page = await request('GET', query);
    assert.match(page.body, /list is closed/);
    assert.doesNotMatch(page.body, /<form|timely@/);
    for (const res of [await request('POST', query), await request('POST', {}, query)]) {
      assert.equal(res.statusCode, 410);
      assert.equal(res.body.code, 'legacy_closed');
      assert.equal(res.body.ok, false);
    }
  }
  assert.equal(writes.length, 1);
  const tech = { ...body, hive: 'tech' };
  assert.match((await request('GET', tech)).body, /<form/);
  assert.equal((await request('POST', {}, tech)).body.ok, true);
  assert.equal((await request('POST', tech)).body.ok, true);
  assert.deepEqual(writes.map(w => w.data.p_interested_in), ['default','tech','tech']);
});

test('an old newsletter without a branch cannot put someone in both Waiting folders after rollover', async () => {
  const { request, writes } = offline({ now: after });
  const general = { email: 'late@example.invalid' };
  const page = await request('GET', general);
  assert.match(page.body, /Explore Tech HIVE/);
  assert.doesNotMatch(page.body, /<form|late@/);
  assert.equal((await request('POST', general)).statusCode, 410);
  assert.equal((await request('POST', {}, { ...general, source: 'newsletter', hive: '' })).statusCode, 410);
  assert.equal(writes.length, 0);
});

test('a sleeping page, Back and an open tab retire only the Legacy form', async () => {
  for (const event of ['pageshow','visibilitychange','timer']) {
    const time = { now: before };
    const { writes, send } = offline(time);
    const forms = createForms(send, undefined, time);
    const [legacy, tech] = forms;
    assert.equal(legacy.button.hidden, false);
    legacy.input.value = tech.input.value = 'member@example.invalid';
    time.now = after;
    forms.events[event]();
    assert.equal(legacy.button.hidden, true);
    assert.match(legacy.status.textContent, /list is closed/);
    await legacy.submit();
    assert.equal(tech.button.hidden, false);
    await tech.submit();
    assert.deepEqual(writes.map(w => w.data.p_interested_in), ['tech']);
    assert.match(tech.status.textContent, /Tech HIVE interest list/);
  }
});

test('when a visitor clock is behind, the server closes stale forms without prompting a retry', async () => {
  const { writes, send } = offline({ now: after });
  const [legacy] = createForms(send);
  legacy.input.value = 'late@example.invalid';
  await legacy.submit();
  assert.match(legacy.status.textContent, /list is closed/);
  assert.equal(legacy.button.hidden, true);
  assert.equal(writes.length, 0);
});

test('a timely acknowledgement survives the deadline even if the response arrives later', async () => {
  const time = { now: before };
  const { send } = offline(time);
  const forms = createForms(send, undefined, time);
  forms[0].input.value = 'member@example.invalid';
  const sending = forms[0].submit();
  time.now = after;
  forms.events.timer();
  await sending;
  forms.events.pageshow();
  assert.match(forms[0].status.textContent, /If Nat and Lucas invite you/);
});

test('newsletter names and addresses remain escaped text', async () => {
  const { request } = offline();
  const page = await request('GET', { hive: 'default', name: '"><img onerror="alert(1)">', email: 'abc"@example.invalid' });
  assert.ok(page.body.includes('&quot;&gt;&lt;img'));
  assert.ok(page.body.includes('abc&quot;@example.invalid'));
  assert.doesNotMatch(page.body, /<img onerror/);
});

test('burst stops before waitlist writes and shared Wi-Fi recovers after ten minutes', async () => {
  let writes = 0;
  const time = { now: before };
  const handler = loadHandler(async () => { writes++; return {ok:true}; }, time);
  const submit = () => handler('POST', {}, { hive: 'tech', email: 'fixture@example.org' }, {'x-forwarded-for':'192.0.2.41'});
  for (let i = 0; i < 30; i++) assert.equal((await submit()).statusCode, 200);
  assert.equal((await submit()).statusCode, 429);
  assert.equal(writes, 30);
  time.now += 600000;
  assert.equal((await submit()).statusCode, 200);
  assert.equal(writes, 31);
});
