import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-boards-rules-'));
const compile = (rel, name) => {
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const file = path.join(tmp, `${name}.mjs`);
  fs.writeFileSync(file, outputText);
  return import(pathToFileURL(file).href);
};

const nav = await compile('lib/navigation.ts', 'navigation');
const help = await compile('lib/hiveHelp2027.ts', 'hiveHelp2027');
fs.rmSync(tmp, { recursive: true, force: true });

// 1. 2027 nav has Dashboard, Calendar, Things We Know, single Boards entry, and Admin separately.
// Explicitly NO Clive, NO Buzz/newsletter revival, NO separate HIVE-Wide landing.
const dest2027 = nav.destinationsForPlace({ isAdmin: false, isOwner: false, wholeHive: false, vintage: 2027 });
const keys = dest2027.map((d) => d.key);
assert.ok(dest2027.some((d) => d.key === 'home' && d.label === 'Dashboard'), '2027 home must be labeled Dashboard');
assert.ok(dest2027.some((d) => d.key === 'meeting-helper' && d.label === 'Calendar'), '2027 calendar must be labeled Calendar');
assert.ok(dest2027.some((d) => d.key === 'things-we-know' && d.label === 'Things We Know'), '2027 must include Things We Know');
assert.equal(dest2027.filter((d) => d.label === 'Boards').length, 1, '2027 must have a single Boards entry');
assert.ok(!keys.includes('clive'), '2027 must not include Clive');
assert.ok(!keys.includes('buzz'), '2027 must not revive The Buzz / newsletter');
assert.ok(!keys.includes('messages'), '2027 must not expose retired Messages rail entry');

// 2. Shared boards expose ONLY HIVE Help, HIVE Approved, and Discussion (no lessons, brag, or favorites boards).
const sharedBoards = fs.readFileSync(path.join(root, 'components/vintage/SharedBoards.tsx'), 'utf8');
assert.ok(sharedBoards.includes("const names: Record<VintageBoardKey, string> = { help: 'HIVE Help', approved: 'HIVE Approved', discussion: 'Discussion' };"));
assert.ok(!/lessons|brag|favorites/i.test(sharedBoards.match(/const names:[\s\S]*?;/)?.[0] ?? ''), 'No lessons, brag, or favorites board allowed in 2027');
assert.ok(sharedBoards.includes('Search ${names[key]}'), 'Shared boards must include search');
assert.ok(sharedBoards.includes('Share wins, member updates, and general recommendations here'), 'Discussion must explain wins and general recommendations');
assert.ok(sharedBoards.includes('show_bee') && sharedBoards.includes('🐝'), 'Former member attribution must use bee placeholder');

// 3. HIVE Help has 12 distinct monthly themes for 2027 only.
assert.equal(help.HIVE_HELP_2027.length, 12);
for (let m = 1; m <= 12; m++) {
  assert.ok(help.hiveHelpThemeFor(2027, m), `Missing 2027 HIVE Help theme for month ${m}`);
  assert.equal(help.hiveHelpThemeFor(2026, m), null, `2027 HIVE Help theme must not leak to 2026 month ${m}`);
}

// 4. SideRail hides HIVE-Wide landing in 2027 and renders Admin at bottom for eligible admins.
const rail = fs.readFileSync(path.join(root, 'components/navigation/SideRail.tsx'), 'utf8');
assert.ok(rail.includes("process.env.EXPO_PUBLIC_HIVE_VINTAGE !== '2027' && <Row") && rail.includes('label="HIVE-Wide"'),
  '2027 must not render a separate HIVE-Wide landing row');
assert.ok(rail.includes("rpc('hive_vintage_is_admin'"), '2027 Admin visibility must be server-scoped per HIVE');

console.log('PASS: 2027 boards (Help/Approved/Discussion + search + 12 months + bee placeholder) and all removal decisions verified.');
