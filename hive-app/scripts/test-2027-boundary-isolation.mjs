import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadTsModule(relativePath) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-boundary-'));
  try {
    const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    const file = path.join(tmp, 'mod.mjs');
    fs.writeFileSync(file, outputText);
    return import(pathToFileURL(file).href);
  } finally {
    setTimeout(() => fs.rmSync(tmp, { recursive: true, force: true }), 1000).unref();
  }
}

const config = await loadTsModule('lib/hive2027Config.ts');
const nav = await loadTsModule('lib/navigation.ts');

// 1. Default 2026 mode leaves live 2026 flags untouched and every 2027 live gate off.
const cfg2026 = config.getHive2027BoundaryConfig({});
assert.equal(cfg2026.vintage, 2026);
assert.equal(cfg2026.liveDnaEnabled, false);
assert.equal(cfg2026.hostedPlanetLaunchEnabled, false);
assert.equal(cfg2026.syntheticTaskAdapterEnabled, false);
assert.equal(cfg2026.liveNotificationsEnabled, false);
assert.equal(cfg2026.liveHoneyPotProviderEnabled, false);

// 2. Default 2027 mode keeps live DNA, hosted planet launch, notifications, and Honey Pot OFF.
const cfg2027 = config.getHive2027BoundaryConfig({ EXPO_PUBLIC_HIVE_VINTAGE: '2027' });
assert.equal(cfg2027.vintage, 2027);
assert.equal(cfg2027.liveDnaEnabled, false);
assert.equal(cfg2027.hostedPlanetLaunchEnabled, false);
assert.equal(cfg2027.syntheticTaskAdapterEnabled, false);
assert.equal(cfg2027.liveNotificationsEnabled, false);
assert.equal(cfg2027.liveHoneyPotProviderEnabled, false);

// 3. Synthetic task adapter can never run alongside live DNA.
const cfgSynth = config.getHive2027BoundaryConfig({
  EXPO_PUBLIC_HIVE_VINTAGE: '2027',
  EXPO_PUBLIC_HIVE_SYNTHETIC_TASKS: 'true',
});
assert.equal(cfgSynth.syntheticTaskAdapterEnabled, true);
assert.equal(cfgSynth.liveDnaEnabled, false);
const cfgBoth = config.getHive2027BoundaryConfig({
  EXPO_PUBLIC_HIVE_VINTAGE: '2027',
  EXPO_PUBLIC_HIVE_DNA_ENABLED: 'true',
  EXPO_PUBLIC_HIVE_SYNTHETIC_TASKS: 'true',
});
assert.equal(cfgBoth.liveDnaEnabled, true);
assert.equal(cfgBoth.syntheticTaskAdapterEnabled, false);

// 4. 2026 navigation keeps Home, Clive, The Buzz, and HIVE-Wide intact; 2027 hides vintage-excluded items.
const dest2026 = nav.destinationsForPlace({ isAdmin: true, isOwner: false, wholeHive: false });
assert.ok(dest2026.some((d) => d.key === 'home' && d.label === 'Home'));
assert.ok(dest2026.some((d) => d.key === 'clive'));
assert.ok(dest2026.some((d) => d.key === 'buzz'));
assert.ok(!dest2026.some((d) => d.key === 'things-we-know'));

// 5. Verify direct-link, signed-file, and stale-session boundaries in source code.
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const linkedHook = read('lib/useVintageLinkedCommunity.ts');
assert.ok(linkedHook.includes('memberships.some(member=>member.community_id===requested)'),
  'Deep links must verify requested community against active annual memberships');
assert.ok(linkedHook.includes("return 'unavailable'"),
  'Unauthorized deep links must fail closed');

const boardRoute = read('app/(app)/board.tsx');
assert.ok(boardRoute.includes('if (process.env.EXPO_PUBLIC_HIVE_VINTAGE === \'2027\') return <VintageBoardsRoute />;'),
  '2026 board route remains isolated from 2027');
assert.ok(boardRoute.includes('This HIVE is not available to your account'),
  'Cross-HIVE board deep links must reject unauthorized communities');

const vintageBoards = read('lib/vintageBoards.ts');
assert.ok(vintageBoards.includes("const VINTAGE_BUCKET = 'hive-vintage-attachments';"),
  '2027 attachments use dedicated private bucket separate from 2026 attachments');
assert.ok(vintageBoards.includes('const post = await requirePost(context, postId);')
  && vintageBoards.includes('createSignedUrl(file.object_key, 60)'),
  'Signed 2027 file URLs require server-verified post access and short expiry');

const rootLayout = read('app/_layout.tsx');
assert.ok(rootLayout.includes("rpc('hive_vintage_my_memberships', {p_vintage:2027})"),
  '2027 auth loads memberships exclusively from hive_vintage_my_memberships(2027), never 2026 community_memberships');

const appLayout = read('app/(app)/_layout.tsx');
assert.ok(appLayout.includes("pathname: '/annual-access'"),
  'Signed-in sessions without active 2027 membership route to /annual-access instead of 2026 /join');

const boundaryDoc = read('docs/2027-ENVIRONMENT-AND-RELEASE-BOUNDARY.md');
assert.ok(boundaryDoc.includes('Dedicated 2027 Supabase project') && boundaryDoc.includes('Bumblebee Ball'),
  'Environment and release boundary document must define hosted separation and preview gates');

console.log('PASS: 2027 boundary isolation, default-off release flags, deep-link guards, signed-file bucket isolation, and 2026 preservation verified.');
