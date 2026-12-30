/* Public 2027 names, shared by the site and its landing pages.
 * Nat, 2026-11-05: Legacy replaces OG; keep the existing default interest
 * identity and owner Waiting destination. This does not rename app records.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HivePublic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const legacyClosedMessage = 'Legacy HIVE is closed for the 2027 vintage.';

  function canonicalSlug(value) {
    const slug = String(value || '').trim().toLowerCase();
    return ['og','legacy','legacy-hive','og-hive'].includes(slug) ? 'default' : slug;
  }

  // An unscoped newsletter response used to reach both Waiting lists.
  // Require a deliberate Tech choice. Never infer consent from an old link.
  function interestClosed(slug) {
    return canonicalSlug(slug) !== 'tech';
  }

  function initialHives() {
    return {
      tech: { slug: 'tech', name: 'Tech HIVE', colour: '#223042' }
    };
  }

  function labelFor(slug, fallback) {
    var names = initialHives();
    var known = Object.prototype.hasOwnProperty.call(names, slug) ? names[slug] : null;
    return known ? known.name : String(fallback || 'HIVE');
  }

  function confirmationFor(slug) {
    if (interestClosed(slug)) return legacyClosedMessage;
    const branch = labelFor(canonicalSlug(slug));
    return 'You’re on the ' + branch + ' interest list. If Nat and Lucas invite you, they’ll email you at the address you shared.';
  }

  function buttonFor(token, hives) {
    var slug = canonicalSlug(token);
    if (interestClosed(slug)) return null;
    var known = initialHives();
    var hive = hives && Object.prototype.hasOwnProperty.call(hives, slug) ? hives[slug] : null;
    if (!hive && Object.prototype.hasOwnProperty.call(known, slug)) hive = known[slug];
    if (!hive) return null;
    return {
      hive: slug,
      colour: hive.colour || '#bd9348',
      label: "I'm interested in " + labelFor(slug, hive.name)
    };
  }

  function newOperationId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    return Array.from(bytes, (value, index) =>
      ([4, 6, 8, 10].includes(index) ? '-' : '') + value.toString(16).padStart(2, '0')
    ).join('');
  }

  // Bound both the connection and reading the response. Callers retain their
  // request ID while a retry has exactly the same destination and data.
  async function requestJSON(path, data) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), data ? 25000 : 8000);
    try {
      const response = await fetch(path, {
        signal: controller.signal,
        method: data ? 'POST' : 'GET',
        headers: data ? { 'Content-Type': 'application/json' } : { Accept: 'application/json' },
        body: data ? JSON.stringify(data) : undefined
      });
      const body = await response.json();
      return { ok: response.ok, status: response.status, body };
    } finally {
      clearTimeout(timer);
    }
  }

  return { labelFor, initialHives, buttonFor, confirmationFor, canonicalSlug,
    legacyClosedMessage, interestClosed, newOperationId, requestJSON };
});
