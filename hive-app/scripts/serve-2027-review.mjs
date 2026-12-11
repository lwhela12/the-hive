import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHiveTaskGateway } from '../supabase/functions/_shared/hiveTaskGateway.mjs';
import { createHiveTaskHttp } from '../supabase/functions/_shared/hiveTaskHttp.mjs';
import { createHiveSyntheticTaskProvider } from '../supabase/functions/_shared/hiveSyntheticTaskProvider.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const exportDir = path.join(root, '.expo-export', 'web-2027');
const PORT = Number(process.env.HIVE_2027_REVIEW_PORT || 4127);

const LEGACY_ID = '11111111-1111-4111-8111-111111111111';
const TECH_ID = '22222222-2222-4222-8222-222222222222';

const COMMUNITIES = {
  [LEGACY_ID]: {
    id: LEGACY_ID,
    name: 'Legacy HIVE',
    slug: 'default',
    accent_color: '#BD9348',
    honey_pot_enabled: true,
    max_share_scope: 'all_hives',
  },
  [TECH_ID]: {
    id: TECH_ID,
    name: 'Tech HIVE',
    slug: 'tech',
    accent_color: '#223042',
    honey_pot_enabled: true,
    max_share_scope: 'all_hives',
  },
};

const PERSONAS = {
  'legacy-member': {
    id: '00000000-0000-4000-8000-000000000011',
    name: 'Maya Chen',
    email: 'maya@example.invalid',
    communities: [LEGACY_ID],
    adminIn: [],
  },
  'dual-member': {
    id: '00000000-0000-4000-8000-000000000012',
    name: 'Jordan Rivera',
    email: 'jordan@example.invalid',
    communities: [LEGACY_ID, TECH_ID],
    adminIn: [],
  },
  'tech-member': {
    id: '00000000-0000-4000-8000-000000000013',
    name: 'Devon Brooks',
    email: 'devon@example.invalid',
    communities: [TECH_ID],
    adminIn: [],
  },
  'tech-treasurer': {
    id: '00000000-0000-4000-8000-000000000016',
    name: 'Laura Callahan',
    email: 'laura@example.invalid',
    communities: [TECH_ID],
    adminIn: [],
  },
  'legacy-admin': {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Nat Walstead',
    email: 'admin@example.invalid',
    communities: [LEGACY_ID, TECH_ID],
    adminIn: [LEGACY_ID, TECH_ID],
  },
  'expired-2026': {
    id: '00000000-0000-4000-8000-000000000014',
    name: 'Alex (2026 only)',
    email: 'alex2026@example.invalid',
    communities: [],
    adminIn: [],
  },
  'returning-invite': {
    id: '00000000-0000-4000-8000-000000000015',
    name: 'Sam (Returning)',
    email: 'sam@example.invalid',
    communities: [],
    adminIn: [],
  },
};

const BY_ID = Object.fromEntries(Object.values(PERSONAS).map((p) => [p.id, p]));
const FORMER_MEMBER_ID = '00000000-0000-4000-8000-000000000099';
const INVITE_TOKEN = '99999999-9999-4999-8999-999999999999';
const CREED_TEXT = 'The HIVE Ethos\n- Show up with care and honesty.\n- Protect each member’s trust and privacy.\n- Give help generously and ask clearly.';
const CREED_HASH = '11112222333344445555666677778888';

function makeToken(userId) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: userId, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 2592000 })).toString('base64url');
  return `${header}.${payload}.syntheticsig`;
}

function makeSession(persona) {
  const token = makeToken(persona.id);
  return {
    access_token: token,
    refresh_token: `refresh-${persona.id}`,
    token_type: 'bearer',
    expires_in: 2592000,
    expires_at: Math.floor(Date.now() / 1000) + 2592000,
    user: {
      id: persona.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: persona.email,
      email_confirmed_at: '2026-11-01T00:00:00Z',
      user_metadata: { full_name: persona.name },
    },
  };
}

