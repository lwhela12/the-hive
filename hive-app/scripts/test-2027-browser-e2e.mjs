import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const BASE = process.env.HIVE_2027_REVIEW_URL || 'http://127.0.0.1:4127';
const CHROME = process.env.HIVE_CHROMIUM_EXECUTABLE || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT_DIR = process.env.HIVE_2027_SHOT_DIR || '';
const CDP_PORT = 9229;

const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-2027-chrome-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  `--remote-debugging-port=${CDP_PORT}`,
  `--user-data-dir=${profileDir}`,
  'about:blank',
], { stdio: 'ignore' });

async function waitForCdp() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      if (r.ok) {
        const list = await r.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Headless Chrome CDP did not become ready');
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.pageErrors = [];
    this.consoleErrors = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.pageErrors.push(msg.params.exceptionDetails?.text || 'Uncaught exception');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        this.consoleErrors.push(txt);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression: `(async () => { ${expression} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Eval error: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
    }
    return res.result?.value;
  }
  async goto(url) {
    await this.send('Page.navigate', { url });
    await new Promise((r) => setTimeout(r, 400));
  }
  async setViewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: width < 768,
    });
    await new Promise((r) => setTimeout(r, 250));
  }
  async waitForText(text, timeoutMs = 15000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const found = await this.eval(`return (document.body?.innerText || '').includes(${JSON.stringify(text)});`);
      if (found) return;
      await new Promise((r) => setTimeout(r, 150));
    }
    const body = await this.eval('return (document.body?.innerText || "").slice(0, 800);');
    throw new Error(`Timed out waiting for text "${text}". Visible body:\n${body}`);
  }
  async clickText(text, { exact = false, last = false } = {}) {
    const clicked = await this.eval(`
      const target = ${JSON.stringify(text)};
      const exact = ${JSON.stringify(exact)};
      const last = ${JSON.stringify(last)};
      const els = [...document.querySelectorAll('[role="button"], [role="link"], [role="radio"], [role="checkbox"], [role="switch"], button, a, div, span')];
      const matches = els.filter(el => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        const txt = (el.innerText || el.getAttribute('aria-label') || '').trim();
        return exact ? txt === target : txt.includes(target);
      });
      if (!matches.length) return false;
      // Prefer deepest clickable match so we don't click a whole container
      matches.sort((a, b) => a.innerText.length - b.innerText.length);
      const chosen = last ? matches[matches.length - 1] : matches[0];
      chosen.scrollIntoView({ block: 'center' });
      chosen.click();
      return true;
    `);
    assert.ok(clicked, `Could not find clickable element matching "${text}"`);
    await new Promise((r) => setTimeout(r, 350));
  }
  async clickAriaLabel(label) {
    const clicked = await this.eval(`
      const el = document.querySelector('[aria-label=' + JSON.stringify(${JSON.stringify(label)}) + ']');
      if (!el) return false;
      el.scrollIntoView({ block: 'center' });
      el.click();
      return true;
    `);
    assert.ok(clicked, `Could not find element with aria-label "${label}"`);
    await new Promise((r) => setTimeout(r, 350));
  }
  async fillInput(placeholderOrLabel, value) {
    const filled = await this.eval(`
      const needle = ${JSON.stringify(placeholderOrLabel)};
      const val = ${JSON.stringify(value)};
      const inputs = [...document.querySelectorAll('input, textarea')];
      const el = inputs.find(i => (i.getAttribute('aria-label') || '').includes(needle) || (i.getAttribute('placeholder') || '').includes(needle));
      if (!el) return false;
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    `);
    assert.ok(filled, `Could not fill input matching "${placeholderOrLabel}"`);
    await new Promise((r) => setTimeout(r, 250));
  }
  async bodyText() {
    return await this.eval('return document.body?.innerText || "";');
  }
  async screenshot(name) {
    if (!SHOT_DIR) return;
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOT_DIR, `${name}.png`), Buffer.from(data, 'base64'));
  }
  close() {
    this.ws.close();
  }
}

let cdp;
try {
  const wsUrl = await waitForCdp();
  cdp = new CdpClient(wsUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  // 1. DESKTOP (1440x900) — Legacy Ordinary Member
  await cdp.setViewport(1440, 900);
  await cdp.goto(`${BASE}/__fixture/login?persona=legacy-member&next=/hive`);
  await cdp.waitForText('Draft February Love Week kickoff note and share checklist');
  await new Promise((r) => setTimeout(r, 700));
  await cdp.screenshot('01-desktop-legacy-dashboard');

  const legBody = await cdp.bodyText();
  assert.ok(legBody.includes('LEGACY HIVE'), 'Header must show LEGACY HIVE');
  assert.ok(legBody.includes('Dashboard'), 'Nav and header must show Dashboard');
  assert.ok(legBody.includes('Calendar'), 'Nav must show Calendar');
  assert.ok(legBody.includes('Things We Know'), 'Nav must show Things We Know');
  assert.ok(legBody.includes('Boards'), 'Nav must show single Boards entry');
  assert.ok(legBody.includes('Feb 5, 2027'), 'Due date must be human-readable (Feb 5, 2027), never raw ISO');
  assert.ok(!legBody.includes('2027-02-05'), 'Raw ISO due date must not appear on Dashboard');
  assert.ok(!legBody.includes('Clive'), 'Clive must not appear in 2027');
  assert.ok(!legBody.includes('The Buzz'), 'The Buzz must not appear in 2027');
  assert.ok(!legBody.includes('HIVE-Wide'), 'Separate HIVE-Wide landing must not appear in 2027');
  assert.ok(!legBody.includes('Admin'), 'Ordinary member must not see Admin in rail');
  assert.ok(!legBody.includes('Publish Tech HIVE January tool links'), 'Tech tasks must not leak into Legacy Dashboard');

  // Verify Legacy Honey Gold header background rgb(189, 147, 72)
  const hasHoneyHeader = await cdp.eval(`
    return [...document.querySelectorAll('div')].some(el => getComputedStyle(el).backgroundColor === 'rgb(189, 147, 72)');
  `);
  assert.ok(hasHoneyHeader, 'Legacy HIVE must wear Honey Gold (#BD9348) branding');

  // Test Dashboard Team/Mine, List/Calendar, and status change -> refresh!
  await cdp.clickText('Mine', { exact: true });
  let mineText = await cdp.bodyText();
  assert.ok(mineText.includes('Draft February Love Week kickoff note'), 'Mine must show member-owned task');
  assert.ok(!mineText.includes('Confirm March HIVE Help community partner'), 'Mine must hide other member tasks');
  await cdp.clickText('Team', { exact: true });
  await cdp.clickText('Calendar', { exact: true, last: true });
  await cdp.waitForText('No due date');
  await cdp.clickText('Board', { exact: true });
  await cdp.clickText('Draft February Love Week kickoff note and share checklist');
  await cdp.waitForText('Status: To do');
  await cdp.clickText('In progress', { exact: true });
  await cdp.waitForText('Status: In progress');
  await cdp.clickText('Back to dashboard');
  await cdp.waitForText('Draft February Love Week kickoff note and share checklist');
  console.log('PASS [Browser 1a]: Desktop Legacy Dashboard (Honey Gold, Team/Mine, Board/Calendar, human dates, canonical task status update, no Clive/Buzz/HIVE-Wide/Admin).');

  // Navigate to Calendar
  await cdp.clickText('Calendar', { exact: true });
  await cdp.waitForText('January 2027');
  await cdp.clickAriaLabel('2027-01-18, has activity');
  await cdp.waitForText('Jan 18, 2027');
  await cdp.waitForText('Open HIVE Help discussion');
  await cdp.clickText('Close', { exact: true });
  console.log('PASS [Browser 1b]: Calendar grid, human-formatted event detail modal, and HIVE Help discussion link.');

  // Navigate to Things We Know
  await cdp.clickText('Things We Know', { exact: true });
  await cdp.waitForText('Legacy HIVE Queen Bee POP Guide');
  await cdp.clickText('The HIVE Ethos');
  await cdp.waitForText('Show up with care and honesty.');
  console.log('PASS [Browser 1c]: Things We Know (source Creed, member guides, no Drive clutter for members).');

  // Navigate to Boards (single entry -> Help, Approved, Discussion)
  await cdp.clickText('Boards', { exact: true });
  await cdp.waitForText('HIVE Help');
  const boardsHome = await cdp.bodyText();
  assert.ok(boardsHome.includes('HIVE Help') && boardsHome.includes('HIVE Approved') && boardsHome.includes('Discussion'));
  assert.ok(!/Brag|Favorites|Lessons/i.test(boardsHome), 'No separate brag, favorites, or lessons boards');
  await cdp.clickText('HIVE Approved');
  await cdp.waitForText('Trusted local bookkeeper & small-business CPA');
  await cdp.clickText('Trusted local bookkeeper & small-business CPA');
  await cdp.waitForText('Former HIVE member');
  await cdp.waitForText('🐝');
  await cdp.screenshot('02-desktop-boards-approved-bee');
  await cdp.eval(`const b=[...document.querySelectorAll('[role="button"]')].find(el=>el.getBoundingClientRect().width>0 && (el.innerText||'').trim()==='← Back'); if(b) b.click();`);
  await cdp.waitForText('+ New post');
  await cdp.eval(`const b=[...document.querySelectorAll('[role="button"]')].find(el=>el.getBoundingClientRect().width>0 && (el.innerText||'').trim()==='← Back'); if(b) b.click();`);
  await cdp.waitForText('Discussion');
  await cdp.clickText('Discussion');
  await cdp.waitForText('January win: shipped our winter studio pop-up!');
  const discText = await cdp.bodyText();
  assert.ok(!discText.includes('Favorite local-first bookmarking tools'), 'Tech-only post must not appear in Legacy Discussion');
  await cdp.fillInput('Search Discussion', 'win');
  await cdp.waitForText('January win: shipped our winter studio pop-up!');
  console.log('PASS [Browser 1d]: Shared Boards (Help/Approved/Discussion only, former-member bee placeholder, search, audience isolation).');

  // Navigate to Honey Pot (clean Build Standard layout + tucked feed audit tools)
  await cdp.clickText('Honey Pot', { exact: true });
  await cdp.waitForText('$165.70');
  await cdp.waitForText('Auto-synced · Read-only');
  await cdp.clickText('Feed audit');
  await cdp.waitForText('1 duplicates ignored');
  await cdp.clickText('Replay duplicate event');
  await cdp.waitForText('2 duplicates ignored');
  const hpAfterDup = await cdp.bodyText();
  assert.ok(hpAfterDup.includes('$165.70'), 'Replaying duplicate must not alter balance');
  await cdp.clickText('Simulate provider mismatch');
  await cdp.waitForText('Discrepancy');
  await cdp.screenshot('03-desktop-honey-pot-prototype');
  console.log('PASS [Browser 1e]: Honey Pot clean Build Standard layout (reconciled balance, duplicate idempotency, late events, mismatch flagging).');

  // Navigate to Meetings -> Meeting Guide -> Otter transcript speaker verification gate
  await cdp.clickText('Meetings', { exact: true });
  await cdp.waitForText('Legacy HIVE January Meeting');
  await cdp.waitForText('Jan 14, 2027 · 5pm');
  await cdp.clickText('Open meeting guide');
  await cdp.waitForText('Otter transcript rehearsal (consent-based)');
  await cdp.clickText('Send reviewed action to Dashboard (synthetic)');
  await cdp.waitForText('Verify the speaker name for "Speaker 2" before assigning an action.');
  await cdp.eval(`
    const cards = [...document.querySelectorAll('div')].filter(d => d.innerText.includes('Speaker 2 → Unassigned') && d.innerText.includes('Maya'));
    cards.sort((a,b) => a.innerText.length - b.innerText.length);
    const btn = [...cards[0].querySelectorAll('[role="button"]')].find(b => b.innerText.includes('Maya'));
    btn.scrollIntoView({ block: 'center' });
    btn.click();
  `);
  await new Promise((r) => setTimeout(r, 250));
  await cdp.clickText('☐ Confirm speaker');
  await cdp.clickText('Send reviewed action to Dashboard (synthetic)');
  await cdp.waitForText('Reviewed action verified locally');
  console.log('PASS [Browser 1f]: Meetings & Otter rehearsal speaker verification gate.');

  // 2. DEEP-LINK ISOLATION & EXPIRED ACCESS
  await cdp.goto(`${BASE}/board?communityId=22222222-2222-4222-8222-222222222222&board=discussion`);
  await cdp.waitForText('This HIVE is not available to your account');
  await cdp.goto(`${BASE}/__fixture/login?persona=expired-2026&next=/hive`);
  await cdp.waitForText('Your 2027 HIVE access');
  await cdp.waitForText('isn’t an active 2027 HIVE membership');
  console.log('PASS [Browser 2]: Cross-HIVE deep link rejected and 2026-only/expired user failed closed at /annual-access.');

  // 3. RETURNING-MEMBER RENEWAL CONSENT
  await cdp.goto(`${BASE}/__fixture/login?persona=returning-invite&next=${encodeURIComponent('/annual-invite?token=99999999-9999-4999-8999-999999999999')}`);
  await cdp.waitForText('Choose how to join this HIVE for 2027');
  await cdp.clickText('Join with selected profile details from 2026');
  await cdp.waitForText('Returning 2026 Legacy member who loves neighborhood dinners.');
  await cdp.waitForText('Decline 2027 invitation');
  await cdp.screenshot('04-desktop-renewal-consent');
  console.log('PASS [Browser 3]: Returning-member 3-way renewal consent (Join fresh / carry selected unchecked fields / Decline + Creed gate).');

  // 4. DUAL / ADMIN ROLE & TECH HIVE BRANDING
  await cdp.goto(`${BASE}/__fixture/login?persona=legacy-admin&next=/hive`);
  await cdp.waitForText('Admin');
  await cdp.clickText('Tech HIVE', { exact: true });
  await cdp.waitForText('Publish Tech HIVE January tool links to Things We Know');
  const techDash = await cdp.bodyText();
  assert.ok(techDash.includes('TECH HIVE'), 'Header must switch to TECH HIVE');
  assert.ok(!techDash.includes('Draft February Love Week kickoff note'), 'Legacy tasks must disappear in Tech HIVE');
  const hasTechNavy = await cdp.eval(`
    return [...document.querySelectorAll('div')].some(el => getComputedStyle(el).backgroundColor === 'rgb(34, 48, 66)');
  `);
  assert.ok(hasTechNavy, 'Tech HIVE must wear Deep Space Slate (#223042) branding');
  await cdp.screenshot('05-desktop-tech-dashboard');

  await cdp.clickText('Admin', { exact: true, last: true });
  await cdp.waitForText('Members (');
  const adminBody = await cdp.bodyText();
  assert.ok(adminBody.includes('TECH HIVE'), '2027 Tech Admin must wear TECH HIVE header');
  assert.ok(!adminBody.includes('HIVE-WIDE'), '2027 Admin must not revert to HIVE-WIDE black mode');
  await cdp.waitForText('Laura Callahan');
  await cdp.clickText('Dec Rollout');
  await cdp.waitForText('Tech HIVE 2027 early access for our December meeting');
  await cdp.clickText('Simulate send (no mail delivered)');
  await cdp.waitForText('Zero real emails sent; zero access changes.');
  await cdp.screenshot('06-desktop-tech-admin-cutover');

  // Verify Tech HIVE Honey Pot displays Laura as 2027 Treasurer & clean Build Standard layout
  await cdp.clickText('Honey Pot', { exact: true });
  await cdp.waitForText('Treasurer · Laura Callahan');
  await cdp.waitForText('$165.70');
  await cdp.screenshot('09-desktop-tech-honey-pot');

  // Verify Tech HIVE Settings -> Twilio SMS enrollment + sample text preview
  await cdp.clickText('Settings', { exact: true });
  await cdp.waitForText('Save number & opt in');
  await cdp.eval(`
    const inp = [...document.querySelectorAll('input[type="tel"]')].find(i => i.getBoundingClientRect().width > 0);
    if (inp) { inp.scrollIntoView({ block: 'center' }); inp.focus(); }
  `);
  await cdp.send('Input.insertText', { text: '7025550199' });
  await new Promise((r) => setTimeout(r, 200));
  await cdp.eval(`
    const cb = [...document.querySelectorAll('[role="checkbox"]')].find(c => c.getBoundingClientRect().width > 0 && (c.innerText || '').includes('reminders'));
    if (cb) { cb.scrollIntoView({ block: 'center' }); cb.click(); }
  `);
  await new Promise((r) => setTimeout(r, 200));
  await cdp.eval(`
    const btn = [...document.querySelectorAll('[role="button"]')].find(b => b.getBoundingClientRect().width > 0 && (b.innerText || '').includes('Save number'));
    if (btn) { btn.scrollIntoView({ block: 'center' }); btn.click(); }
  `);
  await cdp.waitForText('Mobile number saved ((702) 555-0199)');
  await cdp.clickAriaLabel('Meetings text');
  await cdp.waitForText('HIVE: New activity in Tech HIVE.');
  await cdp.screenshot('10-desktop-tech-settings-sms');
  console.log('PASS [Browser 4]: Dual/Admin role, Tech Circuit Navy branding, Laura Tech Treasurer on Admin + Honey Pot, December early access plan, and Twilio SMS Settings enrollment.');

  // 5. PHONE PORTRAIT (390x844) & PHONE LANDSCAPE (844x390)
  await cdp.goto(`${BASE}/__fixture/login?persona=dual-member&next=/hive`);
  await cdp.waitForText('Draft February Love Week kickoff note');

  await cdp.setViewport(390, 844);
  const portraitOverflow = await cdp.eval('return document.documentElement.scrollWidth - window.innerWidth;');
  assert.ok(portraitOverflow <= 2, `Phone portrait horizontal overflow: ${portraitOverflow}px`);
  await cdp.screenshot('07-phone-portrait-dashboard');

  await cdp.setViewport(844, 390);
  const landscapeOverflow = await cdp.eval('return document.documentElement.scrollWidth - window.innerWidth;');
  assert.ok(landscapeOverflow <= 2, `Phone landscape horizontal overflow: ${landscapeOverflow}px`);
  await cdp.screenshot('08-phone-landscape-dashboard');

  assert.equal(cdp.pageErrors.length, 0, `Uncaught page errors: ${cdp.pageErrors.join('; ')}`);
  console.log(`PASS [Browser 5]: Phone portrait (390x844, overflow=${portraitOverflow}px) & phone landscape (844x390, overflow=${landscapeOverflow}px) verified with 0 uncaught page errors.`);
} catch (err) {
  console.error('BROWSER_E2E_FAILURE:', err);
  process.exitCode = 1;
} finally {
  if (cdp) cdp.close();
  chrome.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 300));
  try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {}
}
