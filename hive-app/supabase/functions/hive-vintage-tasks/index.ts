import { createHiveTaskGateway } from '../_shared/hiveTaskGateway.mjs';
import { createHiveTaskHttp } from '../_shared/hiveTaskHttp.mjs';
import { verifySupabaseJwt, isAuthError } from '../_shared/auth.ts';

/**
 * Stable 2027 member-scoped task route contract (`/functions/v1/hive-vintage-tasks`).
 *
 * Security invariants:
 * - Never forwards owner-only Galaxy credentials.
 * - Never falls back to a second local task table in production.
 * - Fails closed (`503 unavailable`) while `HIVE_DNA_LIVE_ENABLED !== 'true'`.
 * - Authorizes every request against verified caller JWT + selected HIVE 2027 membership.
 */
export function createHiveVintageTasksHandler({
  authorize,
  provider,
}: {
  authorize: (args: { token: string; communityId: string; vintage: number }) => Promise<{ subject: string; project: string } | null>;
  provider: {
    list: (args: { project: string; communityId: string; vintage: number }) => Promise<unknown[]>;
    read: (id: string, args: { project: string; communityId: string; vintage: number }) => Promise<unknown>;
    change: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  };
}) {
  const gateway = createHiveTaskGateway({ authorize, provider });
  return createHiveTaskHttp(gateway);
}

const unavailableProvider = {
  async list() {
    throw new Error('Live DNA task service is not connected yet');
  },
  async read() {
    throw new Error('Live DNA task service is not connected yet');
  },
  async change() {
    return { status: 503 };
  },
};

async function failClosedAuthorize({ token }: { token: string; communityId: string; vintage: number }) {
  const auth = await verifySupabaseJwt(`Bearer ${token}`);
  if (isAuthError(auth)) return null;
  // Live DNA project resolution stays off until HIVE_DNA_LIVE_ENABLED === 'true'
  // and signed-in member DNA service integration is separately authorized.
  return null;
}

if (typeof (globalThis as { Deno?: { serve?: unknown } }).Deno?.serve === 'function') {
  const deno = (globalThis as unknown as {
    Deno: { serve: (handler: (req: Request) => Promise<Response>) => void };
  }).Deno;
  const handler = createHiveVintageTasksHandler({
    authorize: failClosedAuthorize,
    provider: unavailableProvider,
  });
  deno.serve(handler);
}
