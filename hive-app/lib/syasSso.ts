import { Platform } from 'react-native';
import { sanitizeReturnTo } from './authReturnTo';

export type SyasWorld = 'wpc' | 'jjs' | 'hive';

export interface SyasSsoPayload {
  email: string;
  name?: string;
  role?: string;
  world: SyasWorld;
  iat: number;
  exp: number;
  jti: string;
  returnTo?: string;
}

export type SyasSsoParseFailure =
  | 'missing_token'
  | 'malformed_token'
  | 'invalid_payload'
  | 'wrong_world'
  | 'ttl_exceeded'
  | 'not_yet_valid'
  | 'expired';

export type SyasSsoParseResult =
  | { ok: true; token: string; payload: SyasSsoPayload; safeReturnTo: string | null }
  | { ok: false; reason: SyasSsoParseFailure };

export interface SyasHandoffParams {
  token: string | null;
  returnTo: string | null;
  fromStudio: boolean;
}

export const SYAS_SSO_MAX_TTL_SECONDS = 120;
export const DEFAULT_SYAS_ORIGIN = 'https://savedyouaseatstudios.com';
const DEFAULT_CLOCK_SKEW_SECONDS = 10;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{1,63}$/;
const VALID_WORLDS: ReadonlySet<string> = new Set<SyasWorld>(['wpc', 'jjs', 'hive']);
const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Resolve the opt-in Saved You a Seat Studios origin.
 *
 * Returns `null` when `EXPO_PUBLIC_SYAS_ORIGIN` is unset so standalone
 * `app.the-hive.app` and native iOS/Android builds show zero studio chrome
 * until the Dec 20 cutover env var is enabled.
 */
export function resolveSyasOrigin(
  configured: string | null | undefined = process.env.EXPO_PUBLIC_SYAS_ORIGIN,
): string | null {
  const raw = (configured ?? '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    const isLocal =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol !== 'https:' && !isLocal) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function buildSyasWorldMapUrl(origin: string): string {
  return `${origin.replace(/\/+$/, '')}/`;
}

/**
 * Pure base64url -> UTF-8 decoder with zero Node-only dependencies so Expo
 * Metro compiles identically for iOS, Android, and web.
 */
function decodeBase64UrlToUtf8(segment: string): string | null {
  if (!segment || !BASE64URL_RE.test(segment)) return null;
  const standard = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (standard.length % 4)) % 4;
  const padded = standard + '='.repeat(padLen);

  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    const c1 = BASE64_ALPHABET.indexOf(padded[i]);
    const c2 = BASE64_ALPHABET.indexOf(padded[i + 1]);
    const c3 = padded[i + 2] === '=' ? -1 : BASE64_ALPHABET.indexOf(padded[i + 2]);
    const c4 = padded[i + 3] === '=' ? -1 : BASE64_ALPHABET.indexOf(padded[i + 3]);
    if (c1 < 0 || c2 < 0 || (padded[i + 2] !== '=' && c3 < 0) || (padded[i + 3] !== '=' && c4 < 0)) {
      return null;
    }
    bytes.push((c1 << 2) | (c2 >> 4));
    if (c3 >= 0) bytes.push(((c2 & 0x0f) << 4) | (c3 >> 2));
    if (c4 >= 0) bytes.push(((c3 & 0x03) << 6) | c4);
  }

  try {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
    }
    let out = '';
    for (let i = 0; i < bytes.length; i += 1) {
      out += String.fromCharCode(bytes[i]);
    }
    return decodeURIComponent(escape(out));
  } catch {
    return null;
  }
}

/**
 * Validate the client-side structure, world target, and 120s max TTL of an
 * incoming SYAS SSO handoff token before sending it to the server-side HMAC
 * verifier (which holds `SYAS_SSO_SECRET` and enforces HIVE membership).
 *
 * Security note: this helper NEVER trusts the token on its own — cryptographic
 * HMAC-SHA256 verification and Supabase roster admission always run server-side.
 */
