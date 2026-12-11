import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { verifySupabaseJwt, isAuthError } from '../_shared/auth.ts';
import { createMercuryHoneyPotProvider } from '../_shared/honeyPotMercuryProvider.mjs';

// Read-only 2027 Honey Pot provider feed endpoint.
// Fails closed (503) until HIVE_HONEY_POT_LIVE_ENABLED=true and the per-HIVE
// Mercury read-only token + account ID are configured in the hosted 2027 project.
serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }
  const auth = await verifySupabaseJwt(req.headers.get('Authorization'));
  if (isAuthError(auth)) {
    return new Response(JSON.stringify({ error: auth.message }), {
      status: auth.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const env = (name: string) => Deno.env.get(name) ?? '';
  if (env('HIVE_HONEY_POT_LIVE_ENABLED') !== 'true') {
    return new Response(
      JSON.stringify({
        error: 'Honey Pot live provider feed is not connected yet.',
        providerStatus: 'unconnected',
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } },
    );
  }

  let body: { area?: string } = {};
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400 });
  }

  const area = body.area === 'tech' ? 'tech' : body.area === 'legacy' ? 'legacy' : null;
  if (!area) {
    return new Response(JSON.stringify({ error: 'Valid HIVE area required (legacy or tech)' }), { status: 400 });
  }

  const prefix = area === 'tech' ? 'MERCURY_TECH_HIVE' : 'MERCURY_LEGACY_HIVE';
  const apiToken = env(`${prefix}_READONLY_TOKEN`);
  const accountId = env(`${prefix}_ACCOUNT_ID`);
  if (!apiToken || !accountId) {
    return new Response(
      JSON.stringify({ error: `Read-only Mercury feed not configured for ${area} HIVE yet.` }),
      { status: 503, headers: { 'Content-Type': 'application/json' } },
    );
  }

  try {
    const provider = createMercuryHoneyPotProvider({ apiToken, accountId });
    const feed = await provider.fetchLedger();
    return new Response(JSON.stringify(feed), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Provider feed unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
