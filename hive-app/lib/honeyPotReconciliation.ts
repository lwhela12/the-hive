/**
 * Read-only 2027 Honey Pot reconciliation engine (prototype using synthetic feed).
 *
 * Design rules:
 * - Balances are derived ONLY from a verified provider event feed (never manually balanced).
 * - Uses integer cents to eliminate floating-point drift.
 * - Deduplicates repeated provider events idempotently.
 * - Handles out-of-order / late-arriving events deterministically by `occurredAt`.
 * - Tracks gross incoming, processing fees, refunds, outgoing payouts, and
 *   compares computed balance against the provider-reported balance.
 */

export type ProviderFeedEventKind = 'incoming' | 'outgoing' | 'fee' | 'refund';

export type ProviderFeedEvent = {
  eventId: string;
  providerTxId: string;
  kind: ProviderFeedEventKind;
  /** Positive integer cents. Sign is determined solely by `kind`. */
  amountCents: number;
  occurredAt: string; // ISO date or timestamp
  receivedAt: string; // ISO timestamp when webhook/feed delivered it
  description: string;
  counterpartyLabel: string;
  relatedTxId?: string;
};

export type ReconciledLedgerRow = ProviderFeedEvent & {
  signedCents: number;
  runningBalanceCents: number;
  isLateEvent: boolean;
};

export type HoneyPotReconciliationResult = {
  readOnly: true;
  providerStatus: 'synthetic_prototype_unconnected';
  grossIncomingCents: number;
  totalFeesCents: number;
  totalRefundsCents: number;
  totalOutgoingCents: number;
  computedBalanceCents: number;
  providerReportedBalanceCents: number;
  discrepancyCents: number;
  reconciliationStatus: 'reconciled' | 'discrepancy';
  rows: ReconciledLedgerRow[];
  audit: {
    totalEventsReceived: number;
    uniqueEventsApplied: number;
    duplicatesIgnored: { eventId: string; providerTxId: string; reason: string }[];
    lateEventsProcessed: { eventId: string; occurredAt: string; receivedAt: string }[];
  };
};

const LATE_THRESHOLD_MS = 24 * 60 * 60 * 1000;

function signedAmountCents(kind: ProviderFeedEventKind, amountCents: number): number {
  if (!Number.isInteger(amountCents) || amountCents < 0) {
    throw new Error(`Invalid non-negative integer cents: ${amountCents}`);
  }
  if (kind === 'incoming') return amountCents;
  return -amountCents;
}

