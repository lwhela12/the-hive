import { withMetrics } from '../_metrics.mjs';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const MAX_TOKEN_LIFETIME_SECONDS = 60;

function b64urlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function b64urlDecode(input) {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

function sanitizeReturnTo(raw) {
  const clean = String(raw || '').trim();
  if (!clean || !clean.startsWith('/') || clean.startsWith('//') || clean.includes('\\')) {
    return '/branches';
  }
  return clean.slice(0, 240);
}

export function verifyHiveSsoToken(token, secret, nowSec = Math.floor(Date.now() / 1000)) {
  if (!secret || secret.length < 16) return { ok: false, reason: 'missing_secret' };
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return { ok: false, reason: 'malformed_token' };
  const [encoded, providedSig] = parts;
  const expectedSig = b64urlEncode(crypto.createHmac('sha256', secret).update(encoded).digest());

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'invalid_signature' };
  }

  let parsed;
  try {
    parsed = JSON.parse(b64urlDecode(encoded).toString('utf8'));
  } catch {
    return { ok: false, reason: 'invalid_payload' };
  }

  const email = typeof parsed?.email === 'string' ? parsed.email.trim().toLowerCase() : '';
  const jti = typeof parsed?.jti === 'string' ? parsed.jti.trim() : '';
  const iat = typeof parsed?.iat === 'number' ? parsed.iat : NaN;
  const exp = typeof parsed?.exp === 'number' ? parsed.exp : NaN;

  if (!email || !email.includes('@')) return { ok: false, reason: 'invalid_email' };
  if (parsed?.world !== 'hive') return { ok: false, reason: 'wrong_world' };
  if (!jti || jti.length < 8 || jti.length > 128) return { ok: false, reason: 'missing_jti' };
  if (!Number.isFinite(iat) || !Number.isFinite(exp)) return { ok: false, reason: 'invalid_timestamps' };
  if (exp <= nowSec || exp <= iat) return { ok: false, reason: 'expired' };
  if (iat > nowSec + 30) return { ok: false, reason: 'future_iat' };
  if (exp - iat > MAX_TOKEN_LIFETIME_SECONDS) return { ok: false, reason: 'ttl_too_long' };

  return {
    ok: true,
    payload: {
      email,
      jti,
      iat,
      exp,
      returnTo: sanitizeReturnTo(parsed?.returnTo),
      memberId: typeof parsed?.memberId === 'string' ? parsed.memberId : null,
    },
  };
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const secret = String(process.env.SYAS_SSO_SECRET_HIVE || '').trim();
    const supabaseUrl = String(process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim();
    const anonKey = String(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();
    const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

    if (!secret || secret.length < 16 || !supabaseUrl || !anonKey || !serviceKey) {
      return res.status(503).json({ error: 'SSO handoff is not configured.' });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ error: 'Invalid JSON body.' });
      }
    }

    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    if (!token) {
      return res.status(400).json({ error: 'Missing handoff token.' });
    }

    const verified = verifyHiveSsoToken(token, secret);
    if (!verified.ok) {
      console.warn('[hive:sso]', JSON.stringify({ status: 403, code: verified.reason }));
      return res.status(403).json({ error: 'Invalid or expired sign-in handoff.', code: verified.reason });
    }

    const { payload } = verified;
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. Atomic single-use nonce consumption
    const { data: nonceOk, error: nonceErr } = await admin.rpc('consume_sso_nonce', {
      p_jti: payload.jti,
      p_expires_at: new Date(payload.exp * 1000).toISOString(),
    });
    if (nonceErr || nonceOk !== true) {
      console.warn('[hive:sso]', JSON.stringify({ status: 403, code: 'replay_rejected' }));
      return res.status(403).json({ error: 'This sign-in link has already been used.', code: 'replay_rejected' });
    }

    // 2. Strict EXISTING-USERS-ONLY check BEFORE ever calling generateLink
    const { data: existingUserId, error: lookupErr } = await admin.rpc(
      'find_existing_auth_user_by_email',
      { p_email: payload.email },
    );
    if (lookupErr || typeof existingUserId !== 'string' || !existingUserId ||
        (payload.memberId && existingUserId !== payload.memberId)) {
      console.warn('[hive:sso]', JSON.stringify({ status: 403, code: 'existing_user_required' }));
      return res.status(403).json({
        error: 'No existing HIVE account matches this email. Sign in directly once first.',
        code: 'existing_user_required',
      });
    }

    // 3. Verify active profile & HIVE membership
    const [{ data: profile }, { data: memberships }] = await Promise.all([
      admin.from('profiles').select('id,email,is_owner').eq('id', existingUserId).maybeSingle(),
      admin.from('community_memberships').select('id').eq('user_id', existingUserId).limit(1),
    ]);
    if (!profile || (!profile.is_owner && (!memberships || memberships.length === 0))) {
      console.warn('[hive:sso]', JSON.stringify({ status: 403, code: 'membership_required' }));
      return res.status(403).json({
        error: 'This account does not have an active HIVE membership.',
        code: 'membership_required',
      });
    }

    // 4. Generate 1-time token hash for verified EXISTING user & verify server-side
    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: payload.email,
    });
    const hashedToken = linkData?.properties?.hashed_token;
    if (linkErr || !hashedToken) {
      console.error('[hive:sso]', JSON.stringify({ status: 500, code: 'link_mint_failed' }));
      return res.status(500).json({ error: 'Unable to complete HIVE sign-in handoff.' });
    }

    const anonClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: otpData, error: otpErr } = await anonClient.auth.verifyOtp({
      token_hash: hashedToken,
      type: 'magiclink',
    });

    if (
      otpErr ||
      !otpData?.user ||
      otpData.user.id !== existingUserId ||
      !otpData.session?.access_token ||
      !otpData.session?.refresh_token
    ) {
      console.error('[hive:sso]', JSON.stringify({ status: 403, code: 'user_id_mismatch' }));
      return res.status(403).json({
        error: 'Account verification mismatch. Please sign in directly.',
        code: 'user_id_mismatch',
      });
    }

    return res.status(200).json({
      ok: true,
      access_token: otpData.session.access_token,
      refresh_token: otpData.session.refresh_token,
      email: payload.email,
      returnTo: payload.returnTo,
    });
  } catch {
    console.error('[hive:sso]', JSON.stringify({ status: 500, code: 'sso_exchange_exception' }));
    return res.status(500).json({ error: 'Unable to complete HIVE sign-in handoff.' });
  }
}

export default withMetrics('exchange', handler);