export function parseSyasSsoTokenFormat(
  token: string | null | undefined,
  options?: {
    expectedWorld?: SyasWorld;
    nowSec?: number;
    clockSkewSec?: number;
  },
): SyasSsoParseResult {
  if (!token || typeof token !== 'string') {
    return { ok: false, reason: 'missing_token' };
  }

  const trimmed = token.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 2) {
    return { ok: false, reason: 'malformed_token' };
  }

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64 || !BASE64URL_RE.test(payloadB64) || !BASE64URL_RE.test(sigB64)) {
    return { ok: false, reason: 'malformed_token' };
  }

  const decoded = decodeBase64UrlToUtf8(payloadB64);
  if (!decoded) {
    return { ok: false, reason: 'invalid_payload' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded);
  } catch {
    return { ok: false, reason: 'invalid_payload' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'invalid_payload' };
  }

  const record = parsed as Record<string, unknown>;
  if (typeof record.email !== 'string') return { ok: false, reason: 'invalid_payload' };
  const email = record.email.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return { ok: false, reason: 'invalid_payload' };
  }

  const expectedWorld = options?.expectedWorld ?? 'hive';
  if (typeof record.world !== 'string' || !VALID_WORLDS.has(record.world)) {
    return { ok: false, reason: 'invalid_payload' };
  }
  if (record.world !== expectedWorld) {
    return { ok: false, reason: 'wrong_world' };
  }

  if (typeof record.jti !== 'string' || record.jti.trim().length === 0 || record.jti.length > 128) {
    return { ok: false, reason: 'invalid_payload' };
  }

  const iat = record.iat;
  const exp = record.exp;
  if (
    typeof iat !== 'number' ||
    typeof exp !== 'number' ||
    !Number.isFinite(iat) ||
    !Number.isFinite(exp) ||
    !Number.isInteger(iat) ||
    !Number.isInteger(exp) ||
    exp <= iat
  ) {
    return { ok: false, reason: 'invalid_payload' };
  }

  if (exp - iat > SYAS_SSO_MAX_TTL_SECONDS) {
    return { ok: false, reason: 'ttl_exceeded' };
  }

  const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
  const clockSkewSec = options?.clockSkewSec ?? DEFAULT_CLOCK_SKEW_SECONDS;
  if (iat > nowSec + clockSkewSec) {
    return { ok: false, reason: 'not_yet_valid' };
  }
  if (nowSec >= exp) {
    return { ok: false, reason: 'expired' };
  }

  if (record.name !== undefined && typeof record.name !== 'string') {
    return { ok: false, reason: 'invalid_payload' };
  }
  if (record.role !== undefined && typeof record.role !== 'string') {
    return { ok: false, reason: 'invalid_payload' };
  }
  if (record.returnTo !== undefined && typeof record.returnTo !== 'string') {
    return { ok: false, reason: 'invalid_payload' };
  }

  const payload: SyasSsoPayload = {
    email,
    ...(record.name !== undefined ? { name: record.name } : {}),
    ...(record.role !== undefined ? { role: record.role } : {}),
    world: record.world as SyasWorld,
    iat,
    exp,
    jti: record.jti.trim(),
    ...(record.returnTo !== undefined ? { returnTo: record.returnTo } : {}),
  };

  return {
    ok: true,
    token: trimmed,
    payload,
    safeReturnTo: sanitizeReturnTo(payload.returnTo),
  };
}

/**
 * Extract SYAS handoff query parameters from a URL search string, URLSearchParams,
 * or Expo Router search-params record. Safe to call on native (returns empty).
 */
export function parseSyasHandoffParams(
  source?: string | URLSearchParams | Record<string, string | string[] | undefined>,
): SyasHandoffParams {
  let token: string | null = null;
  let returnTo: string | null = null;
  let fromStudio = false;

  if (source === undefined) {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return { token: null, returnTo: null, fromStudio: false };
    }
    return parseSyasHandoffParams(window.location.search);
  }

  if (typeof source === 'string' || source instanceof URLSearchParams) {
    const params = typeof source === 'string' ? new URLSearchParams(source) : source;
    token = params.get('syas_token') ?? params.get('token');
    returnTo = sanitizeReturnTo(params.get('returnTo'));
    fromStudio = params.get('source') === 'syas' || Boolean(params.get('syas_token'));
  } else {
    const first = (value: string | string[] | undefined) =>
      Array.isArray(value) ? value[0] : value;
    token = first(source.syas_token) ?? first(source.token) ?? null;
    returnTo = sanitizeReturnTo(first(source.returnTo));
    fromStudio = first(source.source) === 'syas' || Boolean(first(source.syas_token));
  }

  return {
    token: token && token.trim() ? token.trim() : null,
    returnTo,
    fromStudio,
  };
}

/**
 * Remove one-time SYAS handoff query params from the browser URL bar on web so
 * tokens never linger in history or shared links. No-op on iOS and Android.
 */
export function stripSyasParamsFromWebUrl(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    let changed = false;
    for (const key of ['token', 'syas_token', 'source']) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (changed) {
      const next = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(null, '', next);
    }
  } catch {
    // Ignore history restrictions in sandboxed web views.
  }
}
