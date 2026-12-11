/**
 * Read-only Mercury bank feed normalizer for 2027 Honey Pot reconciliation.
 *
 * Uses a read-only Mercury API token (`secret-token:...`) scoped strictly to
 * viewing settled account balance and transactions — never initiating transfers
 * or modifying balances. Works identically for Legacy HIVE and Tech HIVE, each
 * with its own isolated account ID.
 */

function toIntegerCents(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    throw Error('Invalid Mercury transaction amount');
  }
  return Math.round(amount * 100);
}

/**
 * Normalizes a raw Mercury API transaction payload into the canonical read-only
 * Honey Pot ProviderFeedEvent shape.
 */
export function normalizeMercuryTransactions(rawTransactions, nowIso = new Date().toISOString()) {
  if (!Array.isArray(rawTransactions)) {
    throw Error('Invalid Mercury transactions payload');
  }
  const events = [];
  for (const tx of rawTransactions) {
    if (!tx || typeof tx.id !== 'string' || !tx.id.trim()) continue;
    // Skip failed or cancelled transactions; only posted/settled (or pending explicitly flagged) enter ledger.
    const status = String(tx.status ?? '').toLowerCase();
    if (status === 'failed' || status === 'cancelled') continue;

    const signedCents = toIntegerCents(tx.amount);
    if (signedCents === 0) continue;

    const absCents = Math.abs(signedCents);
    const txKind = String(tx.kind ?? '').toLowerCase();
    let kind = signedCents > 0 ? 'incoming' : 'outgoing';
    if (signedCents < 0 && txKind.includes('fee')) {
      kind = 'fee';
    } else if (signedCents < 0 && txKind.includes('refund')) {
      kind = 'refund';
    }

    const occurredAt = typeof tx.postedAt === 'string' && tx.postedAt
      ? tx.postedAt
      : typeof tx.createdAt === 'string' && tx.createdAt
        ? tx.createdAt
        : nowIso;

    events.push({
      eventId: `mercury:${tx.id}`,
      providerTxId: tx.id,
      kind,
      amountCents: absCents,
      occurredAt,
      receivedAt: nowIso,
      description:
        (typeof tx.bankDescription === 'string' && tx.bankDescription.trim())
        || (typeof tx.counterpartyName === 'string' && tx.counterpartyName.trim())
        || 'Mercury bank transaction',
      counterpartyLabel:
        (typeof tx.counterpartyName === 'string' && tx.counterpartyName.trim())
        || 'Counterparty',
    });
  }
  return events;
}

/**
 * Fetches read-only account balance + transactions from Mercury API v1.
 * Read-only construction; no network call happens until fetchLedger() is invoked.
 */
export function createMercuryHoneyPotProvider({
  apiToken,
  accountId,
  apiBase = 'https://api.mercury.com/api/v1',
  fetcher = fetch,
}) {
  if (typeof apiToken !== 'string' || !apiToken.trim() || typeof accountId !== 'string' || !accountId.trim()) {
    throw Error('Mercury read-only provider not configured');
  }
  const cleanToken = apiToken.trim();
  const cleanAccountId = encodeURIComponent(accountId.trim());
  const base = apiBase.replace(/\/+$/, '');
  const headers = {
    Authorization: `Bearer ${cleanToken}`,
    Accept: 'application/json',
  };

  return {
    async fetchLedger({ start = '2026-11-01', limit = 500 } = {}) {
      const [acctRes, txRes] = await Promise.all([
        fetcher(`${base}/account/${cleanAccountId}`, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(10000),
        }),
        fetcher(`${base}/account/${cleanAccountId}/transactions?start=${encodeURIComponent(start)}&limit=${limit}`, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(10000),
        }),
      ]);
      if (!acctRes.ok || !txRes.ok) {
        throw Error('Mercury read-only feed unavailable');
      }
      const acct = await acctRes.json();
      const txPayload = await txRes.json();
      const balanceCents = toIntegerCents(
        typeof acct?.currentBalance === 'number' ? acct.currentBalance : acct?.availableBalance,
      );
      const events = normalizeMercuryTransactions(txPayload?.transactions ?? []);
      return {
        provider: 'mercury',
        accountName: typeof acct?.name === 'string' ? acct.name : 'HIVE Honey Pot',
        providerReportedBalanceCents: balanceCents,
        events,
      };
    },
  };
}
