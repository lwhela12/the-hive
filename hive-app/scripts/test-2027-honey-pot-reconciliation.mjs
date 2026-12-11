import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-hp-'));
const src = fs.readFileSync(path.join(root, 'lib/honeyPotReconciliation.ts'), 'utf8');
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const file = path.join(tmp, 'hp.mjs');
fs.writeFileSync(file, outputText);
const hp = await import(pathToFileURL(file).href);
fs.rmSync(tmp, { recursive: true, force: true });

// 1. Reconcile baseline synthetic feed (includes duplicate webhook, late settlement, fees, partial refund, outgoing).
const result = hp.reconcileHoneyPotFeed(
  hp.SYNTHETIC_HONEY_POT_FEED,
  hp.SYNTHETIC_PROVIDER_REPORTED_BALANCE_CENTS,
);
assert.equal(result.readOnly, true);
assert.equal(result.providerStatus, 'synthetic_prototype_unconnected');
assert.equal(result.reconciliationStatus, 'reconciled');
assert.equal(result.discrepancyCents, 0);
assert.equal(result.grossIncomingCents, 30000);
assert.equal(result.totalFeesCents, 930);
assert.equal(result.totalRefundsCents, 5000);
assert.equal(result.totalOutgoingCents, 7500);
assert.equal(result.computedBalanceCents, 16570);
assert.equal(hp.formatCents(result.computedBalanceCents), '$165.70');

// 2. Duplicate webhook ignored idempotently (7 received -> 6 unique applied, 1 duplicate ignored).
assert.equal(result.audit.totalEventsReceived, 7);
assert.equal(result.audit.uniqueEventsApplied, 6);
assert.equal(result.audit.duplicatesIgnored.length, 1);
assert.equal(result.audit.duplicatesIgnored[0].eventId, 'evt_synth_001');

// 3. Replaying duplicate with a DIFFERENT eventId but same (providerTxId, kind) is ALSO ignored!
const withTxDup = hp.reconcileHoneyPotFeed(
  [
    ...hp.SYNTHETIC_HONEY_POT_FEED,
    {
      eventId: 'evt_synth_dup_new_id',
      providerTxId: 'tx_1001',
      kind: 'incoming',
      amountCents: 15000,
      occurredAt: '2027-01-04T18:00:00Z',
      receivedAt: '2027-01-05T10:00:00Z',
      description: 'Second delivery with fresh event id',
      counterpartyLabel: 'Maya (synthetic)',
    },
  ],
  hp.SYNTHETIC_PROVIDER_REPORTED_BALANCE_CENTS,
);
assert.equal(withTxDup.computedBalanceCents, 16570);
assert.equal(withTxDup.audit.duplicatesIgnored.length, 2);

// 4. Late-arriving events (Jan 6 events delivered Jan 14) are sorted chronologically before Jan 12 outgoing spend!
assert.equal(result.audit.lateEventsProcessed.length, 2);
const chronologicalIds = result.rows.map((r) => r.eventId);
assert.ok(
  chronologicalIds.indexOf('evt_synth_003_late') < chronologicalIds.indexOf('evt_synth_004'),
  'Late-arriving Jan 6 event must sort before Jan 12 expense',
);
assert.equal(result.rows[result.rows.length - 1].runningBalanceCents, 16570);

// 5. Provider balance mismatch flags discrepancy without allowing silent manual override.
const mismatch = hp.reconcileHoneyPotFeed(
  hp.SYNTHETIC_HONEY_POT_FEED,
  hp.SYNTHETIC_PROVIDER_REPORTED_BALANCE_CENTS + 2500,
);
assert.equal(mismatch.reconciliationStatus, 'discrepancy');
assert.equal(mismatch.discrepancyCents, -2500);

// 6. Invalid negative / fractional cent amounts are rejected.
assert.throws(
  () =>
    hp.reconcileHoneyPotFeed(
      [{ ...hp.SYNTHETIC_HONEY_POT_FEED[0], amountCents: -100 }],
      0,
    ),
  /Invalid non-negative integer cents/,
);

// 7. Verify 2027 Honey Pot screen has NO manual Record entry button and links documentation comparison.
const hpScreen = fs.readFileSync(path.join(root, 'components/vintage/VintageHoneyPotPrototype.tsx'), 'utf8');
assert.ok(!hpScreen.includes('RecordHoneyPotModal'), '2027 Honey Pot prototype must not render manual entry modal');
const compDoc = fs.readFileSync(path.join(root, 'docs/2027-HONEY-POT-PROVIDER-COMPARISON.md'), 'utf8');
assert.ok(compDoc.includes('CashApp') && compDoc.includes('Stripe') && compDoc.includes('Mercury'),
  'Provider comparison doc must compare current CashApp against verified-feed alternatives');

console.log('PASS: 2027 read-only Honey Pot reconciliation (incoming/outgoing/fees/refunds/duplicates/late events/discrepancy) verified with synthetic feed only.');
