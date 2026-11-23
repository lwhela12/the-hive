import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { verifySupabaseJwt } from './auth.ts';
import { createHiveTaskAuthorizer } from './hiveTaskAuthorization.mjs';

/** Per-request client deliberately uses the public key and the member's JWT. */
export function hiveTaskAuthorizer(url: string, anonKey: string) {
  if (!url || !anonKey) throw new Error('HIVE authorization is not configured');
  return createHiveTaskAuthorizer({
    verify: verifySupabaseJwt,
    userClientFor: (token: string) => createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    }),
  });
}
