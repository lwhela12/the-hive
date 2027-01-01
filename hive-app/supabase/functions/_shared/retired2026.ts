// Only the two retired room ids on this Supabase project. Studio 2027 has a different issuer.
const retiredRooms = new Set([
  'e38d99a8-3aa8-4ace-8381-e56bb9991cf9', // OG HIVE 2026
  '28eb2bad-567c-4dda-b5a0-fd0b08961234', // Tech HIVE 2026
]);

export const retiredRoom = (value: unknown) => {
  if (typeof value !== 'string') return false;
  const key = value.trim().toLowerCase().replace(/[{}-]/g, '');
  return [...retiredRooms].some(id => id.replace(/-/g, '') === key);
};

// Run after ordinary JWT validation. Check just the caller's two old room memberships.
// The shared function remains available to other accounts. No service key or member data.
export async function retiredSession(req: Request) {
  const authorization = req.headers.get('Authorization');
  const base = Deno.env.get('SUPABASE_URL');
  const apikey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!base || !apikey || !authorization) return true;
  try {
    const response = await fetch(base + '/rest/v1/rpc/retired_hive_2026_session', {
      method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(4000),
      headers: { authorization, apikey, 'Content-Type': 'application/json' }, body: '{}',
    });
    return !response.ok || await response.json() !== false;
  } catch {
    return true;
  }
}
