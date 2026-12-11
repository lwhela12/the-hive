const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const MESSAGE_SID = /^SM[0-9a-f]{32}$/i;
const E164 = /^\+[1-9]\d{7,14}$/;
const STOP_WORDS = new Set(['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT']);
const START_WORDS = new Set(['START', 'YES', 'UNSTOP']);
const HELP_WORDS = new Set(['HELP', 'INFO']);

function bytesToBase64(bytes) {
  if (typeof btoa === 'function') {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

function timingSafeEqualString(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Computes Twilio's X-Twilio-Signature (HMAC-SHA1 base64 over full webhook URL + sorted form params).
 */
export async function computeTwilioSignature(authToken, webhookUrl, params) {
  const entries = [];
  if (params instanceof URLSearchParams) {
    for (const [k, v] of params.entries()) entries.push([k, v]);
  } else if (params && typeof params === 'object') {
    for (const [k, v] of Object.entries(params)) entries.push([k, String(v ?? '')]);
  }
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  let payload = webhookUrl;
  for (const [k, v] of entries) {
    payload += `${k}${v}`;
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(authToken),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return bytesToBase64(new Uint8Array(sig));
}

export async function verifyTwilioSignature({ authToken, webhookUrl, params, signature }) {
  if (!authToken || !webhookUrl || !signature) return false;
  const expected = await computeTwilioSignature(authToken, webhookUrl, params);
  return timingSafeEqualString(expected, signature.trim());
}

function twimlMessage(text) {
  const escaped = text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escaped}</Message></Response>`, {
    status: 200,
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  });
}

function emptyTwiml() {
  return new Response('<?xml version="1.0" encoding="UTF-8"?><Response/>', {
    status: 200,
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  });
}

/**
 * Handles signed Twilio webhooks:
 * 1) Delivery StatusCallback (`MessageStatus` = sent|delivered + `MessageSid` + `?noticeId=<uuid>`)
 * 2) Inbound member SMS replies (`STOP` / `START` / `HELP` keywords)
 */
export async function handleAnnualBoardSmsEvent(
  req,
  { authToken, webhookBaseUrl, recordSent, recordKeyword },
) {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }
  const signature = req.headers.get('x-twilio-signature');
  if (!signature) {
    return new Response('Invalid signature', { status: 400 });
  }

  let raw = '';
  try {
    const reader = req.body?.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let size = 0;
    if (reader) {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 65536) {
          await reader.cancel().catch(() => {});
          return new Response('Too large', { status: 413 });
        }
        raw += decoder.decode(part.value, { stream: true });
      }
    }
    raw += decoder.decode();
  } catch {
    return new Response('Invalid body', { status: 400 });
  }

  const reqUrl = new URL(req.url);
  const signedUrl = new URL(webhookBaseUrl);
  signedUrl.search = reqUrl.search;

  const form = new URLSearchParams(raw);
  const valid = await verifyTwilioSignature({
    authToken,
    webhookUrl: signedUrl.href,
    params: form,
    signature,
  });
  if (!valid) {
    return new Response('Invalid signature', { status: 403 });
  }

  const messageStatus = (form.get('MessageStatus') || '').trim().toLowerCase();
  const messageSid = (form.get('MessageSid') || form.get('SmsSid') || '').trim();
  const body = (form.get('Body') || '').trim();
  const from = (form.get('From') || '').trim();

  // Case 1: Status callback for an outbound HIVE notice
  if (messageStatus && (!body || form.get('SmsStatus') !== 'received')) {
    if (messageStatus !== 'sent' && messageStatus !== 'delivered') {
      return new Response('Ignored', { status: 200 });
    }
    const noticeId = (reqUrl.searchParams.get('noticeId') || '').trim();
    if (!noticeId) {
      return new Response('Ignored', { status: 200 });
    }
    if (!UUID.test(noticeId) || !MESSAGE_SID.test(messageSid)) {
      return new Response('Invalid event', { status: 400 });
    }
    try {
      const outcome = await recordSent(noticeId, messageSid);
      if (outcome === 'accepted') {
        return new Response('Recorded', { status: 200 });
      }
      return new Response('Needs review', { status: 503 });
    } catch {
      return new Response('Unavailable', { status: 503 });
    }
  }

  // Case 2: Inbound SMS keyword (STOP / START / HELP)
  if (from && E164.test(from)) {
    const firstWord = body.split(/\s+/)[0]?.toUpperCase() || '';
    if (STOP_WORDS.has(firstWord)) {
      try {
        await recordKeyword(from, firstWord);
      } catch {
        return new Response('Unavailable', { status: 503 });
      }
      return twimlMessage('HIVE: You are opted out of text reminders. Reply START anytime to opt back in.');
    }
    if (START_WORDS.has(firstWord)) {
      try {
        await recordKeyword(from, firstWord);
      } catch {
        return new Response('Unavailable', { status: 503 });
      }
      return twimlMessage('HIVE: Text reminders are re-enabled for your verified number. Manage topics in Settings.');
    }
    if (HELP_WORDS.has(firstWord)) {
      return twimlMessage('HIVE: Manage email and text reminder topics anytime in Settings. Reply STOP to opt out.');
    }
  }

  return emptyTwiml();
}
