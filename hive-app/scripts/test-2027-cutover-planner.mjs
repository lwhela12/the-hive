import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-cutover-'));
const source = fs.readFileSync(path.join(root, 'lib/annualCutoverPlanner.ts'), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const modPath = path.join(tmp, 'planner.mjs');
fs.writeFileSync(modPath, outputText);
const planner = await import(pathToFileURL(modPath).href);
fs.rmSync(tmp, { recursive: true, force: true });

// 1. Cutoff parity: Legacy closes Dec 31 23:59:59 PT (Jan 1 08:00 UTC); Tech stays rolling all of 2027.
assert.equal(planner.isInterestOpenForArea('legacy', '2027-01-01T07:59:59.000Z'), true);
assert.equal(planner.isInterestOpenForArea('legacy', '2027-01-01T08:00:00.000Z'), false);
assert.equal(planner.isInterestOpenForArea('tech', '2027-08-15T12:00:00.000Z'), true);
assert.equal(planner.isInterestOpenForArea('tech', '2028-01-01T08:00:00.000Z'), false);

// 2. December preview plan & January 1 welcome plan are separate from access activation.
const recipients = [
  { memberId: 'm1', displayName: 'Maya', email: 'maya@example.invalid', kind: 'returning', inviteUrl: 'https://fixture.invalid/annual-invite?token=11111111-1111-4111-8111-111111111111', hasPreviewGrant: true },
  { memberId: 'm2', displayName: 'Devon', email: 'devon@example.invalid', kind: 'new', inviteUrl: null, hasPreviewGrant: false },
];

const decPlan = planner.buildCutoverPlan({
  id: 'dec-legacy',
  area: 'legacy',
  phase: 'december_preview',
  scheduledPacific: 'Dec 15, 2026 · 6pm PT',
  recipients,
  appOrigin: 'https://fixture.invalid',
});
assert.equal(decPlan.accessChanges, 'none');
assert.equal(decPlan.profileChanges, 'none');
assert.equal(decPlan.approvalStatus, 'pending_nat_approval');
assert.equal(decPlan.liveDeliveryBlocked, true);
assert.ok(decPlan.subject.includes('Bumblebee Ball preview'));

// Unapproved simulation is refused.
assert.throws(() => planner.simulateCutoverSend(decPlan, { approvedForSimulation: false }), /approval is required/i);

// Approved simulation skips recipient missing a personal link and records zero real sends / zero access changes.
const decReceipt = planner.simulateCutoverSend(decPlan, { approvedForSimulation: true, nowIso: '2026-12-15T18:00:00Z' });
assert.equal(decReceipt.deliveredCount, 1);
assert.equal(decReceipt.skippedCount, 1);
assert.equal(decReceipt.accessChanges, 'none');
assert.equal(decReceipt.entries[0].status, 'simulated_only');
assert.equal(decReceipt.entries[1].status, 'skipped_no_link');

// January 1 welcome plan is separate from December preview and activates nothing.
const janPlan = planner.buildCutoverPlan({
  id: 'jan-tech',
  area: 'tech',
  phase: 'january_welcome',
  scheduledPacific: 'Jan 1, 2027 · 9am PT',
  recipients,
  appOrigin: 'https://fixture.invalid',
});
assert.equal(janPlan.accessChanges, 'none');
assert.equal(janPlan.profileChanges, 'none');
const janReceipt = planner.simulateCutoverSend(janPlan, { approvedForSimulation: true, nowIso: '2027-01-01T17:00:00Z' });
assert.equal(janReceipt.deliveredCount, 2);
assert.equal(janReceipt.skippedCount, 0);
assert.equal(janReceipt.accessChanges, 'none');

console.log('PASS: December preview and January 1 welcome plans stay decoupled from access activation, honor Legacy/Tech cutoffs, and simulate sends only.');