export function formatCents(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const dollars = (abs / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${negative ? '-' : ''}$${dollars}`;
}

export function reconcileHoneyPotFeed(
  events: readonly ProviderFeedEvent[],
  providerReportedBalanceCents: number,
): HoneyPotReconciliationResult {
  const seenEventIds = new Set<string>();
  const seenTxKind = new Set<string>();
  const duplicatesIgnored: { eventId: string; providerTxId: string; reason: string }[] = [];
  const lateEventsProcessed: { eventId: string; occurredAt: string; receivedAt: string }[] = [];
  const unique: ProviderFeedEvent[] = [];

  for (const event of events) {
    if (seenEventIds.has(event.eventId)) {
      duplicatesIgnored.push({
        eventId: event.eventId,
        providerTxId: event.providerTxId,
        reason: 'Duplicate eventId ignored',
      });
      continue;
    }
    const txKey = `${event.providerTxId}:${event.kind}`;
    if (seenTxKind.has(txKey)) {
      duplicatesIgnored.push({
        eventId: event.eventId,
        providerTxId: event.providerTxId,
        reason: 'Duplicate provider transaction + kind ignored',
      });
      continue;
    }
    seenEventIds.add(event.eventId);
    seenTxKind.add(txKey);
    unique.push(event);
  }

  // Sort chronologically by occurredAt, tie-breaking deterministically by eventId.
  const ordered = [...unique].sort((a, b) => {
    const tDiff = Date.parse(a.occurredAt) - Date.parse(b.occurredAt);
    if (tDiff !== 0) return tDiff;
    return a.eventId.localeCompare(b.eventId);
  });

  let grossIncomingCents = 0;
  let totalFeesCents = 0;
  let totalRefundsCents = 0;
  let totalOutgoingCents = 0;
  let running = 0;

  const rows: ReconciledLedgerRow[] = ordered.map((event) => {
    const signed = signedAmountCents(event.kind, event.amountCents);
    if (event.kind === 'incoming') grossIncomingCents += event.amountCents;
    else if (event.kind === 'fee') totalFeesCents += event.amountCents;
    else if (event.kind === 'refund') totalRefundsCents += event.amountCents;
    else if (event.kind === 'outgoing') totalOutgoingCents += event.amountCents;
    running += signed;

    const occurredMs = Date.parse(event.occurredAt);
    const receivedMs = Date.parse(event.receivedAt);
    const isLateEvent =
      Number.isFinite(occurredMs) && Number.isFinite(receivedMs) && receivedMs - occurredMs > LATE_THRESHOLD_MS;
    if (isLateEvent) {
      lateEventsProcessed.push({
        eventId: event.eventId,
        occurredAt: event.occurredAt,
        receivedAt: event.receivedAt,
      });
    }

    return {
      ...event,
      signedCents: signed,
      runningBalanceCents: running,
      isLateEvent,
    };
  });

  const discrepancyCents = running - providerReportedBalanceCents;
  return {
    readOnly: true,
    providerStatus: 'synthetic_prototype_unconnected',
    grossIncomingCents,
    totalFeesCents,
    totalRefundsCents,
    totalOutgoingCents,
    computedBalanceCents: running,
    providerReportedBalanceCents,
    discrepancyCents,
    reconciliationStatus: discrepancyCents === 0 ? 'reconciled' : 'discrepancy',
    rows,
    audit: {
      totalEventsReceived: events.length,
      uniqueEventsApplied: ordered.length,
      duplicatesIgnored,
      lateEventsProcessed,
    },
  };
}

/**
 * Synthetic prototype feed containing incoming dues, fees, a partial refund,
 * an outgoing HIVE Help spend, a duplicate webhook delivery, and a late event.
 * Net computed balance: +15000 +15000 -465 -465 -5000 -7500 = 16570 cents ($165.70).
 */
export const SYNTHETIC_HONEY_POT_FEED: readonly ProviderFeedEvent[] = [
  {
    eventId: 'evt_synth_001',
    providerTxId: 'tx_1001',
    kind: 'incoming',
    amountCents: 15000,
    occurredAt: '2027-01-04T18:00:00Z',
    receivedAt: '2027-01-04T18:00:04Z',
    description: 'Q1 2027 dues contribution (synthetic)',
    counterpartyLabel: 'Maya (synthetic)',
  },
  {
    eventId: 'evt_synth_002',
    providerTxId: 'tx_1001',
    kind: 'fee',
    amountCents: 465,
    occurredAt: '2027-01-04T18:00:01Z',
    receivedAt: '2027-01-04T18:00:05Z',
    description: 'Provider processing fee (2.9% + $0.30)',
    counterpartyLabel: 'Provider fee',
    relatedTxId: 'tx_1001',
  },
  // Duplicate webhook replay of evt_synth_001 (must be ignored idempotently)
  {
    eventId: 'evt_synth_001',
    providerTxId: 'tx_1001',
    kind: 'incoming',
    amountCents: 15000,
    occurredAt: '2027-01-04T18:00:00Z',
    receivedAt: '2027-01-04T18:05:12Z',
    description: 'Q1 2027 dues contribution (duplicate webhook replay)',
    counterpartyLabel: 'Maya (synthetic)',
  },
  {
    eventId: 'evt_synth_004',
    providerTxId: 'tx_1003',
    kind: 'outgoing',
    amountCents: 7500,
    occurredAt: '2027-01-12T20:15:00Z',
    receivedAt: '2027-01-12T20:15:09Z',
    description: 'February Love Week supplies reimbursement (synthetic)',
    counterpartyLabel: 'HIVE Help expense',
  },
  // Late-arriving event that occurred Jan 6 but settled/arrived Jan 14
  {
    eventId: 'evt_synth_003_late',
    providerTxId: 'tx_1002',
    kind: 'incoming',
    amountCents: 15000,
    occurredAt: '2027-01-06T16:30:00Z',
    receivedAt: '2027-01-14T09:00:00Z',
    description: 'Q1 2027 dues contribution — late settlement (synthetic)',
    counterpartyLabel: 'Jordan (synthetic)',
  },
  {
    eventId: 'evt_synth_003_fee_late',
    providerTxId: 'tx_1002',
    kind: 'fee',
    amountCents: 465,
    occurredAt: '2027-01-06T16:30:01Z',
    receivedAt: '2027-01-14T09:00:02Z',
    description: 'Provider processing fee — late settlement',
    counterpartyLabel: 'Provider fee',
    relatedTxId: 'tx_1002',
  },
  {
    eventId: 'evt_synth_005_refund',
    providerTxId: 'tx_1002',
    kind: 'refund',
    amountCents: 5000,
    occurredAt: '2027-01-15T19:00:00Z',
    receivedAt: '2027-01-15T19:00:06Z',
    description: 'Partial overpayment refund (synthetic)',
    counterpartyLabel: 'Jordan (synthetic)',
    relatedTxId: 'tx_1002',
  },
];

export const SYNTHETIC_PROVIDER_REPORTED_BALANCE_CENTS = 16570;
