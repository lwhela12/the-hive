const test = require('node:test');
const assert = require('node:assert/strict');
test('newsletter bursts stop before either write or welcome mail', async t => {
  const { default: handler } = await import('../api/subscribe.js');
  let calls = 0;
  process.env.SUPABASE_URL = 'https://offline.invalid';
  process.env.SUPABASE_ANON_KEY = 'fixture';
  t.mock.method(globalThis, 'fetch', async () => { calls++; return {ok:true}; });
  const submit = () => handler({method:'POST',headers:{'x-forwarded-for':'192.0.2.43'},body:{email:'fixture@example.org'}},
    { setHeader(){}, status(code){ return {json:()=>code}; } });
  for (let i = 0; i < 30; i++) assert.equal(await submit(),200);
  assert.equal(await submit(),429);
  assert.equal(calls,60);
});
