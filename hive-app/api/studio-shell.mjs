import { withMetrics } from './_metrics.mjs';
import { createClient } from '@supabase/supabase-js';

const SYAS = 'https://savedyouaseatstudios.com';

const ALL_PLANETS = {
  sun: { slug: 'sun', label: 'Studio Overview', href: `${SYAS}/sun`, icon: `${SYAS}/orbs/me_natalie.webp`, accent: '#FEB958' },
  syas: { slug: 'syas', label: 'Studio HQ', href: `${SYAS}/syas`, icon: `${SYAS}/orbs/syas.webp`, accent: '#FE785F' },
  wpc: { slug: 'wpc', label: 'WPC', href: `${SYAS}/wpc`, icon: `${SYAS}/orbs/wpc.webp`, accent: '#4C7FB8' },
  hive: { slug: 'hive', label: 'HIVE', href: SYAS + '/hive', icon: `${SYAS}/orbs/hive.webp`, accent: '#C99E49' },
  jjs: { slug: 'jjs', label: 'Sprouts', href: `${SYAS}/jjs`, icon: `${SYAS}/orbs/sprouts.webp`, accent: '#6FAF7A' },
  tne: { slug: 'tne', label: 'The Nat Effect', href: `${SYAS}/tne`, icon: `${SYAS}/orbs/tne.webp`, accent: '#D178B8' },
  itp: { slug: 'itp', label: 'InfiniText', href: `${SYAS}/itp`, icon: `${SYAS}/orbs/itp.webp`, accent: '#75A8C8' },
  ldl: { slug: 'ldl', label: 'Last Day Libations', href: `${SYAS}/ldl`, icon: `${SYAS}/orbs/ldl.webp`, accent: '#E09F3E' },
  pvine: { slug: 'pvine', label: 'Passion Vine', href: `${SYAS}/pvine`, icon: `${SYAS}/orbs/pvine.webp`, accent: '#9B7BD5' },
  lovers: { slug: 'lovers', label: 'Lovers Wedding', href: `${SYAS}/lovers`, icon: `${SYAS}/orbs/lovers.webp`, accent: '#E88DA4' },
  burn: { slug: 'burn', label: 'Burning Man 2027', href: `${SYAS}/burn`, icon: `${SYAS}/orbs/burn.webp`, accent: '#D95D39' },
  natwrites: { slug: 'natwrites', label: 'Nat Writes', href: `${SYAS}/natwrites`, icon: `${SYAS}/orbs/natwrites.webp`, accent: '#4FA77A' },
};

// Strictly server-only membership map (never bundled in HIVE client JS).
// Single-planet HIVE members receive [] so private Studio planets never leak.
const MEMBER_PLANETS = {
  'natwalstead@gmail.com': ['sun', 'syas', 'wpc', 'hive', 'jjs', 'tne', 'itp', 'ldl', 'pvine', 'lovers', 'burn', 'natwrites'],
  'lucas@whelanpartners.com': ['sun', 'syas', 'wpc', 'hive', 'jjs', 'ldl', 'pvine', 'lovers', 'burn'],
  'briettae@gmail.com': ['sun', 'wpc', 'hive'],
  'brietta.easterlin@whelanpartners.com': ['sun', 'wpc', 'hive'],
  'delapazemmeline@gmail.com': ['sun', 'syas', 'hive', 'tne', 'itp'],
  'nicmunson@gmail.com': ['sun', 'hive', 'burn'],
  'sccasper@hotmail.com': ['sun', 'hive', 'pvine', 'ldl'],
  'isabelle.brosnahan1@gmail.com': ['sun', 'hive', 'ldl'],
  'kirkcreated@gmail.com': ['sun', 'hive', 'ldl'],
};

const PLANNING_ADMINS = new Set([
  'natwalstead@gmail.com',
  'lucas@whelanpartners.com',
]);

export function resolveHiveStudioShell(email) {
  const clean = String(email || '').trim().toLowerCase();
  const slugs = MEMBER_PLANETS[clean] || [];
  const planets = slugs
    .map((s) => ALL_PLANETS[s])
    .filter(Boolean)
    .map((p) => ({ ...p, active: p.slug === 'hive' }));

  return {
    planets,
    studioHomeHref: planets.length ? `${SYAS}/sun` : null,
    planningBoardHref: PLANNING_ADMINS.has(clean) ? `${SYAS}/hive?board=1` : null,
  };
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const authHeader = String(req.headers.authorization || '');
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match) {
      return res.status(401).json({ error: 'Authorization required.' });
    }

    const supabaseUrl = String(process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim();
    const anonKey = String(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();
    if (!supabaseUrl || !anonKey) {
      return res.status(503).json({ error: 'Not configured.' });
    }

    const client = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getUser(match[1]);
    if (error || !data?.user?.email) {
      return res.status(401).json({ error: 'Invalid session.' });
    }

    return res.status(200).json(resolveHiveStudioShell(data.user.email));
  } catch {
    return res.status(500).json({ error: 'Unable to load Studio planets.' });
  }
}

export default withMetrics('navigation', handler);
