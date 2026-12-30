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

{
  const hive = 'tech';
  const label = 'Tech HIVE';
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
    const res = await request('POST', {}, JSON.stringify(body));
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

test('Legacy and unscoped newsletter requests are closed immediately, independent of the clock', async () => {
  for (const now of [Date.parse('2026-12-29T00:00:00Z'), before, after, Date.parse('2027-08-02T00:00:00Z')]) {
    const { request, writes } = offline({ now });
    for (const hive of ['default', 'og', 'Legacy', ' DEFAULT ', 'legacy-hive', 'og-hive', '', undefined, null]) {
      const old = { email: 'old@example.invalid', name: 'Someone', hive };
      const page = await request('GET', old);
      assert.equal(page.statusCode, 200);
      assert.equal(page.headers['Cache-Control'], 'no-store');
      assert.match(page.body, /Legacy HIVE is closed for the 2027 vintage\./);
      assert.match(page.body, /href="\/#tech-h"/);
      assert.doesNotMatch(page.body, /<form|<input|old@|Someone|December 31/);
      for (const result of [await request('POST', old), await request('POST', {}, old),
        await request('POST', {}, JSON.stringify({ ...old, source: 'newsletter' }))]) {
        assert.equal(result.statusCode, 410);
        assert.equal(result.body.code, 'legacy_closed');
        assert.equal(result.body.ok, false);
      }
    }
    for (const hive of ['other','default,tech','any',['default','tech']]) {
      const bad = await request('POST', {}, { hive, source: 'newsletter', email: 'old@example.invalid' });
      assert.equal(bad.statusCode, 400);
    }
    assert.equal(writes.length, 0);
    const tech = { hive: ' TeCh ', email: 'visitor@example.invalid' };
    assert.match((await request('GET', tech)).body, /<form/);
    assert.equal((await request('POST', {}, tech)).body.ok, true);
    assert.equal((await request('POST', tech)).body.ok, true);
    assert.deepEqual(writes.map(w => w.data.p_interested_in), ['tech','tech']);
  }
});

test('a cached form cannot register a Legacy or unscoped newsletter request', async () => {
  const { request, writes, send } = offline();
  const template = (await request('GET', { hive: 'tech' })).body;
  for (const hive of ['default','og','legacy','']) {
    const [entry] = createForms(send, template.replace('data-hive-interest="tech"', 'data-hive-interest="' + hive + '"'));
    assert.equal(entry.button.hidden, true);
    assert.equal(entry.input.disabled, true);
    assert.match(entry.status.textContent, /closed for the 2027 vintage/);
    entry.input.value = 'someone@example.invalid';
    await entry.submit();
  }
  assert.equal(writes.length, 0);
});

test('the newsletter button helper only offers Tech, even with a stale branch list', () => {
  const directory = require('../assets/public-hives.js');
  const obsolete = { default: { name: 'Old name' } };
  assert.deepEqual(Object.keys(directory.initialHives()), ['tech']);
  for (const slug of ['og','default','Legacy','legacy-hive',null,'']) {
    assert.equal(directory.buttonFor(slug, obsolete), null);
    assert.match(directory.confirmationFor(slug), /closed/);
  }
  assert.equal(directory.buttonFor('tech', obsolete).hive, 'tech');
});

test('newsletter names and addresses remain escaped text', async () => {
  const { request } = offline();
  const page = await request('GET', { hive: 'tech', name: '"><img onerror="alert(1)">', email: 'abc"@example.invalid' });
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