function userFromAuth(req) {
  const auth = req.headers.authorization || '';
  const m = /^Bearer\s+([^.]+)\.([^.]+)\.([^.]+)$/.exec(auth);
  if (!m) return null;
  try {
    const payload = JSON.parse(Buffer.from(m[2], 'base64url').toString('utf8'));
    return BY_ID[payload.sub] || null;
  } catch {
    return null;
  }
}

// Canonical synthetic task provider wired into REAL hiveTaskGateway + hiveTaskHttp
const syntheticTaskProvider = createHiveSyntheticTaskProvider({
  projectForCommunity: (communityId, vintage) => {
    if (vintage !== 2027) return null;
    if (communityId === LEGACY_ID) return 'legacy-2027';
    if (communityId === TECH_ID) return 'tech-2027';
    return null;
  },
  initialTasks: [
    {
      project: 'legacy-2027',
      title: 'Draft February Love Week kickoff note and share checklist',
      status: 'open',
      ownerId: PERSONAS['legacy-member'].id,
      dueDay: '2027-02-05',
    },
    {
      project: 'legacy-2027',
      title: 'Confirm March HIVE Help community partner',
      status: 'in_progress',
      ownerId: PERSONAS['dual-member'].id,
      dueDay: '2027-03-02',
    },
    {
      project: 'legacy-2027',
      title: 'Collect venue ideas for spring gathering',
      status: 'planned',
      ownerId: PERSONAS['legacy-member'].id,
      dueDay: null,
    },
    {
      project: 'tech-2027',
      title: 'Publish Tech HIVE January tool links to Things We Know',
      status: 'open',
      ownerId: PERSONAS['dual-member'].id,
      dueDay: '2027-01-22',
    },
    {
      project: 'tech-2027',
      title: 'Review authorized Google Meet transcript template',
      status: 'waiting',
      ownerId: PERSONAS['tech-member'].id,
      dueDay: '2027-01-29',
    },
  ],
});

const taskGateway = createHiveTaskGateway({
  authorize: async ({ token, communityId, vintage }) => {
    if (vintage !== 2027) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      const user = BY_ID[payload.sub];
      if (!user || !user.communities.includes(communityId)) return null;
      return {
        subject: user.id,
        project: communityId === LEGACY_ID ? 'legacy-2027' : communityId === TECH_ID ? 'tech-2027' : '',
      };
    } catch {
      return null;
    }
  },
  provider: syntheticTaskProvider,
});
const taskHttpHandler = createHiveTaskHttp(taskGateway);

// Synthetic Boards, Calendar, Meetings, References, Notifications state
const BOARDS = {
  help: { id: 'bbbbbbbb-0000-4000-8000-000000000001', vintage: 2027, board_key: 'help' },
  approved: { id: 'bbbbbbbb-0000-4000-8000-000000000002', vintage: 2027, board_key: 'approved' },
  discussion: { id: 'bbbbbbbb-0000-4000-8000-000000000003', vintage: 2027, board_key: 'discussion' },
};

const HIVE_HELP_PLAN_2027 = [
  { month: 1, monthName: 'January', focus: 'Meet the group and establish the year', status: 'planned' },
  { month: 2, monthName: 'February', focus: 'Love Week', status: 'planned' },
  { month: 3, monthName: 'March', focus: 'Support women', status: 'proposed' },
  { month: 4, monthName: 'April', focus: 'Native planting and pollinators', status: 'proposed' },
  { month: 5, monthName: 'May', focus: 'Care for caregivers', status: 'proposed' },
  { month: 6, monthName: 'June', focus: 'Support the LGBTQIA+ community', status: 'planned' },
  { month: 7, monthName: 'July', focus: 'Clean up after fireworks', status: 'planned' },
  { month: 8, monthName: 'August', focus: 'Collect school supplies', status: 'planned' },
  { month: 9, monthName: 'September', focus: 'Collect meal containers', status: 'planned' },
  { month: 10, monthName: 'October', focus: 'Collect nonperishable food', status: 'planned' },
  { month: 11, monthName: 'November', focus: 'Prepare and deliver Thanksgiving meals', status: 'planned' },
  { month: 12, monthName: 'December', focus: 'Beanies and essentials satchels', status: 'planned' },
];

