// Only the opt-out endpoint remains active. Never inspect a signup body or an old link's parameters.
export default function newsletterEnded(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const message = 'The HIVE newsletter ended in 2026.';
  if (req.method === 'GET' && String(req.headers?.accept || '').includes('text/html')) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(410).send(`<!doctype html>
<html lang="en">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>HIVE · Newsletter</title>
<style>
*{box-sizing:border-box}
body{margin:0;display:grid;min-height:100svh;place-items:center;background:#f6f4e5;color:#332d24;font:17px/1.6 system-ui,sans-serif}
main{max-width:30rem;text-align:center;background:#fffdf5;border:1px solid #d9c699;border-radius:18px;padding:clamp(20px,6vw,48px);margin:18px}
h1{font:normal clamp(24px,5vw,34px)/1.2 Georgia,serif;margin:0}
a{display:inline-flex;align-items:center;min-height:44px;border-radius:28px;background:#493623;color:#fffdf5;font-weight:600;padding:10px 24px}
a:focus-visible{outline:3px solid #855416;outline-offset:4px}
</style>
<main><h1>${message}</h1>
<p>Thanks for reading. You can visit HIVE to see what we’re up to now.</p>
<a href="/">Visit HIVE</a></main></html>`);
  }
  return res.status(410).json({ ok: false, subscribed: false, newsletters: [], reason: 'retired', message });
}
