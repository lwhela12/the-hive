const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Pure policy and view helpers, with no Supabase or device dependencies.
function readHelpers(file) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'lib', file), 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: file,
  }).outputText;
  const helpers = {};
  new Function('exports', js)(helpers);
  return helpers;
}

const { BOARD_NAMES, STUDIO_TOOLS, studioHomeView, studioRedirect, studioBoardGroup } = readHelpers('studioViews.ts');
const { branchMemberAsk } = readHelpers('wishDisplay.ts');
assert.deepEqual(BOARD_NAMES, ['HIVE Approved', 'HIVE Help', 'General Discussion']);
for (const view of ['wishes', 'calendar']) assert.equal(studioHomeView(view), view);
for (const other of ['members', 'profile', 'planning', 'settings', ['wishes'], undefined]) {
  assert.equal(studioHomeView(other), 'home', 'invalid view cannot open other routes');
}
for (const tool of ['home', 'calendar', 'wishes', 'meetings', 'meeting-helper', 'surveys', 'boards', 'honey-pot', 'feedback', 'settings', 'admin']) {
  assert(STUDIO_TOOLS.has(tool), tool);
}
for (const tool of ['clive', 'hive-wide', 'messages', 'profile', 'members', 'buzz', 'newsletter', 'daily', 'planning']) {
  assert(!STUDIO_TOOLS.has(tool), tool);
}
for (const route of ['/', '/branches', '/members', '/members/user', '/profile', '/messages', '/messages/room', '/buzz', '/newsletter', '/hive-wide']) {
  assert.equal(studioRedirect(route), '/hive', route);
}
assert.equal(studioRedirect('/hive-wide-boards'), '/board');
for (const route of ['/hive', '/board', '/meetings', '/meeting-helper', '/surveys', '/beforewemeet', '/endofmonth', '/settings', '/admin', '/honey-pot']) {
  assert.equal(studioRedirect(route), null, route);
}

const legacy = { community_id: 'legacy', status: 'active', audience: 'community', reach: 'hive', name: 'OG General Discussion', topic_kind: 'discussion' };
const shared = { ...legacy, reach: 'all_hives', name: 'HIVE-Wide General Discussion' };
const tech = { ...legacy, community_id: 'tech', name: 'Tech General Discussion' };
assert.equal(studioBoardGroup(tech, 'tech'), 'General Discussion');
assert.equal(studioBoardGroup(legacy, 'legacy'), 'General Discussion');
assert.equal(studioBoardGroup(tech, 'legacy'), null);
assert.equal(studioBoardGroup(legacy, 'tech'), null);
assert.equal(studioBoardGroup(shared, undefined), null);
for (const branch of ['tech', 'legacy']) {
  assert.equal(studioBoardGroup(shared, branch), 'General Discussion');
  assert.equal(studioBoardGroup({ ...shared, name: 'HIVE Help', topic_kind: 'helper_log' }, branch), 'HIVE Help');
  assert.equal(studioBoardGroup({ ...shared, name: 'HIVE Approved' }, branch), 'HIVE Approved');
  for (const patch of [{ name: 'HIVE Brag Board' }, { name: 'Favorites' }, { name: 'HIVE Help Requests' },
    { topic_kind: 'hd_board' }, { audience: 'private' }, { audience: null }, { status: 'archived' }, { reach: 'public' }]) {
    assert.equal(studioBoardGroup({ ...shared, ...patch }, branch), null, JSON.stringify(patch));
  }
}

const wish = { user_id: 'r', community_id: 'legacy', status: 'public', is_active: true };
const starred = { ...wish, is_spotlight: true };
const hidden = [{ ...starred, status: 'private' }, { ...starred, status: 'fulfilled' },
  { ...starred, is_active: false }, { ...starred, community_id: 'tech' }, { ...starred, user_id: 'other' }];
assert.equal(branchMemberAsk(hidden, 'r', 'legacy'), null);
assert.equal(branchMemberAsk([wish, starred], 'r', null), null);
assert.equal(branchMemberAsk([...hidden, wish, starred], 'r', 'legacy'), starred);
assert.equal(branchMemberAsk([...hidden, wish], 'r', 'legacy'), wish);
console.log('PASS: Studio routes, three board groups, branch scope and current asks.');