const POSTS = [
  ...HIVE_HELP_PLAN_2027.map((item) => ({
    id: `cccccccc-0000-4000-8000-000000000${String(item.month).padStart(3, '0')}`,
    board_id: BOARDS.help.id,
    author_id: PERSONAS['legacy-admin'].id,
    title: `${item.monthName} · ${item.focus}`,
    content: `${item.monthName} HIVE Help focus: ${item.focus}. Share ideas, partners, sign-ups, and photos here.`,
    audience: 'both',
    help_month: item.month,
    archived_at: null,
    created_at: `2027-${String(item.month).padStart(2, '0')}-01T10:00:00Z`,
  })),
  {
    id: 'cccccccc-0000-4000-8000-000000000090',
    board_id: BOARDS.approved.id,
    author_id: FORMER_MEMBER_ID,
    title: 'Trusted local bookkeeper & small-business CPA',
    content: 'Carried forward from 2026 HIVE Approved under the approved exception. Responsive, transparent pricing.',
    audience: 'both',
    help_month: null,
    archived_at: null,
    created_at: '2026-08-14T18:00:00Z',
  },
  {
    id: 'cccccccc-0000-4000-8000-000000000020',
    board_id: BOARDS.discussion.id,
    author_id: PERSONAS['legacy-member'].id,
    title: 'January win: shipped our winter studio pop-up!',
    content: 'Big thank you to everyone who helped review the checklist.',
    audience: 'legacy',
    help_month: null,
    archived_at: null,
    created_at: '2027-01-08T19:00:00Z',
  },
  {
    id: 'cccccccc-0000-4000-8000-000000000021',
    board_id: BOARDS.discussion.id,
    author_id: PERSONAS['tech-member'].id,
    title: 'Favorite local-first bookmarking tools for 2027',
    content: 'Sharing two lightweight open-source options that worked great for our team.',
    audience: 'tech',
    help_month: null,
    archived_at: null,
    created_at: '2027-01-09T19:00:00Z',
  },
];

const REPLIES = [
  {
    id: 'dddddddd-0000-4000-8000-000000000001',
    post_id: POSTS[0].id,
    author_id: PERSONAS['legacy-member'].id,
    parent_reply_id: null,
    content: 'Count me in for January planning!',
    created_at: '2027-01-03T12:00:00Z',
  },
  {
    id: 'dddddddd-0000-4000-8000-000000000002',
    post_id: 'cccccccc-0000-4000-8000-000000000090',
    author_id: FORMER_MEMBER_ID,
    parent_reply_id: null,
    content: 'Still recommend calling before tax season.',
    created_at: '2026-09-01T14:00:00Z',
  },
];

const EVENTS = [
  {
    id: 'eeeeeeee-0000-4000-8000-000000000001',
    community_id: LEGACY_ID,
    title: 'Legacy HIVE January Meeting',
    event_date: '2027-01-14',
    end_date: null,
    event_time: '17:00:00',
    end_time: '19:00:00',
    event_type: 'meeting',
    location: 'Las Vegas Studio',
    description: 'January kickoff meeting and Queen Bee POP.',
    meet_link: null,
    status: 'scheduled',
  },
  {
    id: 'eeeeeeee-0000-4000-8000-000000000002',
    community_id: LEGACY_ID,
    title: 'January HIVE Help Kickoff',
    event_date: '2027-01-18',
    end_date: null,
    event_time: '10:00:00',
    end_time: '12:00:00',
    event_type: 'community',
    location: 'Community Center',
    description: 'Meet the group and establish the year.',
    meet_link: null,
    status: 'scheduled',
  },
  {
    id: 'eeeeeeee-0000-4000-8000-000000000003',
    community_id: TECH_ID,
    title: 'Tech HIVE January Check-In',
    event_date: '2027-01-20',
    end_date: null,
    event_time: '18:00:00',
    end_time: '19:30:00',
    event_type: 'meeting',
    location: 'Google Meet',
    description: 'Around the HIVE check-in with authorized Google Meet transcript.',
    meet_link: 'https://meet.google.com/fixture-tech-2027',
    status: 'scheduled',
  },
];

