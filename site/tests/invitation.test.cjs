'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createForms } = require('./fixtures/interest.cjs');

const base = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(base, file), 'utf8');
const html = read('index.html');

test('the honey masthead matches each safe area and navy is a Tech accent', () => {
  const css = read('assets/invitation.css');
  const theme = JSON.parse(read('site.webmanifest')).theme_color;
  assert.ok(css.includes('--amber:' + theme + ';'));
  for (const selector of ['html', '.topbar', '.topbar::before']) {
    assert.match(css.split('\n').find(line => line.startsWith(selector + ' {')), /background:var\(--amber\)/);
  }
  assert.ok(read('api/interested.js').includes('name="theme-color" content="' + theme + '"'));
  assert.match(css, /\.tech \{--accent:var\(--slate\)/);
  assert.match(css, /\.legacy \{--accent:var\(--espresso\)/);
  assert.doesNotMatch(css.split('\n').filter(line => !line.startsWith('.tech {')).join('\n'), /var\(--(?:slate|sky)\)/);
});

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

test('both invitations, the origin letter and contact paths work as native links', () => {
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const branch of ['legacy', 'tech']) {
    assert.ok(html.includes('class="branch-link ' + branch + '" href="#' + branch + '-h"'));
    assert.ok(html.includes('src="/assets/' + branch + '-hive-2027.webp"'));
  }
  for (const [, img] of html.matchAll(/<img ([^>]+)>/g)) {
    assert.match(img, /\balt="/);
    assert.match(img, /\bwidth="\d+"/);
    assert.match(img, /\bheight="\d+"/);
  }
  assert.match(html, /id="interest-fallback".*mailto:/);
  assert.match(html, /id="hello-fallback".*mailto:/);
  assert.equal((html.match(/<form hidden /g) || []).length, 2);
  assert.ok(read('assets/invitation.js').includes("requestJSON('https://savedyouaseatstudios.com/api/ethos')"));
  assert.match(html, /Saved You a Seat Studios Ethos/);
  assert.doesNotMatch(read('assets/invitation.css'), /backdrop-filter\s*:\s*blur/);
});

test('the seal opens the story with an accessible close link and a no-script fallback', () => {
  const css = read('assets/invitation.css');
  assert.match(html, /<a class="wax" href="#letter" aria-label="/);
  assert.match(html, /<dialog id="letter" aria-labelledby="letter-title">/);
  assert.match(html, /<a class="close-letter" href="#top" aria-label="Close letter"/);
  assert.match(css, /#letter:target:not\(\[data-modal\]\)/);
  assert.match(css, /prefers-reduced-motion:no-preference/);
  assert.match(html, /Trap Door Spiders/);
  assert.match(html, /Bumblebee Ball/);
  assert.match(html, /Queen(?:&nbsp;| )Bee/);
});

test('the seal and Legacy share the same accessible 2026 wins sheet, including without scripts', () => {
  const wins = html.match(/<dialog id="wins-2026" aria-labelledby="wins-title">([\s\S]+?)<\/dialog>/)[1];
  assert.equal((html.match(/href="#wins-2026"/g) || []).length, 2);
  assert.match(wins, /class="close-letter" href="#top" aria-label="Close 2026 wins"/);
  assert.match(wins, /id="wins-title"/);
  assert.equal((wins.match(/<li>/g) || []).length, 24);
  assert.match(wins, /href="#letter"/);
  assert.match(wins, /href="#hives"/);
  assert.match(read('assets/invitation.css'), /#wins-2026:target:not\(\[data-modal\]\)/);
  assert.doesNotMatch(html, /docs\.google\.com|drive\.google\.com|meet\.google\.com/);
});

test('the letter and Ball tell the same 24 stories, without presenter prompts or private links', () => {
  const { renderLetter } = require('../../hive-app/scripts/render-ball-wins.cjs');
  const chapters = require('../../hive-app/lib/ballWins2026.json');
  const sheet = html.split('<!-- Begin 2026 wins -->')[1].split('<!-- End 2026 wins -->')[0];
  assert.equal(html, renderLetter(html), 'Run node hive-app/scripts/render-ball-wins.cjs');
  assert.deepEqual(Array.from(sheet.matchAll(/<ol class="wins" start="(\d+)">/g), m => +m[1]), [1,4,7,10,13,16,19,22]);
  assert.equal(new Set(chapters.flatMap(c => c.wins.map(w => w.title))).size, 24);
  for (const c of chapters) {
    assert.equal(c.wins.length, 3);
    assert.ok(!html.includes(c.prompt));
  }
  assert.doesNotMatch(sheet, /href=|@|https?:|\b(?:therapy|therapist|sexologist)\b/i);
  assert.match(sheet, /Circus Couture and the Taste! performances, HIVE members showed up to cheer on our performer friends/);
  assert.doesNotMatch(sheet, /same duo|we (?:got|helped) [^.]* (?:perform|stage)/i);
  assert.doesNotMatch(html, /send nat a wish|A wish or a local cause|value="wish"/i);
  assert.match(html, /value="cause">A local cause for HIVE Help/);
  assert.match(read('assets/invitation.js'), /topic.value = 'cause'/);
  for (const phrase of ['manuscripts', 'Creative Cockpit', 'bottle-walking', 'a year', 'food drive', 'vision board', 'got married']) {
    assert.ok(sheet.includes(phrase), phrase);
  }
});

test('Legacy has a static closure, and only Tech offers a form or fallback', () => {
  const legacy = html.split('<article class="chapter legacy"')[1].split('</article>')[0];
  assert.match(legacy, /Legacy HIVE is closed for the 2027 vintage\./);
  assert.match(legacy, /You can still accept it/);
  assert.doesNotMatch(legacy, /<form|<input|mailto:|interested/);
  assert.doesNotMatch(html, /December 31, 2026|Interested in both|default-email/);
  assert.deepEqual([...html.matchAll(/data-hive-interest="([^"]+)"/g)].map(m => m[1]), ['tech']);
  const tech = html.split('<article class="chapter tech"')[1].split('</article>')[0];
  assert.match(tech, /any time of year.*Nat and Lucas review the list and send invitations by email/);
  assert.match(tech, /id="interest-fallback".*Tech HIVE.*mailto:/);
});

test('link previews and responsive stationery use the new assets at both sizes', () => {
  assert.doesNotMatch(html, /meadow|(?:legacy|tech)-(?:room|comb)/i);
  const share = 'https://the-hive.app/assets/hive-gold-seal.jpg';
  for (const tag of ['og:image', 'twitter:image']) {
    assert.ok(html.includes('="' + tag + '" content="' + share + '"'));
    assert.ok(html.includes('="' + tag + ':alt" content="A cream envelope'));
  }
  const photos = Array.from(html.matchAll(/srcset="([^"]+)"/g), match => match[1]);
  assert.equal(photos.length, 2);
  assert.equal(photos[0], photos[1]);
  for (const file of ['hive-letter-small.webp', 'hive-letter.webp']) {
    const url = '/assets/' + file;
    assert.ok(photos[0].includes(url));
    const bytes = fs.statSync(path.join(base, url)).size;
    assert.ok(bytes > 0 && bytes < (file.includes('small') ? 100 : 350) * 1024);
  }
});

test('Tech validates, rejects double submits and retains the retry ID without making external requests', async () => {
  const posts = [];
  const pending = [];
  const forms = createForms((url, options) => {
    posts.push({ url, method: options.method, ...JSON.parse(options.body) });
    return new Promise(resolve => pending.push((ok, data) => resolve({ ok, json: async () => data })));
  });
  assert.equal(forms.length, 1);
  for (const { input, button, submit, form, status } of forms) {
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
    assert.equal(posts[initial].hive, 'tech');
    assert.equal(posts[initial].url, '/api/interested');
    assert.equal(posts[initial].method, 'POST');
    assert.equal(posts[initial].email, 'test@example.invalid');
    assert.match(posts[initial].operationId, /^[a-f0-9-]{36}$/i);
    pending.shift()(true, { ok: true });
    await retry;
    assert.ok(button.hidden && input.hidden);
    assert.match(status.textContent, /Tech HIVE/);
    await submit();
    assert.equal(posts.length, initial + 2);
  }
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
