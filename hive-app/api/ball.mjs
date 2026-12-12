// Server-only. Nothing identifying is part of the public letter, the Expo
// bundle, or a shared slide key. Each request can reveal just one envelope.
import { createClient } from '@supabase/supabase-js';
import { withMetrics } from './_metrics.mjs';

const tributes = [
  ['Izzy', 'The Creative Cockpit & Chaos-to-Clarity Award',
   'You turned a spare room into the Creative Cockpit. You let us pitch in with everything from spreadsheets to power tools, then turned that same sharp eye on the HIVE app.'],
  ['Izzy’s mom', 'The Most Supportive Onlooker Award',
   'You asked to get the newsletter just so you could follow along. Every time you read one, somebody outside this room was cheering for all of us.'],
  ['Fin', 'The Fearless First Night Award',
   'You took the Queen Bee crown on your very first night. And when a project needed a whole day on the road, you got in the car and went along.'],
  ['Charlee', 'The Courage to Hit Send Award',
   'You sent those casting emails around the world. Watching you do it got someone else to send out her manuscripts. And when a studio needed building, you showed up with power tools.'],
  ['Ollie', 'The Tap Shoes & Tool Belt Award',
   'Our first treasurer kept an eye on the numbers and still made time to learn tap, hunt for just the right bottles and help build the Creative Cockpit.'],
  ['Brittany', 'The Golden Brow Fairy Award',
   'You got us to spend more time just enjoying each other’s company. You hosted a vision board night and gave our volunteers some very fine eyebrows.'],
  ['Sara', 'The Queen of Doomsday Award',
   'You gave our long-avoided projects a name we could laugh about. And when you packed up extra food for neighbors after a party, we saw how much a few containers could do.'],
  ['Meg', 'The Jump In With Both Feet Award',
   'You joined both HIVEs and brought breathwork and tech ideas with you. Borrowing a guitar even got it restrung for the first time in twenty years.'],
  ['Nic', 'The Long-Distance Heartbeat Award',
   'You helped us look back on what was working, sent yarn for our beanies and quietly pulled a whole village together for a proposal.'],
  ['Lucas', 'The Grand Beekeeper Award',
   'You helped Nat learn to code, let us try Quantum Oracle, and shared your screenwriting app. Then you helped get two carloads of donations to the Nevada SPCA.'],
  ['Nat', 'The Founder Who Actually Did the Thing Award',
   'You took an idea inspired by Asimov and made it a table we could sit around. You built your first web app, asked us to test it and made a resin bee for each of us.'],
];

const tech = {
  name: 'To our Tech Bees',
  title: 'A round of applause',
  lines: [
    'Laura sparked the idea to feed the feeders. Ems helped shape what we see on screen, all the way from the Philippines.',
    'Steele shared Watch Wink and experiments with AI and music. Kelly kicked off the Less Miserable Tech podcast.',
    'Brietta and Kirk, thank you for bringing your curiosity to the table.',
  ],
};

export function reveal(key) {
  if (key === 'ball-2026-tech-thanks') return tech;
  const match = /^ball-2026-award-([1-9]|1[01])$/.exec(key);
  if (!match) return null;
  const [name, title, text] = tributes[Number(match[1]) - 1];
  return { name, title, lines: [text] };
}

export async function ballView(client, token, branch, key) {
  const slide = reveal(key);
  if (!slide || !['default', 'tech'].includes(branch)) return { status: 400 };
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return { status: 401 };
  const user = data.user.id;
  const { data: member, error: membershipError } = await client.from('community_memberships')
    .select('community_id, communities!inner(slug), profile:profiles!community_memberships_user_id_fkey(is_owner)')
    .eq('user_id', user).eq('communities.slug', branch)
    .lt('created_at', '2027-01-01T08:00:00Z').maybeSingle();
  if (membershipError) return { status: 503 };
  if (!member) return { status: 403 };
  if (!member.profile?.is_owner) {
    // The same member-only key drives the projector and the envelope.
    const { data: room, error: roomError } = await client.rpc('hive_ball_2026_live', { p_room: member.community_id });
    if (roomError) return { status: 503 };
    if (room?.key !== key) return { status: 200, body: { sealed: true } };
  }
  return { status: 200, body: slide };
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Vary', 'Authorization, X-Hive-Branch, X-Hive-Slide');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const auth = req.headers.authorization || '';
  const match = /^Bearer (\S+)$/i.exec(auth);
  if (!match) return res.status(401).json({ error: 'Sign in to HIVE.' });
  try {
    const client = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: auth } },
    });
    const { status, body } = await ballView(client, match[1], req.headers['x-hive-branch'], req.headers['x-hive-slide']);
    return res.status(status).json(body || { error: 'Unable to open this envelope.' });
  } catch {
    return res.status(503).json({ error: 'Unable to open this envelope.' });
  }
}

export default withMetrics('ball', handler);
