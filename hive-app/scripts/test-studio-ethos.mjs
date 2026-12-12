import { test } from 'node:test';
import assert from 'node:assert/strict';

test('the Ethos reader publishes only accepted text from its one document', async t => {
  let serve;
  const calls = [];
  const initial = globalThis.fetch;
  t.after(() => { globalThis.fetch = initial; delete globalThis.Deno; });
  globalThis.Deno = { env: { get: () => 'fixture' }, serve: handler => { serve = handler; } };
  const paragraph = (style, ...parts) => ({ paragraph: {
    paragraphStyle: { namedStyleType: style },
    elements: parts.map(content => ({ textRun: { content, textStyle: { link: { url: 'private' } } } })),
  } });
  const content = [
    paragraph('TITLE', 'Private title'),
    paragraph('SUBTITLE', 'Metadata'),
    paragraph('HEADING_2', 'The ', 'first'),
    { table: { private: true } },
    paragraph('NORMAL_TEXT', 'Example\n'),
    paragraph('NORMAL_TEXT', 'A reference.'),
    paragraph('HEADING_2', 'The second'),
    paragraph('NORMAL_TEXT', 'Another example.'),
    paragraph('HEADING_1', 'Unrelated section'),
    paragraph('NORMAL_TEXT', 'Private note'),
  ];
  globalThis.fetch = async (url, options) => {
    const u = new URL(url);
    calls.push(u);
    if (u.hostname === 'oauth2.googleapis.com') return Response.json({ access_token: 'fake' });
    assert.equal(u.hostname, 'docs.googleapis.com');
    assert.equal(u.searchParams.get('suggestionsViewMode'), 'PREVIEW_WITHOUT_SUGGESTIONS');
    assert.match(u.searchParams.get('fields'), /^body\(content\(paragraph/);
    assert.equal(options.headers.Authorization, 'Bearer fake');
    return Response.json({ body: { content }, revisionId: 'secret' });
  };
  await import('../supabase/functions/studio-ethos/index.ts');
  const url = 'https://example.invalid/studio-ethos';
  assert.equal((await serve(new Request(url, { method: 'POST' }))).status, 405);
  assert.equal((await serve(new Request(url + '?id=another'))).status, 400);
  assert.equal(calls.length, 0);
  const reads = await Promise.all([serve(new Request(url)), serve(new Request(url))]);
  assert.equal(calls.length, 2);
  for (const read of reads) {
    assert.deepEqual(await read.json(), { entries: [
      { title: 'The first', lines: ['Example', 'A reference.'] },
      { title: 'The second', lines: ['Another example.'] },
    ] });
  }
});

test('join reads the public Studio text without a member session or invite token', async t => {
  const { fetchStudioEthos } = await import('../lib/studioEthos.ts');
  const initial = globalThis.fetch;
  t.after(() => { globalThis.fetch = initial; });
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://savedyouaseatstudios.com/api/ethos');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.headers, undefined);
    calls++;
    if (calls === 3) return new Response('unavailable', { status: 503 });
    if (calls === 4) return Response.json({ entries: [] });
    if (calls === 5) return Response.json({ entries: [{ title: 'Partial', lines: [null] }] });
    return Response.json({ entries: [{ title: 'Heading', lines: ['Revision ' + calls, 'Example'], id: 'private' }] });
  };
  for (const revision of [1, 2]) {
    assert.deepEqual(await fetchStudioEthos(), [{ title: 'Heading', lines: ['Revision ' + revision, 'Example'] }]);
  }
  await assert.rejects(fetchStudioEthos, /unavailable/);
  await assert.rejects(fetchStudioEthos, /empty/);
  await assert.rejects(fetchStudioEthos, /incomplete/);
});
