/* Public 2027 names, shared by the site and its landing pages.
 * Nat, 2026-11-05: Legacy replaces OG; keep the existing default interest
 * identity and owner Waiting destination. This does not rename app records.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.HivePublic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function initialHives() {
    return {
      default: { slug: 'default', name: 'Legacy HIVE', colour: '#bd9348' },
      tech: { slug: 'tech', name: 'Tech HIVE', colour: '#011f46' }
    };
  }

  function labelFor(slug, fallback) {
    var names = initialHives();
    var known = Object.prototype.hasOwnProperty.call(names, slug) ? names[slug] : null;
    return known ? known.name : String(fallback || 'HIVE');
  }

  function confirmationFor(slug) {
    if (slug === 'default') return "Thank you for your interest in Legacy HIVE. We're considering members for our 2027 vintage and will be in touch in December.";
    if (slug === 'tech') return "Thank you for your interest in Tech HIVE. Nat will let you know if and when you're approved.";
    return "Thank you for your interest. Nat will be in touch.";
  }

  function buttonFor(token, hives) {
    var slug = token === 'og' || token === 'legacy' ? 'default' : token;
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

  return { labelFor: labelFor, initialHives: initialHives, buttonFor: buttonFor, confirmationFor: confirmationFor };
});
