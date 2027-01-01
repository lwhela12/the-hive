const test = require('node:test');
const assert = require('node:assert/strict');

function response() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(value) { this.body = value; return this; },
    send(value) { this.body = value; return this; },
  };
}

for (const slug of ['subscribe', 'newsletters']) {
  test(slug + ' is closed before input, database or provider access', async t => {
    const { default: handler } = await import('../api/' + slug + '.js');
    const request = t.mock.method(globalThis, 'fetch', async () => assert.fail('unexpected network'));
    const trap = () => assert.fail('retired data must not be read');
    for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
      const res = response();
      await handler({ method, get query() { return trap(); }, get body() { return trap(); } }, res);
      assert.equal(res.code, 410);
      assert.equal(res.body.subscribed, false);
      assert.deepEqual(res.body.newsletters, []);
      assert.equal(res.headers['Cache-Control'], 'private, no-store');
      assert.equal(res.headers['Referrer-Policy'], 'no-referrer');
    }
    const page = response();
    await handler({ method: 'GET', headers: { accept: 'text/html' }, query: { token: 'do-not-display' } }, page);
    assert.equal(page.code, 410);
    assert.match(page.body, /newsletter ended in 2026/i);
    assert.doesNotMatch(page.body, /do-not-display|<form|<script|sign up/i);
    assert.equal(request.mock.callCount(), 0);
  });
}

test('an existing opt-out still works and never offers to re-enroll', async t => {
  const { default: handler } = await import('../api/unsubscribe.js');
  process.env.SUPABASE_URL = 'https://offline.invalid';
  process.env.SUPABASE_ANON_KEY = 'fixture';
  const request = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://offline.invalid/rest/v1/rpc/unsubscribe_from_newsletter');
    assert.deepEqual(JSON.parse(options.body), { p_token: 'fixture' });
    return Response.json(true);
  });
  for (const query of [{}, { token: 'fixture' }]) {
    const res = response();
    await handler({ method: 'GET', query }, res);
    assert.equal(res.code, 200);
    assert.match(res.body, /ended in 2026/);
    assert.doesNotMatch(res.body, /sign up|#involved|fixture/i);
  }
  assert.equal(request.mock.callCount(), 1);
});
