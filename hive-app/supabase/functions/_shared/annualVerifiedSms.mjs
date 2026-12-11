// Runs only in trusted server code; never pass a service-role client to a browser.
// Proves both phone verification AND active explicit SMS opt-in consent.
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const E164 = /^\+[1-9]\d{7,14}$/;

export function createVerifiedSmsResolver(admin) {
  if (typeof admin?.rpc !== 'function') {
    throw Error('SMS contact lookup unavailable');
  }
  return async (recipient, channel) => {
    if (channel !== 'sms' || typeof recipient !== 'string' || !UUID.test(recipient)) {
      return null;
    }
    const result = await admin.rpc('hive_resolve_verified_sms_contact', { p_user: recipient });
    if (result.error) {
      throw Error('SMS contact lookup unavailable');
    }
    const rows = Array.isArray(result.data) ? result.data : [];
    const row = rows[0];
    if (!row || typeof row.phone_e164 !== 'string') {
      return null;
    }
    const phone = row.phone_e164.trim();
    if (!E164.test(phone)) {
      return null;
    }
    return {
      address: phone,
      verified: row.verified === true,
      smsConsent: row.sms_consent === true,
    };
  };
}
