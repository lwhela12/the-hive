// Allow groups on shared Wi-Fi. Never key on the address being signed up.
module.exports = function signupLimit() {
  const hits = new Map();
  return (req, now = Date.now()) => {
    const ip = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
    if (!ip) return false;
    const recent = (hits.get(ip) || []).filter(at => now - at < 600000);
    if (recent.length >= 30) return true;
    hits.set(ip, [...recent, now]);
    if (hits.size > 5000) hits.delete(hits.keys().next().value);
    return false;
  };
};
