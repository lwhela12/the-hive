// This project owns the existing Google Drive connection. Expose only the
// accepted text of the Studio Ethos, never a general-purpose Drive reader.
const docId = '10WSC87d4Zljrqxhi5Pmx6jV4B4cM1PjOBXWW09Da4Lk';
const fields = 'body(content(paragraph(paragraphStyle(namedStyleType),elements(textRun(content)))))';
type Entry = { title: string; lines: string[] };
type Paragraph = {
  paragraphStyle?: { namedStyleType?: string };
  elements?: { textRun?: { content?: string } }[];
};

function entriesFrom(document: { body?: { content?: { paragraph?: Paragraph }[] } }) {
  const entries: Entry[] = [];
  let current: Entry | undefined;
  for (const { paragraph } of document.body?.content ?? []) {
    if (!paragraph) continue;
    const style = paragraph.paragraphStyle?.namedStyleType;
    const text = paragraph.elements?.map(run => run.textRun?.content ?? '').join('').trim();
    if (!text) continue;
    if (style === 'HEADING_2') {
      current = { title: text, lines: [] };
      entries.push(current);
    } else if (style === 'NORMAL_TEXT') {
      current?.lines.push(text);
    } else {
      current = undefined;
    }
  }
  if (!entries.length || entries.length > 64 || entries.some(e =>
    e.title.length > 256 || !e.lines.length || e.lines.some(line => line.length > 4000))) {
    throw new Error('format');
  }
  return entries;
}

async function loadEntries(): Promise<Entry[]> {
  const client_id = Deno.env.get('GOOGLE_CLIENT_ID');
  const client_secret = Deno.env.get('GOOGLE_CLIENT_SECRET');
  const refresh_token = Deno.env.get('HIVE_GOOGLE_REFRESH_TOKEN');
  if (!client_id || !client_secret || !refresh_token) throw new Error('configuration');

  const signal = AbortSignal.timeout(6000);
  const grant = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', signal, redirect: 'error',
    body: new URLSearchParams({ client_id, client_secret, refresh_token, grant_type: 'refresh_token' }),
  });
  if (!grant.ok) throw new Error('authorization');
  const { access_token } = await grant.json();
  if (!access_token) throw new Error('authorization');

  // Only the first tab. No comments, other tabs, links, suggestions, metadata,
  // images, or edit history can be selected by a caller.
  const url = new URL('https://docs.googleapis.com/v1/documents/' + docId);
  url.searchParams.set('suggestionsViewMode', 'PREVIEW_WITHOUT_SUGGESTIONS');
  url.searchParams.set('fields', fields);
  const res = await fetch(url, {
    headers: { Authorization: 'Bearer ' + access_token }, signal, redirect: 'error',
  });
  if (!res.ok) throw new Error('document_' + res.status);
  return entriesFrom(await res.json());
}

// Collapse simultaneous requests without storing a second editable version.
let recent: { expires: number; entries: Entry[] } | undefined;
let pending: Promise<Entry[]> | undefined;
async function read() {
  if (recent && recent.expires > Date.now()) return recent.entries;
  pending ??= loadEntries().then(entries => {
    recent = { expires: Date.now() + 15000, entries };
    return entries;
  }).finally(() => { pending = undefined; });
  return pending;
}

Deno.serve(async request => {
  const headers = { 'Cache-Control': 'no-store' };
  if (request.method !== 'GET' || new URL(request.url).search) {
    return Response.json({ ok: false }, { status: request.method === 'GET' ? 400 : 405, headers: { ...headers, Allow: 'GET' } });
  }
  try {
    return Response.json({ entries: await read() }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const code = /^(format|configuration|authorization|document_\d{3})$/.test(message) ? message : 'unavailable';
    console.error(JSON.stringify({ route: 'studio-ethos', code }));
    return Response.json({ ok: false }, { status: 503, headers });
  }
});
