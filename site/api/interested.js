import signupLimit from '../lib/signup-limit.js';
import { metric } from '@vercel/functions';
import interest from '../assets/public-hives.js';

const PAGE = (title, body) => `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#e5b45e">
<meta name="robots" content="noindex">
<title>${title} — HIVE</title>
<link rel="stylesheet" href="/assets/invitation.css?v=honey-1">
</head><body class="interest-page"><main>
  <img src="/assets/bee-sm.webp" width="48" height="36" alt="HIVE">
  ${body}
  <a href="/#hives">Explore both HIVEs</a>
</main></body></html>`;

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Older newsletter links may name a different public branch.
async function hiveLook(url, key, slug) {
  const plain = { label: interest.labelFor(slug) };
  if (!slug || !url || !key || Object.hasOwn(interest.initialHives(), slug)) return plain;
  try {
    const r = await fetch(
      `${url.replace(/\/$/, '')}/rest/v1/public_hives?slug=eq.${encodeURIComponent(slug)}&select=name&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(2500) }
    );
    if (!r.ok) {
      console.warn('[hive.interest]', { status: r.status, code: 'label_declined' });
      return plain;
    }
    const rows = await r.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row?.name) return plain;
    return { label: String(row.name) };
  } catch {
    console.warn('[hive.interest]', { code: 'label_unavailable' });
    return plain;
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const signupLimited = signupLimit();
export default async function handler(req, res) {
  const start = Date.now();
  res.setHeader('Cache-Control', 'no-store');
  let outcome = 'error';
  try {
    if (req.method !== 'GET' && req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      outcome = 'method';
      return res.status(405).json({ ok: false });
    }
    return await handleInterest(req, res, result => { outcome = result; });
  } finally {
    const tags = { outcome };
    try {
      metric('hive.interest.request', 1, tags);
      metric('hive.interest.duration_ms', Date.now() - start, tags);
    } catch {
      console.warn('[hive.interest]', { code: 'metrics_unavailable' });
    }
  }
}

async function handleInterest(req, res, record) {
  const isGet = req.method === 'GET';
  record(isGet ? 'form' : 'invalid');
  // A newsletter already open in a browser might still POST its original query.
  const hasBody = !isGet && req.body && Object.keys(req.body).length > 0;
  let q = hasBody ? req.body : req.query || {};
  if (typeof q === 'string') {
    try { q = JSON.parse(q); } catch { return res.status(400).json({ ok: false }); }
  }
  if (!q || typeof q !== 'object' || Array.isArray(q) ||
      (q.hive != null && typeof q.hive !== 'string') ||
      (hasBody && typeof q.email !== 'string')) {
    return res.status(400).json({ ok: false });
  }
  const hive = interest.canonicalSlug((q.hive || '').trim().toLowerCase()) || null;
  const newsletter = !hasBody || q.source === 'newsletter';
  if ((!newsletter && !Object.hasOwn(interest.initialHives(), hive)) ||
      (hive && !/^[a-z0-9_-]{1,80}$/.test(hive))) {
    return res.status(400).json({ ok: false });
  }

  // The server clock decides. Never write a late request, even from an old tab.
  if (interest.interestClosed(hive)) {
    record('closed');
    if (!isGet) return res.status(410).json({ ok: false, code: 'legacy_closed' });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(PAGE('Legacy HIVE', `
      <h1>Legacy HIVE</h1>
      <p>${interest.legacyClosedMessage}</p>
      <a class="btn" href="/#tech-h">Explore Tech HIVE</a>`));
  }
  const email = typeof q.email === 'string' ? q.email.trim().toLowerCase() : '';
  const valid = EMAIL.test(email) && email.length <= 254;
  const name = typeof q.name === 'string' ? q.name.trim().slice(0, 200) : '';
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;

  if (isGet) {
    const label = escapeHtml((await hiveLook(url, key, hive)).label);
    const deadline = hive === 'default' ? ' Join the list by December 31, 2026 (Pacific time).' : '';
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(PAGE(label, `
      <h1>Interested in ${label}?</h1>
      <p id="${hive || ''}-terms">Membership is by invitation.${deadline} Nat and Lucas review the list and send invitations by email.</p>
      <form hidden class="branch-interest" data-hive-interest="${hive || ''}" data-source="newsletter" data-name="${escapeHtml(name)}" action="/api/interested" method="post" novalidate>
        <label for="email">${valid ? 'Confirm your email' : 'Your email'}</label>
        <div class="interest-row">
          <input type="email" inputmode="email" autocomplete="email" id="email" name="email" placeholder="you@example.com" maxlength="254" required aria-describedby="${hive || ''}-terms interest-status" value="${valid ? escapeHtml(email) : ''}"${valid ? ' readonly' : ''}>
          <button type="submit" class="btn">I’m interested</button>
        </div>
        <p role="status" id="interest-status" aria-live="polite"></p>
      </form>
      <p id="interest-fallback">Questions? <a href="/#hello">Say hello</a>.</p>
      <script src="/assets/public-hives.js?v=ball-2026" defer></script>
      <script src="/assets/interest-forms.js?v=ball-2026" defer></script>`));
  }

  if (!valid) return res.status(200).json({ ok: false });
  if (signupLimited(req, Date.now())) {
    record('rate_limited');
    res.setHeader('Retry-After', '600');
    return res.status(429).json({ ok: false, reason: 'rate_limited' });
  }

  record('unavailable');
  if (!url || !key) {
    console.error('[hive.interest]', { code: 'configuration' });
    return res.status(500).json({ ok: false });
  }
  // The RPC merges interest atomically by normalized email. Keep a stable
  // request ID across retries without putting any personal data in logs.
  const operationId = typeof q.operationId === 'string' && /^[a-f0-9-]{36}$/i.test(q.operationId) ? q.operationId : null;
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/join_waitlist`, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json',
        ...(operationId ? { 'X-Request-ID': operationId } : {}) },
      body: JSON.stringify({
        p_email: email,
        p_name: name || null,
        p_interested_in: hive,
        p_source: newsletter ? 'newsletter' : 'public-site',
      }),
    });
    record(r.ok ? 'saved' : 'declined');
    if (!r.ok) console.warn('[hive.interest]', { status: r.status, code: 'waitlist_declined' });
    return res.status(200).json({ ok: r.ok });
  } catch {
    console.error('[hive.interest]', { code: 'waitlist_unavailable' });
    return res.status(200).json({ ok: false });
  }
}
