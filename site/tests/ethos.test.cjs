const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('cached invitations read the current Studio source without an old board or forwarded metadata', async () => {
  const code = fs.readFileSync(path.resolve(__dirname, '../api/creed.js'), 'utf8')
    .replace(/^import .*;$/gm, '').replace('export default async function handler', 'async function handler');
  const requests = [];
  const handler = vm.runInNewContext(code + '\nhandler;', {
    AbortSignal, metric() {},
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (requests.length === 3) return new Response('private text', { status: 401 });
      return Response.json({ entries: [
        { title: 'Example', lines: ['Part ' + requests.length, 'Another'], id: 'private' },
        { title: 'Next', lines: ['Ending'] }
      ] });
    },
  });
  const res = {
    setHeader() {}, status(code) { this.code = code; return this; }, json(data) { this.result = data; },
  };
  await handler({ method: 'POST' }, res);
  assert.equal(res.code, 405);
  assert.equal(requests.length, 0);
  for (const i of [1, 2]) {
    await handler({ method: 'GET', query: { id: 'ignored' } }, res);
    assert.equal(res.code, 200);
    assert.equal(res.result.creed.content, '**Example**\nPart ' + i + '\nAnother\n\n**Next**\nEnding');
    assert.equal(requests[i - 1].url, 'https://savedyouaseatstudios.com/api/ethos');
    assert.equal(requests[i - 1].options.headers, undefined);
  }
  await handler({ method: 'GET' }, res);
  assert.equal(res.code, 503);
  assert.equal(res.result.creed, null);
});