const REFERENCES = {
  [LEGACY_ID]: [
    { id: 'ref-1', community_id: LEGACY_ID, vintage: 2027, title: 'Legacy HIVE 2027 Shared Drive Folder', url: 'https://drive.google.com/drive/folders/fixtureLegacy2027', archived_at: null, created_at: '2027-01-01T00:00:00Z' },
    { id: 'ref-2', community_id: LEGACY_ID, vintage: 2027, title: 'Legacy HIVE Queen Bee POP Guide', url: 'https://fixture.invalid/guides/queen-bee-pop', archived_at: null, created_at: '2027-01-02T00:00:00Z' },
  ],
  [TECH_ID]: [
    { id: 'ref-3', community_id: TECH_ID, vintage: 2027, title: 'Tech HIVE 2027 Drive Resource Library', url: 'https://drive.google.com/drive/folders/fixtureTech2027', archived_at: null, created_at: '2027-01-01T00:00:00Z' },
  ],
};

const NOTIF_PREFS = new Map();
const SMS_ENROLLMENTS = new Map();
const TREASURERS = new Map([
  [LEGACY_ID, PERSONAS['dual-member'].id],
  [TECH_ID, PERSONAS['tech-treasurer'].id],
]);
function getPrefs(communityId, userId) {
  const key = `${communityId}:${userId}`;
  if (!NOTIF_PREFS.has(key)) {
    NOTIF_PREFS.set(key, [
      { activity: 'meeting', email_enabled: true, sms_enabled: false },
      { activity: 'task', email_enabled: true, sms_enabled: false },
      { activity: 'board', email_enabled: false, sms_enabled: false },
      { activity: 'event', email_enabled: true, sms_enabled: false },
    ]);
  }
  return NOTIF_PREFS.get(key);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

function filterEq(url, name) {
  const raw = url.searchParams.get(name);
  if (!raw || !raw.startsWith('eq.')) return null;
  return raw.slice(3);
}
function filterIn(url, name) {
  const raw = url.searchParams.get(name);
  if (!raw) return null;
  const m = /^in\.\(([^)]*)\)$/.exec(raw);
  return m ? m[1].split(',').filter(Boolean) : null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    });
    res.end();
    return;
  }

  // Synthetic persona login page for local browser review
  if (url.pathname === '/__fixture/login') {
    const personaKey = url.searchParams.get('persona') || 'legacy-member';
    const next = url.searchParams.get('next') || '/hive';
    const persona = PERSONAS[personaKey] || PERSONAS['legacy-member'];
    const session = makeSession(persona);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><html><body><script>
      localStorage.clear();
      localStorage.setItem('the-hive-auth', ${JSON.stringify(JSON.stringify(session))});
      window.location.replace(${JSON.stringify(next)});
    </script>Switching persona to ${persona.name}…</body></html>`);
    return;
  }

  // Synthetic Edge Function: /functions/v1/hive-vintage-tasks -> REAL gateway + synthetic provider
  if (url.pathname === '/functions/v1/hive-vintage-tasks') {
    const body = await readBody(req);
    const webReq = new Request(`http://127.0.0.1:${PORT}${url.pathname}`, {
      method: req.method,
      headers: req.headers,
      body: req.method === 'POST' ? body : undefined,
    });
    const webRes = await taskHttpHandler(webReq);
    const headers = {};
    webRes.headers.forEach((v, k) => { headers[k] = v; });
    res.writeHead(webRes.status, headers);
    res.end(await webRes.text());
    return;
  }

  // Synthetic Auth endpoints
  if (url.pathname === '/auth/v1/authorize') {
    res.writeHead(302, { Location: '/__fixture/login?persona=legacy-admin&next=/hive' });
    res.end();
    return;
  }
  if (url.pathname === '/auth/v1/token') {
    const raw = await readBody(req);
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch {}
    const rt = typeof body.refresh_token === 'string' ? body.refresh_token : '';
    const userId = rt.startsWith('refresh-') ? rt.slice('refresh-'.length) : '';
    const persona = BY_ID[userId] || PERSONAS['legacy-admin'];
    return sendJson(res, 200, makeSession(persona));
  }
  if (url.pathname === '/auth/v1/user') {
    const user = userFromAuth(req);
    if (!user) return sendJson(res, 401, { error: 'unauthorized' });
    return sendJson(res, 200, {
      id: user.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: user.email,
      email_confirmed_at: '2026-11-01T00:00:00Z',
      user_metadata: { full_name: user.name },
    });
  }
  if (url.pathname === '/auth/v1/logout') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Synthetic PostgREST RPCs
  if (url.pathname.startsWith('/rest/v1/rpc/')) {
    const rpc = url.pathname.slice('/rest/v1/rpc/'.length);
    const user = userFromAuth(req);
    const raw = await readBody(req);
    const body = raw ? JSON.parse(raw) : {};
    const wantCount = (req.headers.prefer || '').includes('count=exact');
    const respondList = (rows) =>
      sendJson(res, 200, rows, wantCount ? { 'Content-Range': rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0' } : {});

    if (rpc === 'hive_vintage_my_memberships') {
      if (!user) return sendJson(res, 401, { message: 'unauthorized' });
      const rows = user.communities.map((cid) => ({
        community_id: cid,
        role: user.adminIn.includes(cid) ? 'admin' : 'member',
        community: COMMUNITIES[cid],
      }));
      return sendJson(res, 200, rows);
    }
    if (rpc === 'hive_vintage_is_admin') {
      return sendJson(res, 200, Boolean(user && user.adminIn.includes(body.p_community)));
    }
    if (rpc === 'hive_vintage_selected_area') {
      if (!user || !user.communities.includes(body.p_community)) return sendJson(res, 200, null);
      return sendJson(res, 200, body.p_community === LEGACY_ID ? 'legacy' : body.p_community === TECH_ID ? 'tech' : null);
    }
    if (rpc === 'hive_vintage_resolve_board') {
      if (!user) return sendJson(res, 403, { message: 'forbidden' });
      const cid = body.p_area === 'legacy' ? LEGACY_ID : body.p_area === 'tech' ? TECH_ID : null;
      if (!cid || !user.communities.includes(cid)) return sendJson(res, 200, []);
      const b = BOARDS[body.p_board_key];
      return sendJson(res, 200, b ? [b] : []);
    }
    if (rpc === 'hive_vintage_post_author') {
      const post = POSTS.find((p) => p.id === body.p_post);
      if (!post) return sendJson(res, 200, []);
      if (post.author_id === FORMER_MEMBER_ID) {
        return sendJson(res, 200, [{ display_name: 'Former HIVE member', show_bee: true, avatar_url: null }]);
      }
      const author = BY_ID[post.author_id];
      return sendJson(res, 200, [{ display_name: author?.name || 'HIVE member', show_bee: false, avatar_url: null }]);
    }
    if (rpc === 'hive_vintage_reply_author') {
      const reply = REPLIES.find((r) => r.id === body.p_reply);
      if (!reply) return sendJson(res, 200, []);
      if (reply.author_id === FORMER_MEMBER_ID) {
        return sendJson(res, 200, [{ display_name: 'Former HIVE member', show_bee: true, avatar_url: null }]);
      }
      const author = BY_ID[reply.author_id];
      return sendJson(res, 200, [{ display_name: author?.name || 'HIVE member', show_bee: false, avatar_url: null }]);
    }
    if (rpc === 'hive_creed') {
      return sendJson(res, 200, CREED_TEXT);
    }
    if (rpc === 'hive_annual_board_activity' || rpc === 'hive_vintage_board_activity') {
      if (!user || !user.communities.includes(body.p_community)) return sendJson(res, 200, []);
      const area = body.p_community === LEGACY_ID ? 'legacy' : 'tech';
      const items = POSTS.filter((p) => p.audience === 'both' || p.audience === area).slice(0, 3).map((p) => ({
        post_id: p.id,
        reply_id: null,
        event_id: null,
        board_key: Object.values(BOARDS).find((b) => b.id === p.board_id)?.board_key || 'discussion',
        title: p.title,
        activity_at: p.created_at,
        occurred_at: p.created_at,
        kind: 'post',
      }));
      return sendJson(res, 200, items);
    }
    if (rpc === 'hive_vintage_member_directory') {
      if (!user || !user.communities.includes(body.p_community)) return respondList([]);
      const rows = Object.values(PERSONAS)
        .filter((p) => p.communities.includes(body.p_community))
        .map((p) => ({
          user_id: p.id,
          display_name: p.name,
          avatar_url: null,
          introduction: `${p.name} in 2027`,
          focus: 'Building 2027 community projects',
          help_needed: 'Feedback on monthly workshops',
          ask_me_about: 'Community design',
        }));
      return respondList(rows);
    }
    if (rpc === 'hive_vintage_birthdays') {
      return respondList([{ user_id: PERSONAS['legacy-member'].id, birthday_month_day: '01-18' }]);
    }
    if (rpc === 'hive_vintage_admin_roster') {
      if (!user || !user.adminIn.includes(body.p_community)) return sendJson(res, 403, { message: 'admin required' });
      const rows = Object.values(PERSONAS)
        .filter((p) => p.communities.includes(body.p_community))
        .map((p) => ({
          user_id: p.id,
          display_name: p.name,
          membership_state: 'active',
          role: p.adminIn.includes(body.p_community) ? 'admin' : 'member',
        }));
      rows.push({
        user_id: '00000000-0000-4000-8000-000000000055',
        display_name: 'Riley (Pending 2027)',
        membership_state: 'pending',
        role: 'member',
      });
      return sendJson(res, 200, rows);
    }
    if (rpc === 'hive_annual_offboarding_status') return sendJson(res, 200, []);
    if (rpc === 'hive_annual_treasurer') {
      return sendJson(res, 200, TREASURERS.get(body.p_community) ?? null);
    }
    if (rpc === 'hive_set_annual_treasurer') {
      if (!user || !user.adminIn.includes(body.p_community)) return sendJson(res, 403, { message: 'admin required' });
      TREASURERS.set(body.p_community, body.p_member ?? null);
      return sendJson(res, 200, true);
    }
    if (rpc === 'hive_get_my_sms_enrollment') {
      if (!user) return sendJson(res, 401, { message: 'unauthorized' });
      const row = SMS_ENROLLMENTS.get(user.id);
      return sendJson(res, 200, row ? [row] : []);
    }
    if (rpc === 'hive_save_sms_enrollment') {
      if (!user) return sendJson(res, 401, { message: 'unauthorized' });
      const phone = String(body.p_phone_e164 || '').trim();
      if (!/^\+[1-9]\d{7,14}$/.test(phone) || body.p_consent_accepted !== true) {
        return sendJson(res, 400, { message: 'Valid phone and explicit consent required' });
      }
      const prev = SMS_ENROLLMENTS.get(user.id);
      const saved = {
        phone_e164: phone,
        consent_granted_at: new Date().toISOString(),
        consent_version: String(body.p_consent_version || '2027-v1'),
        verified_at: prev && prev.phone_e164 === phone ? prev.verified_at : null,
        opted_out_at: null,
        opt_out_source: null,
        updated_at: new Date().toISOString(),
      };
      SMS_ENROLLMENTS.set(user.id, saved);
      return sendJson(res, 200, [saved]);
    }
    if (rpc === 'hive_revoke_sms_enrollment') {
      if (!user) return sendJson(res, 401, { message: 'unauthorized' });
      const prev = SMS_ENROLLMENTS.get(user.id);
      if (prev) {
        SMS_ENROLLMENTS.set(user.id, {
          ...prev,
          opted_out_at: new Date().toISOString(),
          opt_out_source: 'member_in_app',
          updated_at: new Date().toISOString(),
        });
      }
      for (const cid of user.communities) {
        const prefs = getPrefs(cid, user.id);
        for (const r of prefs) r.sms_enabled = false;
      }
      return sendJson(res, 200, true);
    }
    if (rpc === 'hive_annual_invitation_list') return sendJson(res, 200, []);
    if (rpc === 'hive_annual_interest_page') return sendJson(res, 200, []);
    if (rpc === 'hive_annual_new_interest_page') return sendJson(res, 200, []);
    if (rpc === 'hive_annual_feedback_page') return sendJson(res, 200, []);
    if (rpc === 'hive_vintage_packet_page') {
      if (!user || !user.communities.includes(body.p_community)) return sendJson(res, 200, []);
      return sendJson(res, 200, [
        { meeting_id: 'pkt-2026-10', meeting_date: '2026-10-15', packet_url: 'https://drive.google.com/drive/folders/fixturePacketOct2026' },
      ]);
    }
    if (rpc === 'hive_read_help_current_focus') {
      return sendJson(res, 200, [{ focus: 'Welcome 2027 members and set monthly kindness leads.', version: 1 }]);
    }
    if (rpc === 'hive_annual_invitation_creed') {
      if (!user || body.p_token !== INVITE_TOKEN) return sendJson(res, 400, { message: 'Invitation unavailable' });
      return sendJson(res, 200, [{ creed_text: CREED_TEXT, creed_hash: CREED_HASH }]);
    }
    if (rpc === 'hive_annual_renewal_profile_preview') {
      if (!user || body.p_token !== INVITE_TOKEN) return sendJson(res, 400, { message: 'Invitation unavailable' });
      return sendJson(res, 200, [{
        community_id: LEGACY_ID,
        is_returning: true,
        prior_vintage: 2026,
        introduction: 'Returning 2026 Legacy member who loves neighborhood dinners.',
        focus: 'Launching a local workshop series',
        help_needed: 'Event space recommendations',
        ask_me_about: 'Sourdough and community design',
        birthday_month_day: '04-12',
      }]);
    }
    if (rpc === 'hive_accept_annual_invite_with_choice') {
      return sendJson(res, 200, [{
        community_id: LEGACY_ID,
        vintage: 2027,
        access_starts: '2027-01-01T08:00:00Z',
        preview: true,
        mode: body.p_mode,
        copied_fields: body.p_selected_fields || [],
      }]);
    }
    if (rpc === 'hive_decline_annual_invite') {
      return sendJson(res, 200, [{ community_id: LEGACY_ID, vintage: 2027, declined: true }]);
    }
    if (rpc === 'hive_set_annual_notification_preference') {
      const prefs = getPrefs(body.p_community, user.id);
      const row = prefs.find((r) => r.activity === body.p_activity);
      if (row) row[`${body.p_channel}_enabled`] = body.p_enabled;
      return sendJson(res, 200, row ? [row] : []);
    }
    if (rpc === 'hive_set_all_annual_preferences') {
      const prefs = getPrefs(body.p_community, user.id);
      for (const row of prefs) {
        row.email_enabled = body.p_enabled;
        row.sms_enabled = body.p_enabled;
      }
      return sendJson(res, 200, prefs);
    }
    return sendJson(res, 200, []);
  }

  // Synthetic PostgREST tables
  if (url.pathname.startsWith('/rest/v1/')) {
    const table = url.pathname.slice('/rest/v1/'.length);
    const user = userFromAuth(req);
    const accept = req.headers.accept || '';
    const single = accept.includes('application/vnd.pgrst.object+json');
    const wantCount = (req.headers.prefer || '').includes('count=exact');
    const sendTable = (rows) => {
      if (single) {
        if (!rows.length) return sendJson(res, 406, { code: 'PGRST116', message: 'Not found' });
        return sendJson(res, 200, rows[0]);
      }
      return sendJson(res, 200, rows, wantCount ? { 'Content-Range': rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0' } : {});
    };

    if (table === 'profiles') {
      const id = filterEq(url, 'id');
      const p = BY_ID[id] || user;
      if (!p) return sendTable([]);
      return sendTable([{ id: p.id, name: p.name, email: p.email, role: p.adminIn.length ? 'admin' : 'member', is_owner: false, avatar_url: null, profile_scope: 'hive' }]);
    }
    if (table === 'hive_vintage_board_posts') {
      const boardId = filterEq(url, 'board_id');
      const postId = filterEq(url, 'id');
      const audParam = url.searchParams.get('audience') || '';
      const audMatch = /^in\.\(([^)]+)\)$/.exec(audParam);
      const allowedAud = audMatch ? audMatch[1].split(',') : null;
      let rows = POSTS.filter((p) => !p.archived_at);
      if (boardId) rows = rows.filter((p) => p.board_id === boardId);
      if (postId) rows = rows.filter((p) => p.id === postId);
      if (allowedAud) rows = rows.filter((p) => allowedAud.includes(p.audience));
      return sendTable(rows);
    }
    if (table === 'hive_vintage_board_replies') {
      const postId = filterEq(url, 'post_id');
      return sendTable(REPLIES.filter((r) => !postId || r.post_id === postId));
    }
    if (table === 'hive_vintage_files') {
      return sendTable([]);
    }
    if (table === 'hive_vintage_event_links') {
      const cid = filterEq(url, 'community_id');
      const eid = filterEq(url, 'event_id');
      if (!user || !user.communities.includes(cid)) return sendTable([]);
      let rows = EVENTS.filter((e) => e.community_id === cid).map((e) => ({ event_id: e.id }));
      if (eid) rows = rows.filter((r) => r.event_id === eid);
      return sendTable(rows);
    }
    if (table === 'events') {
      const cid = filterEq(url, 'community_id');
      const eid = filterEq(url, 'id');
      const eids = filterIn(url, 'id');
      const eventType = filterEq(url, 'event_type');
      let rows = EVENTS.filter((e) => !cid || e.community_id === cid);
      if (eid) rows = rows.filter((e) => e.id === eid);
      if (eids) rows = rows.filter((e) => eids.includes(e.id));
      if (eventType) rows = rows.filter((e) => e.event_type === eventType);
      return sendTable(rows);
    }
    if (table === 'hive_vintage_help_event_links') {
      return sendTable([{ event_id: EVENTS[1].id, post_id: POSTS[0].id }]);
    }
    if (table === 'hive_vintage_availability') {
      return sendTable([]);
    }
    if (table === 'hive_vintage_references') {
      const cid = filterEq(url, 'community_id');
      return sendTable(REFERENCES[cid] || []);
    }
    if (table === 'hive_vintage_notification_preferences') {
      const cid = filterEq(url, 'community_id');
      return sendTable(user ? getPrefs(cid, user.id) : []);
    }
    return sendTable([]);
  }

  // Static Expo Web 2027 bundle
  const reqPath = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const candidate = path.resolve(exportDir, reqPath.replace(/^\/+/, ''));
  const target = candidate.startsWith(exportDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
    ? candidate
    : path.join(exportDir, 'index.html');
  if (!fs.existsSync(target)) {
    res.writeHead(503, { 'Content-Type': 'text/plain' });
    res.end('2027 web export not found. Run expo export --platform web --output-dir .expo-export/web-2027 first.');
    return;
  }
  const ext = path.extname(target);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`HIVE 2027 isolated review harness listening on http://127.0.0.1:${PORT}`);
});
