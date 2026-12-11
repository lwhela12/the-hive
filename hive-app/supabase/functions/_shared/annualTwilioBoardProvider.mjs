const ACCOUNT_SID = /^AC[0-9a-f]{32}$/i;
const MESSAGING_SERVICE_SID = /^MG[0-9a-f]{32}$/i;
const MESSAGE_SID = /^SM[0-9a-f]{32}$/i;
const E164 = /^\+[1-9]\d{7,14}$/;
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function encodeBasicAuth(accountSid, authToken) {
  if (typeof btoa === 'function') {
    return btoa(`${accountSid}:${authToken}`);
  }
  return Buffer.from(`${accountSid}:${authToken}`, 'utf8').toString('base64');
}

function validateHttpsUrl(raw, label, requireRootPath = false) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw Error(`${label} not configured`);
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw Error(`${label} not configured`);
  }
  if (requireRootPath && (parsed.pathname !== '/' || parsed.search || parsed.hash)) {
    throw Error(`${label} not configured`);
  }
  return parsed;
}

/**
 * Provider-neutral Twilio REST SMS adapter for HIVE 2027 (and reusable across Nat Galaxy).
 * Read-only construction; no network call occurs until a caller invokes send().
 */
export function createTwilioBoardProvider({
  accountSid,
  authToken,
  messagingServiceSid = '',
  from = '',
  origin,
  statusCallbackUrl = '',
  brandPrefix = 'HIVE',
  fetcher = fetch,
}) {
  if (
    typeof accountSid !== 'string'
    || !ACCOUNT_SID.test(accountSid.trim())
    || typeof authToken !== 'string'
    || !authToken.trim()
    || typeof fetcher !== 'function'
  ) {
    throw Error('SMS provider not configured');
  }
  const cleanSid = accountSid.trim();
  const cleanToken = authToken.trim();
  const cleanMsSid = typeof messagingServiceSid === 'string' ? messagingServiceSid.trim() : '';
  const cleanFrom = typeof from === 'string' ? from.trim() : '';

  if (cleanMsSid && !MESSAGING_SERVICE_SID.test(cleanMsSid)) {
    throw Error('Invalid Twilio MessagingServiceSid');
  }
  if (!cleanMsSid && !E164.test(cleanFrom)) {
    throw Error('SMS sender not configured (provide messagingServiceSid or E.164 from number)');
  }

  const allowedOrigin = validateHttpsUrl(origin, 'HIVE origin', true);
  const parsedCallback = statusCallbackUrl
    ? validateHttpsUrl(statusCallbackUrl, 'SMS status callback URL', false)
    : null;
  const cleanPrefix = typeof brandPrefix === 'string' && brandPrefix.trim()
    ? brandPrefix.trim().replace(/[\r\n]/g, '')
    : 'HIVE';

  return {
    async send({ channel, address, url, idempotencyKey }) {
      if (
        channel !== 'sms'
        || typeof address !== 'string'
        || !E164.test(address.trim())
        || typeof idempotencyKey !== 'string'
        || !UUID.test(idempotencyKey)
      ) {
        throw Error('Invalid SMS request');
      }

      let destination;
      try {
        destination = new URL(url);
      } catch {
        throw Error('Invalid HIVE link');
      }
      if (
        destination.protocol !== 'https:'
        || destination.origin !== allowedOrigin.origin
        || destination.username
        || destination.password
      ) {
        throw Error('Invalid HIVE link');
      }

      const form = new URLSearchParams();
      form.set('To', address.trim());
      if (cleanMsSid) {
        form.set('MessagingServiceSid', cleanMsSid);
      } else {
        form.set('From', cleanFrom);
      }
      form.set(
        'Body',
        `${cleanPrefix}: New activity in your HIVE.\n${destination.href}\nReply STOP to opt out.`,
      );

      if (parsedCallback) {
        const callbackWithNotice = new URL(parsedCallback.href);
        callbackWithNotice.searchParams.set('noticeId', idempotencyKey);
        form.set('StatusCallback', callbackWithNotice.href);
      }

      const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${cleanSid}/Messages.json`;
      const response = await fetcher(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${encodeBasicAuth(cleanSid, cleanToken)}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        throw Error('SMS acceptance unconfirmed');
      }

      const data = await response.json();
      if (typeof data?.sid !== 'string' || !MESSAGE_SID.test(data.sid.trim())) {
        throw Error('SMS acceptance unconfirmed');
      }
      return data.sid.trim();
    },
  };
}
