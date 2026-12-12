export type StudioPrinciple = { title: string; lines: string[] };

// The same URL serves the public invitation, Things We Know and the gold seal.
// Never forward a member session or an invitation token to the reader.
export async function fetchStudioEthos(): Promise<StudioPrinciple[]> {
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch('https://savedyouaseatstudios.com/api/ethos', {
      credentials: 'omit', cache: 'no-store', signal: controller.signal,
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok) throw new Error('unavailable');
    const entries: unknown = (await response.json())?.entries;
    if (!Array.isArray(entries) || !entries.length || entries.length > 64) throw new Error('empty');
    return entries.map(item => {
      if (typeof item?.title !== 'string' || !item.title.trim() || !Array.isArray(item.lines) ||
        !item.lines.length || !item.lines.every((line: unknown) => typeof line === 'string' && line.trim())) {
        throw new Error('incomplete');
      }
      return { title: item.title, lines: item.lines };
    });
  } finally {
    clearTimeout(deadline);
  }
}
