# HIVE 2027 & Nat Galaxy — Twilio Texting & Tech HIVE Honey Pot Go-Live Guide

Everything on the code, database, webhook, and UI side is built and verified locally. Because live accounts require Nat's / Laura's own credentials and carrier/bank verification, those live keys stay out of the repo and every live endpoint fails closed (`503`) until you paste the environment variables below into your hosted 2027 Supabase project.

---

## 1. Twilio Texting (One Backbone for HIVE + All Nat Galaxy Planets)

**Why Twilio is the best fiduciary + ease-of-use pick:**
- **One account, one phone number, one Messaging Service** can power HIVE (Legacy + Tech) and every other Nat Galaxy planet with clean per-app prefixes (`HIVE:`, `WPC:`, etc.).
- **Typical small-group cost:** ~$1.15/month for a local 10-digit number + ~$0.0079 per US SMS segment (~$2–$5/month total for a small community), plus a one-time US A2P 10DLC low-volume brand/campaign registration (~$4–$19 depending on sole-proprietor vs LLC/EIN).
- **Compliance is already built in:**
  - Members explicitly enroll their mobile number and check SMS consent in **Settings → Email and text reminders** (`hive_member_sms_enrollments`).
  - Replying **STOP** (or `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`) hits `annual-board-sms-event`, verifies `X-Twilio-Signature`, marks `opted_out_at`, and turns off all 2027 SMS toggles immediately.
  - Replying **START** re-enables a previously verified number; **HELP** sends settings instructions.

### What to do in Twilio Console (~15 minutes, then wait 1–5 business days for US carrier A2P approval)
1. Create (or reuse) your Twilio account and buy **1 local US SMS-capable phone number** (e.g. a 702 number).
2. Create **1 Messaging Service** (`MG...`) and add that phone number to its Sender Pool.
3. Under **Regulatory Compliance → A2P 10DLC**, register a **Low-Volume Mixed** campaign for Nat Galaxy / HIVE member reminders (use the exact opt-in copy shown in Settings).
4. In the Messaging Service **Integration** settings, set the **Incoming Messages webhook (POST)** to:
   ```
   https://<your-2027-supabase-ref>.supabase.co/functions/v1/annual-board-sms-event
   ```
5. Add these secrets to your **hosted 2027 Supabase project** (never the 2026 project):
   ```bash
   TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   TWILIO_MESSAGING_SERVICE_SID=MGxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   HIVE_2027_APP_ORIGIN=https://<your-2027-domain>
   HIVE_BOARD_SMS_WEBHOOK_URL=https://<your-2027-supabase-ref>.supabase.co/functions/v1/annual-board-sms-event
   HIVE_BOARD_SMS_EVENTS_ENABLED=true
   HIVE_BOARD_SMS_WORKER_ENABLED=true
   ```
6. Deploy the two Edge Functions to the 2027 project (`supabase functions deploy annual-board-sms-event annual-board-sms-worker`) and schedule a lightweight cron POST to `annual-board-sms-worker` with the secret key.

---

## 2. Tech HIVE 2027 Honey Pot & Treasurer Setup (For Laura — Ready for December Meeting)

**Recommended zero-manual-balancing setup to send Laura:**
1. **Open a dedicated Tech HIVE checking account on Mercury** (`mercury.com`, $0/month, no monthly minimums, no Plaid middleware fee).
   - **Why:** Mercury provides a native **Read-Only API Token** so HIVE reads incoming dues, outgoing expenses, fees, and the exact settled balance automatically. Laura never types a single entry or reconciles by hand.
   - *(Optional)* If Tech HIVE members want to pay dues by credit card or Apple Pay instead of fee-free ACH/Zelle, connect **Stripe Payment Links** depositing directly into that Mercury account — the Mercury feed still captures every settled payout automatically.
   - *(Alternative if Laura prefers not to open a bank account yet)* **Open Collective** also gives a read-only GraphQL ledger API for both dues and expense reimbursements.
2. **Generate a Read-Only API Token in Mercury:**
   - Mercury Dashboard → **Settings → API Tokens → Create Token → Read-Only** (never Read-Write).
   - Copy the **Token** and the Tech HIVE checking **Account ID**.
3. **Add the 3 secrets to hosted 2027 Supabase:**
   ```bash
   MERCURY_TECH_HIVE_READONLY_TOKEN=secret-token:...
   MERCURY_TECH_HIVE_ACCOUNT_ID=<mercury-account-uuid>
   HIVE_HONEY_POT_LIVE_ENABLED=true
   ```
4. **Assign Laura as 2027 Tech HIVE Treasurer in-app:**
   - Open **Tech HIVE → Admin → 2027 Treasurer** and choose **Laura**.
   - Her `Treasurer` badge immediately appears on the Tech HIVE roster and at the top of the **Tech HIVE Honey Pot** screen.

---

## 3. Tech HIVE December Meeting Early-Access Rollout (While Legacy Starts Jan 1)

- **OG HIVE / Legacy HIVE:** No December meeting; Legacy HIVE 2027 stays on **December Bumblebee Ball preview** + **January 1, 2027** official start.
- **Tech HIVE:** Continuing straight through December — grant Tech HIVE members a December `hive_vintage_preview_grants` window (through `2027-01-01 08:00:00Z`) so the whole Tech HIVE group can use the 2027 app, Honey Pot, and texting live at the December meeting while Legacy stays cleanly fenced until January 1.
