import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { withMetrics } from '../_metrics.mjs';

// An existing browser sign-in can move once to the same HIVE application in
// Studio. It does not sign anyone into Studio or confer any Studio permissions.
// Only the same-origin client and the identity verified by HIVE Auth are used.
export function signMemberHandoff(user, destination, secret, now = Math.floor(Date.now() / 1000)) {
  if (!user?.id || !user.email || !user.email_confirmed_at || !secret || secret.length < 16) return null;
  // For other destinations the browser keeps the full link and signs in there.
  const allowed = /^\/(?:branches|hive-wide|board|hive-wide-boards|profile|meetings|meeting-helper|surveys|beforewemeet|endofmonth|monthly-tuneup|messages|members|app-feedback|buzz|honey-pot|settings|admin|checkin\/(?:og|tech)|halfway\/(?:og|tech))$/;
  if (typeof destination !== 'string' || !allowed.test(destination)) return null;
  const payload = Buffer.from(JSON.stringify({
    email: user.email.trim().toLowerCase(), memberId: user.id, world: 'hive',
    jti: crypto.randomUUID(), iat: now, exp: now + 30, returnTo: destination,
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return payload + '.' + signature;
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false });
  }
  if (req.headers.origin !== 'https://app.the-hive.app' ||
      !req.headers['content-type']?.startsWith('application/json')) {
    return res.status(403).json({ ok: false });
  }
  const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
  if (!bearer) return res.status(401).json({ ok: false });
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const secret = process.env.SYAS_SSO_SECRET_HIVE?.trim();
  if (!url || !key || !secret || secret.length < 16) return res.status(503).json({ ok: false });
  try {
    const auth = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await auth.auth.getUser(bearer[1]);
    if (error || !data.user) return res.status(401).json({ ok: false });
    const token = signMemberHandoff(data.user, req.body?.returnTo, secret);
    if (!token) return res.status(400).json({ ok: false });
    // /sso/exchange checks the subject, consumes the nonce and requires a current
    // membership before creating a new HIVE session. No email is sent.
    return res.status(200).json({ token });
  } catch {
    return res.status(503).json({ ok: false });
  }
}

export default withMetrics('continue', handler);
