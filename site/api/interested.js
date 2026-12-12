import { metric } from '@vercel/functions';

const PAGE = (title, body) => `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#223042">
<meta name="robots" content="noindex">
<title>${title} — HIVE</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;
    background:#223042;color:#313130;
    font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:24px}
  .card{max-width:30rem;text-align:center;background:#fffdf5;
    border:1px solid rgba(189,147,72,.28);border-radius:18px;padding:40px 32px;
    box-shadow:0 16px 44px rgba(138,106,47,.10)}
  h1{font-family:Georgia,serif;font-size:1.5rem;margin:0 0 12px}
  p{line-height:1.65;color:#5c5a54;margin:0 0 8px}
  a{color:#8a6a2f}
  .who{font-weight:600;color:#313130}
  button{margin-top:18px;border:0;border-radius:999px;background:#7b5418;
    color:#fffdf5;font-size:1rem;font-weight:700;padding:13px 26px;cursor:pointer}
  button:disabled{opacity:.6;cursor:default}
</style>
</head><body><div class="card">${body}</div></body></html>`;

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * What this HIVE is actually called.
 *
 * This used to be `hive === 'tech' ? 'Tech HIVE' : 'HIVE'` — a ternary that
 * knew exactly one HIVE by name and called every other one "HIVE". Nat, on
 * rewriting the public site, 2026-08-14: *"don't reword it for three, just
 * reword it for multiple, that way we don't have to keep going and adding it
 * every time we make a change."*
 *
 * So it asks the database, which already knows every HIVE's display name and
 * colour. A HIVE created tomorrow works here the moment it exists, with
 * nobody editing this file. Falls back to plain "HIVE" if the lookup fails,
 * because a slow database should never stop somebody putting their hand up.
 */
async function hiveLook(url, key, slug) {
  const plain = { label: slug === 'default' ? 'Legacy HIVE' : slug === 'tech' ? 'Tech HIVE' : 'HIVE', colour: '#bd9348' };
  if (!slug || !url || !key) return plain;
  try {
    const r = await fetch(
      `${url.replace(/\/$/, '')}/rest/v1/public_hives?slug=eq.${encodeURIComponent(slug)}&select=name,accent_color`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(2500) }
    );
    if (!r.ok) {
      console.warn('[hive.interest]', { status: r.status, code: 'label_declined' });
      return plain;
    }
    const rows = await r.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row?.name) return plain;
    return { label: slug === 'default' ? 'Legacy HIVE' : String(row.name), colour: String(row.accent_color || plain.colour) };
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
  record(req.method === 'GET' ? 'form' : 'invalid');
  // Homepage forms send JSON. Existing newsletter confirmations keep their query.
  const siteForm = req.method === 'POST' && !!req.body &&
    (typeof req.body === 'string' || Object.keys(req.body).length > 0);
  let q = siteForm ? req.body : req.query || {};
  if (typeof q === 'string') {
    try { q = JSON.parse(q); } catch { return res.status(400).json({ ok: false }); }
  }
  if (siteForm && (!['default', 'tech'].includes(q?.hive) || typeof q.email !== 'string')) {
    return res.status(400).json({ ok: false });
  }
  const email = String(q.email || '').trim().toLowerCase();
  const hive = String(q.hive || '').trim().toLowerCase() || null;
  const name = String(q.name || '').trim();

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;

  // No address on the link means they came from the public site's copy of
  // the letter (the email version always carries one). Ask for it — one
  // field, then the same two-tap confirm as everyone else.
  if (!EMAIL.test(email) || email.length > 254) {
    if (req.method === 'POST') {
      res.setHeader('Content-Type', 'application/json');
      return res.status(200).json({ ok: false });
    }
    const hiveLabelAsk = (await hiveLook(url, key, hive)).label;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(PAGE(escapeHtml(hiveLabelAsk), `
      <h1>Want in on ${escapeHtml(hiveLabelAsk)}?</h1>
      <p>Pop your email in and we'll let Nat know you're interested.</p>
      <input id="em" type="email" placeholder="you@example.com" autocomplete="email"
        style="margin-top:14px;width:100%;max-width:20rem;padding:12px 14px;border:1px solid rgba(189,147,72,.4);border-radius:12px;font-size:1rem;" />
      <div><button id="go" type="button">Yes, I'm interested</button></div>
      <p id="out" style="margin-top:16px"></p>
      <script>
        var go = document.getElementById('go'), out = document.getElementById('out'), em = document.getElementById('em');
        go.addEventListener('click', function () {
          var v = (em.value || '').trim();
          if (!${EMAIL.toString()}.test(v)) { out.textContent = 'That email looks off — check it and try again.'; return; }
          go.disabled = true; out.textContent = 'One moment…';
          var qs = new URLSearchParams(window.location.search); qs.set('email', v);
          fetch(window.location.pathname + '?' + qs.toString(), { method: 'POST' })
            .then(function (r) { return r.json(); })
            .then(function (d) {
              if (d && d.ok) { go.style.display = 'none'; em.style.display = 'none'; out.innerHTML = "You're on the list \u{1F41D} Nat will be in touch."; }
              else { go.disabled = false; out.textContent = 'That did not go through. Try once more.'; }
            })
            .catch(function () { go.disabled = false; out.textContent = 'That did not go through. Try once more.'; });
        });
      </script>`));
  }

  // The yes.
  if (req.method === 'POST') {
    res.setHeader('Content-Type', 'application/json');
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
          p_source: siteForm ? 'public-site' : 'newsletter',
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

  // The ask.
  const safeEmail = escapeHtml(email);
  const hiveLabel = (await hiveLook(url, key, hive)).label;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(PAGE(escapeHtml(hiveLabel), `
    <h1>Want in on ${escapeHtml(hiveLabel)}?</h1>
    <p>We'll let Nat know you're interested, using this address:</p>
    <p class="who">${safeEmail}</p>
    <button id="go" type="button">Yes, I'm interested</button>
    <p id="out" style="margin-top:16px"></p>
    <script>
      var go = document.getElementById('go'), out = document.getElementById('out');
      go.addEventListener('click', function () {
        go.disabled = true; out.textContent = 'One moment…';
        fetch(window.location.pathname + window.location.search, { method: 'POST' })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.ok) {
              go.style.display = 'none';
              // No "before the next meeting" — Nat, 2026-08-12: "lets not make
              // promises." A page cannot commit her to a deadline.
              out.innerHTML = "You're on the list \\u{1F41D} Nat will be in touch.";
            } else {
              go.disabled = false;
              out.textContent = 'That did not go through. Try once more, or just reply to the newsletter.';
            }
          })
          .catch(function () {
            go.disabled = false;
            out.textContent = 'That did not go through. Try once more, or just reply to the newsletter.';
          });
      });
    </script>`));
}
