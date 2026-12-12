'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const base = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(base, file), 'utf8');
const html = read('index.html');

test('the public routes use one Studio member entry and the same safe-area theme', () => {
  const manifest = JSON.parse(read('site.webmanifest'));
  for (const filename of ['index.html', 'privacy.html', '404.html']) {
    const body = read(filename);
    assert.equal((body.match(/<h1\b/g) || []).length, 1);
    assert.match(body, /viewport-fit=cover/);
    assert.match(body, /<a class="login" href="https:\/\/savedyouaseatstudios\.com\/hive">/);
    assert.doesNotMatch(body, /app\.the-hive\.app|\.vercel\.app/);
    assert.ok(body.includes('name="theme-color" content="' + manifest.theme_color + '"'));
    assert.equal(manifest.theme_color, manifest.background_color);
    assert.ok(body.includes('src="/assets/member-entry.js"'));
    for (const [, url] of body.matchAll(/(?:src|href)="(\/[^"#?]+)/g)) {
      assert.ok(fs.existsSync(path.join(base, url)), filename + ' missing ' + url);
    }
    for (const [, id] of body.matchAll(/href="\/?#([^"]+)"/g)) {
      assert.ok(html.includes('id="' + id + '"') || body.includes('id="' + id + '"'), id);
    }
  }
  assert.match(read('404.html'), /name="robots" content="noindex/);
  assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)[1]).url, 'https://the-hive.app/');
  const share = new URL(html.match(/property="og:image" content="([^"]+)"/)[1]);
  assert.equal(share.origin, 'https://the-hive.app');
  assert.ok(fs.existsSync(path.join(base, share.pathname)));
});

test('the meadow exposes both branch links, local illustrations and non-script contact paths', () => {
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const branch of ['legacy', 'tech']) {
    assert.ok(html.includes('class="door-pill ' + branch + '" href="#' + branch + '-h"'));
    assert.ok(html.includes('class="inside" src="/assets/' + branch + '-room.webp"'));
    const preview = 'assets/' + branch + '-first.webp';
    assert.ok(read('assets/meadow.css').includes('url(' + branch + '-first.webp)'));
    assert.ok(fs.statSync(path.join(base, preview)).size < 16384);
    assert.ok(html.includes('class="comb" src="/assets/' + branch + '-comb.webp"'));
    assert.ok(html.includes('data-hive-interest="' + (branch === 'legacy' ? 'default' : 'tech') + '"'));
  }
  for (const [, img] of html.matchAll(/<img ([^>]+)>/g)) {
    assert.match(img, /\balt="/);
    assert.match(img, /\bwidth="\d+"/);
    assert.match(img, /\bheight="\d+"/);
  }
  assert.match(html, /id="interest-fallback".*mailto:/);
  assert.match(html, /id="hello-fallback".*mailto:/);
  assert.equal((html.match(/<form hidden /g) || []).length, 3);
  assert.match(read('assets/meadow.js'), /requestJSON\('\/api\/creed'\)/);
  assert.doesNotMatch(read('assets/meadow.css'), /backdrop-filter\s*:\s*blur/);
});

function fakeElement() {
  const attributes = new Map();
  const handlers = {};
  return {
    attributes, handlers, disabled: false, hidden: false, value: '',
    addEventListener(type, handler) { handlers[type] = handler; },
    getAttribute: key => attributes.get(key),
    setAttribute: (key, value) => attributes.set(key, value),
    removeAttribute: key => attributes.delete(key),
    focus() { this.focused = true; }
  };
}

function createForms(fetch) {
  const all = ['default', 'tech'].map(key => {
    const form = fakeElement();
    const input = fakeElement(), button = fakeElement(), status = fakeElement(), label = fakeElement();
    form.setAttribute('data-hive-interest', key);
    form.querySelector = selector => ({
      'input[type="email"]': input, 'button[type="submit"]': button, '[role="status"]': status, label
    })[selector];
    const submit = () => form.handlers.submit({ preventDefault() {} });
    return { form, input, button, status, submit };
  });
  const context = vm.createContext({
    crypto: { getRandomValues: bytes => webcrypto.getRandomValues(bytes) },
    fetch, AbortController, setTimeout, clearTimeout,
    document: {
      querySelectorAll: () => all.map(item => item.form),
      getElementById: () => fakeElement()
    }
  });
  context.window = context;
  vm.runInContext(read('assets/public-hives.js'), context);
  vm.runInContext(read('assets/interest-forms.js'), context);
  return all;
}

test('interest forms validate, reject double submits and retain separate retry IDs without making external requests', async () => {
  const posts = [];
  const pending = [];
  const forms = createForms((url, options) => {
    posts.push({ url, method: options.method, ...JSON.parse(options.body) });
    return new Promise(resolve => pending.push((ok, data) => resolve({ ok, json: async () => data })));
  });
  for (const [i, { input, button, submit, form, status }] of forms.entries()) {
    const initial = posts.length;
    input.value = 'missing-at';
    await submit();
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.equal(posts.length, initial);
    input.value = ' Test@Example.invalid ';
    input.handlers.input();
    assert.equal(input.getAttribute('aria-invalid'), undefined);
    const first = submit();
    await submit();
    assert.equal(posts.length, initial + 1);
    assert.equal(input.readOnly, true);
    assert.equal(button.disabled, true);
    assert.equal(form.getAttribute('aria-busy'), 'true');
    pending.shift()(false, { ok: true });
    await first;
    assert.equal(input.readOnly, false);
    assert.equal(button.disabled, false);
    assert.equal(input.value, ' Test@Example.invalid ');
    assert.match(status.textContent, /try again/i);
    const retry = submit();
    assert.deepEqual(posts[initial], posts[initial + 1]);
    assert.equal(posts[initial].hive, i ? 'tech' : 'default');
    assert.equal(posts[initial].url, '/api/interested');
    assert.equal(posts[initial].method, 'POST');
    assert.equal(posts[initial].email, 'test@example.invalid');
    assert.match(posts[initial].operationId, /^[a-f0-9-]{36}$/i);
    pending.shift()(true, { ok: true });
    await retry;
    assert.ok(button.hidden && input.hidden);
    assert.match(status.textContent, i ? /Tech HIVE/ : /Legacy HIVE/);
    await submit();
    assert.equal(posts.length, initial + 2);
  }
  assert.notEqual(posts[0].operationId, posts[2].operationId);
});

test('edited interest after a disconnect starts a new request', async () => {
  const ids = [];
  const [{ input, button, submit }] = createForms(async (url, options) => {
    ids.push(JSON.parse(options.body).operationId);
    throw new Error('offline');
  });
  for (const address of ['first@example.invalid', 'next@example.invalid']) {
    input.value = address;
    await submit();
    assert.equal(button.disabled, false);
    assert.equal(input.readOnly, false);
    assert.equal(input.value, address);
  }
  assert.equal(ids.length, 2);
  assert.notEqual(ids[0], ids[1]);
});
