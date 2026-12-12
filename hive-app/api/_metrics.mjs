import { metric } from '@vercel/functions';

// Only fixed handler names and response classes leave this boundary.
export function withMetrics(route, handle) {
  return async (req, res) => {
    const started = Date.now();
    let failed = false;
    try {
      return await handle(req, res);
    } catch (err) {
      failed = true;
      throw err;
    } finally {
      const status = failed ? 500 : Number(res.statusCode) || 200;
      const outcome = status >= 500 ? 'error' : status >= 400 ? 'declined' : 'ok';
      const ms = Date.now() - started;
      if (status >= 400) console.warn('[hive.api]', { route, status, durationMs: ms });
      try {
        metric('hive.api.request', 1, { route, outcome });
        metric('hive.api.duration_ms', ms, { route });
      } catch {
        console.warn('[hive.api]', { route, code: 'metrics_unavailable' });
      }
    }
  };
}
