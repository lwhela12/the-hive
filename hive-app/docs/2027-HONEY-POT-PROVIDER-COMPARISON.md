# HIVE 2027 — Honey Pot Provider Comparison (Documentation Only)

Status: **Documentation-only comparison. No provider enrollment, no bank access, no real payments, and no treasurer role confirmation until Nat decides.**

## Core 2027 Requirement

The 2027 Honey Pot ledger must be **read-only** and reconcile incoming funds, outgoing funds, processing fees, refunds, duplicate webhooks, late settlements, and running balance directly from a **verified provider feed**. The treasurer should **never** manually type entries or balance the pot by hand.

---

## Documentation Comparison

| Option | Automated Verified Feed | Incoming + Outgoing Coverage | Fees & Refunds Feed | Reconciliation Quality | Typical Fees (Published Docs) | Treasurer Manual Effort | Main Tradeoff |
|---|---|---|---|---|---|---|---|
| **Current: CashApp (`$HiveLV`)** | None (no official webhook/transaction ledger API for community pots) | Manual logging only | Manual only | Low — relies on human transcription | $0 personal peer-to-peer; ~2.75% business | **High** (treasurer must manually record every payment & spend) | Fails the 2027 requirement; treasurer must balance manually. |
| **Stripe (Checkout / Payment Links + Balance Transactions API)** | Yes — signed webhooks + idempotent `balance_transactions` API | Incoming dues/contributions + refunds/fees; outgoing payouts go to linked bank (requires bank feed for individual spend items) | Native (`gross`, `fee`, `net`, `refund`, `dispute` events with unique IDs) | High for collections & fees; bank feed still needed for itemized outgoing spend | ~2.9% + $0.30 cards; 0.8% (capped $5) ACH Direct Debit | Very low for dues; still needs outgoing spend feed | Does not natively itemize debit-card / check expenses unless paired with bank feed or Stripe Treasury. |
| **Square (Payments + Orders / Webhooks)** | Yes — signed webhooks + Payments/Refunds APIs | Incoming + refunds/fees; same outgoing limitation as Stripe | Native | High for collections | ~2.9% + $0.30 online (2.6% + $0.10 in-person) | Low for dues; needs outgoing spend feed | Same outgoing-expense gap as Stripe. |
| **Read-Only Bank Feed (e.g. Mercury API or Plaid Transactions)** | Yes — read-only bank transaction & settled balance API | **Both incoming AND outgoing** settled bank movements | Bank-level net amounts; card/ACH fees visible as line items | **Very high** — compares computed ledger directly against bank's reported settled balance | Mercury API: $0 (on eligible business bank account); Plaid: per-connection pricing (paid extra) | **Zero manual balancing** | Requires a dedicated HIVE checking/treasury account; Plaid adds paid subscription cost. |
| **Open Collective (Fiscal Host / Collective Ledger API)** | Yes — public/private GraphQL ledger API | **Both incoming dues/contributions AND itemized expense reimbursements** | Native (host fee + payment processor fee + refunds) | **Very high** — full transparent community pot model | Stripe fees + optional host fee (0% if self-hosted bank) | Very low — built for member expense submission & approval | Adds external platform account/UX for members submitting expenses. |

---

## Recommendation Pending Nat’s Decision

1. **Do not keep manual CashApp balancing** for 2027 if automated reconciliation is required.
2. **Smallest clean architecture** (zero paid middleware): a dedicated community account with a native read-only API (e.g. **Mercury read-only token** or **Stripe ACH + read-only bank feed**) feeding the read-only reconciliation engine already prototyped in [`hive-app/lib/honeyPotReconciliation.ts`](../lib/honeyPotReconciliation.ts).
3. **Decisions needed from Nat before any setup**:
   - Confirm whether **Tech HIVE** wants a Honey Pot in 2027 (in 2026 Tech had `honey_pot_enabled = false`; December year check-in revisits this).
   - Choose the verified provider for Legacy (and Tech, if enabled).
   - Confirm who holds the 2027 Treasurer role per HIVE (`VintageTreasurer` remains unconfirmed until approved).
