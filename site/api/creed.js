import { metric } from '@vercel/functions';

// Already cached versions of the invitation expect Markdown. Derive it from
// the same public Studio reader as the new page. No board or saved copy.
export default async function handler(req, res) {
  const start = Date.now();
  let outcome = 'unavailable';
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  try {
    if (req.method !== 'GET') {
      outcome = 'method';
      res.setHeader('Allow', 'GET');
      return res.status(405).json({ creed: null });
    }
    const response = await fetch('https://savedyouaseatstudios.com/api/ethos', {
      redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('reader');
    const { entries } = await response.json();
    if (!Array.isArray(entries) || !entries.length) throw new Error('format');
    const content = entries.map(({ title, lines }) => {
      if (typeof title !== 'string' || !title.trim() || !Array.isArray(lines) ||
        !lines.length || lines.some(line => typeof line !== 'string' || !line.trim())) throw new Error('format');
      return ['**' + title + '**', ...lines].join('\n');
    }).join('\n\n');
    outcome = 'ok';
    return res.status(200).json({ creed: { content, updated: null } });
  } catch {
    console.error('[hive.ethos]', { status: 503, code: 'reader_unavailable', durationMs: Date.now() - start });
    return res.status(503).json({ creed: null });
  } finally {
    try {
      metric('hive.ethos.legacy', 1, { outcome });
    } catch {
      console.warn('[hive.ethos]', { code: 'metrics_unavailable' });
    }
  }
}
