# HIVE 2027 — Build & Verification Worklog (`WORKLOG-2027.md`)

Date: **November 24, 2026**
Source snapshot baseline: `e2f7f32bdd30e2ee4d17bff34270edb85505b160` (`SOURCE-REVISION.txt`)
Scope: Isolated local 2027 build and verification using synthetic fixtures only. **Zero live services contacted** (no Vercel, GitHub, Drive, Supabase hosted consoles, Resend/mail, SMS, payment, or bank access; no rollout, pushes, live data reads/writes, spending, or access changes). **Live 2026 remains untouched.** **Approval prompts remain ON; paid extras remain OFF.**

---

## Executive Status Matrix (All 7 Punch-List Sections)

| Section | Local Isolated App & DB Status | Hosted / Live Status | Exact Blocker | Who Can Unblock |
|---|---|---|---|---|
| **1. Isolate 2027 before building on it** | **VERIFIED (Local)** | **BLOCKED (Hosted)** | Separate 2027 Supabase project, Vercel project, dedicated secrets/env vars, and staging domain not yet provisioned/authorized | Nat + Infrastructure/Release Operator |
| **2. Member journey & familiar navigation** | **VERIFIED (Local — Desktop 1440×900, Phone Portrait 390×844, Phone Landscape 844×390)** | **BLOCKED (Hosted)** | Needs hosted staging walkthrough with real signed-in identities once Gate A (hosted 2027 environment) is provisioned | Nat (visual & hosted walkthrough approval) |
| **3. Invitations, consent & January cutover** | **VERIFIED (Local DB + UI + Simulation)** | **BLOCKED (Hosted / Approval)** | Live invite creation/sending, December preview list/copy/time, January 1 welcome send, and Bumblebee Ball preview grants require explicit approval | Nat (recipients, copy, Pacific times, preview list) |
| **4. Boards, calendar & archive rules** | **VERIFIED (Local DB + UI + Guardrails)** | **BLOCKED (Hosted / Import Approval)** | Live 2026→2027 HIVE Approved carry-forward import (10 audited threads, 23 replies, private attachments) requires separate import authorization on hosted 2027 | Nat + Operator (after hosted 2027 storage/DB exist) |
| **5. Meetings & canonical tasks** | **VERIFIED (Local Synthetic DNA Adapter + E2E)** | **BLOCKED (Member DNA Integration)** | Real member-authorized DNA task service is not yet connected (`EXPO_PUBLIC_HIVE_DNA_ENABLED=false`, `EXPO_PUBLIC_HIVE_PLANET_LAUNCH=false`); owner-only Galaxy route is deliberately unused | Galaxy/DNA Service Owner + Nat approval |
| **6. Admin, Honey Pot & notifications** | **VERIFIED (Local Twilio SMS + Mercury Read-Only Honey Pot + Tech Treasurer UI/DB/Tests)** | **BLOCKED (Live Credentials Only)** | Live Twilio credentials/A2P 10DLC campaign, Laura’s Mercury read-only token + account ID, and hosted 2027 Supabase/Vercel deployment needed to turn live sending & live bank sync ON | Nat + Laura (Twilio secrets & Mercury read-only token) |
| **7. Release proof & approval gates** | **VERIFIED (Local Receipts & Decision Sheet Complete)** | **PARKED (Approval-Gated)** | No production deploy, alias/cutover, bulk migration, sharing change, spending, or live send without explicit sign-off. **Bumblebee Ball is a preview target, not cutover.** | Nat |

> **Honest completion note:** Every locally testable requirement across Sections 1–7 passed in isolated PostgreSQL, Node/TypeScript tests, and full-shell headless Chrome against the exported 2027 web bundle with synthetic fixtures. No hosted/live item is marked complete; local fixtures are never presented as live proof.

---

## Section-by-Section Implementation, Evidence & Blockers

### Section 1 — Isolate 2027 before building on it

**Implemented**
- Documented the complete separate 2027 hosted environment, credential/DB/storage/auth isolation, shared Legacy+Tech codebase model, feature-flag matrix, and 5-gate release layout in [`hive-app/docs/2027-ENVIRONMENT-AND-RELEASE-BOUNDARY.md`](hive-app/docs/2027-ENVIRONMENT-AND-RELEASE-BOUNDARY.md).
- Added centralized default-OFF launch/boundary config in [`hive-app/lib/hive2027Config.ts`](hive-app/lib/hive2027Config.ts) (`EXPO_PUBLIC_HIVE_DNA_ENABLED=false`, `EXPO_PUBLIC_HIVE_PLANET_LAUNCH=false`, `liveNotificationsEnabled=false`, `liveHoneyPotProviderEnabled=false`, and mutual exclusion preventing synthetic task adapter from running alongside live DNA).
- Fixed space-in-path handling (`fileURLToPath`) in [`hive-app/scripts/lint-tech-year-check-in.mjs`](hive-app/scripts/lint-tech-year-check-in.mjs) and [`hive-app/scripts/lint-check-in-kinds.mjs`](hive-app/scripts/lint-check-in-kinds.mjs) so the full 2026 lint suite runs cleanly in this workspace.
- Added automated boundary verification suite [`hive-app/scripts/test-2027-boundary-isolation.mjs`](hive-app/scripts/test-2027-boundary-isolation.mjs).

**Test Evidence (Isolated Local)**
- `npm run typecheck` (all 24 existing 2026 lints + `tsc --noEmit`): **PASS (exit 0)** — proves 2026 headers, routes, check-ins, boards, auth door, event scopes/continuity, and TypeScript remain intact.
- `python3 scripts/test-vintage-board-rls.py`: **PASS (exit 0)** — 70+ local PostgreSQL RLS assertions verifying vintage/HIVE isolation, private `hive-vintage-attachments` storage bucket, immediate revocation, and cross-HIVE denial.
- `python3 scripts/test-vintage-capacity.py`: **PASS (exit 0)** — Pacific year window enforcement, immutable seat history, and concurrent cap locking.
- `node scripts/test-2027-boundary-isolation.mjs`: **PASS (exit 0)** — 2026 preservation, default-OFF release flags, deep-link guards, signed-file bucket isolation, and `/annual-access` fail-closed routing.
- Browser E2E (`PASS [Browser 2]`): Legacy member opening `/board?communityId=<tech>&board=discussion` failed closed (`This HIVE is not available to your account`); `expired-2026` persona redirected fail-closed to `/annual-access`.

**Hosted vs Isolated & Exact Blocker**
- Verified locally with disposable PostgreSQL and isolated web bundle.
- **Blocker:** Provisioning separate 2027 hosted Supabase, Vercel project, secrets, and DNS/origin requires Nat's sign-off and operator execution.

---

### Section 2 — Build the member journey and familiar navigation

**Implemented**
- Updated [`hive-app/lib/navigation.ts`](hive-app/lib/navigation.ts) with vintage-scoped labels/emojis/visibility so 2027 gives each HIVE **Dashboard**, **Calendar**, **Things We Know**, and a **single Boards entry** (plus familiar Members, Meetings, Honey Pot, Profile, Settings, App Feedback, and **Admin** at the bottom for eligible admins) while hiding Clive, Messages, and The Buzz — leaving 2026 navigation untouched.
- Updated [`hive-app/components/navigation/PathFooter.tsx`](hive-app/components/navigation/PathFooter.tsx) so 2027 bottom breadcrumbs match the rail (`Legacy HIVE › Dashboard`, `Tech HIVE › Admin`, `Legacy HIVE › Calendar`).
- Updated [`hive-app/components/navigation/SideRail.tsx`](hive-app/components/navigation/SideRail.tsx) to wear the active HIVE seal (`hiveSeal(community?.slug ?? null)`) in 2027.
- Swept all 2027 screens to wear per-HIVE `AppHeader` branding (`tone="hive"` default: Legacy Honey `#BD9348` vs Tech Circuit Navy `#011F46`, zero black HIVE-Wide bleed) and prevented `wholeHive` from activating in 2027 mode in [`hive-app/app/_layout.tsx`](hive-app/app/_layout.tsx) and [`hive-app/app/(app)/_layout.tsx`](hive-app/app/(app)/_layout.tsx):
  - [`hive-app/components/vintage/VintageHome.tsx`](hive-app/components/vintage/VintageHome.tsx) (`Dashboard`)
  - [`hive-app/app/(app)/meeting-helper.tsx`](hive-app/app/(app)/meeting-helper.tsx) (`Calendar`)
  - [`hive-app/app/(app)/things-we-know.tsx`](hive-app/app/(app)/things-we-know.tsx) (`Things We Know`)
  - [`hive-app/app/(app)/board.tsx`](hive-app/app/(app)/board.tsx) (`Boards`)
  - [`hive-app/components/vintage/VintageMeetings.tsx`](hive-app/components/vintage/VintageMeetings.tsx) (`Meetings`)
  - [`hive-app/components/vintage/VintageMembers.tsx`](hive-app/components/vintage/VintageMembers.tsx) (`Members`)
  - [`hive-app/components/vintage/VintageAdminRoster.tsx`](hive-app/components/vintage/VintageAdminRoster.tsx) (`Admin`)
  - [`hive-app/app/(app)/vintage-event.tsx`](hive-app/app/(app)/vintage-event.tsx), [`hive-app/app/(app)/vintage-meeting-guide.tsx`](hive-app/app/(app)/vintage-meeting-guide.tsx), [`hive-app/app/(app)/vintage-profile.tsx`](hive-app/app/(app)/vintage-profile.tsx)
- Upgraded [`hive-app/app/(app)/things-we-know.tsx`](hive-app/app/(app)/things-we-know.tsx) to link to source **The HIVE Creed**, **Meeting resources & historical packets**, **HIVE Approved**, **Drive folders**, and **approved references** without copying external content.
- Swept member-facing dates and times across 2027 Dashboard, Task Calendar, Event Details, Meetings, Meeting Guide, Event Detail, and Packets to use shared human-readable helpers in `hive-app/lib/dateUtils.ts` (`Feb 5, 2027`, `Jan 14, 2027 · 5pm`, never raw ISO dates or 24h strings):
  - `TaskDashboard.tsx`, `TaskDetail.tsx`, `TaskCalendar.tsx`, `AnnualEventDetails.tsx`, `VintageMeetings.tsx`, `vintage-event.tsx`, `vintage-meeting-guide.tsx`, `VintageMeetingPackets.tsx`.
- Fixed web boot-splash arrival (`markAppArrived()`) on standalone 2027 entry routes (`annual-invite.tsx`, `annual-access.tsx`, `interest-2027.tsx`) caught during visual screenshot inspection.

**Test Evidence (Isolated Local Full-Shell Browser)**
- Exported real 2027 web bundle (`npx expo export --platform web --output-dir .expo-export/web-2027`) + `node scripts/verify-web-export.mjs .expo-export/web-2027`: **PASS** (`1 JavaScript file(s), 10 local asset references, 0 missing`).
- Full-shell headless Chrome E2E ([`hive-app/scripts/test-2027-browser-e2e.mjs`](hive-app/scripts/test-2027-browser-e2e.mjs) against [`hive-app/scripts/serve-2027-review.mjs`](hive-app/scripts/serve-2027-review.mjs)): **PASS (exit 0, 0 uncaught page errors)**:
  - Desktop `1440×900` Legacy Ordinary Member: Honey Gold header/rail (`rgb(189, 147, 72)`), `LEGACY HIVE / Dashboard`, Team/Mine + Board/List/Calendar + status mutation (`To do → In progress`), Calendar modal + Help link, Things We Know (Creed + Drive + references), Boards, Honey Pot, Meetings, no Admin/Clive/Buzz/HIVE-Wide.
  - Desktop `1440×900` Dual/Admin switching Legacy ↔ Tech: switches to Circuit Navy (`rgb(1, 31, 70)`), `TECH HIVE / Dashboard`, `TECH HIVE / Admin`, Tech tasks only, zero cross-bleed.
  - Phone Portrait `390×844` (`overflow=0px`) and Phone Landscape `844×390` (`overflow=0px`): visually inspected via captured PNG screenshots.
- Note on subagent tooling: the built-in `webview_browser` subagent reported `BLOCKED / BROWSER_PERCEPTION_UNAVAILABLE` (missing HUD/screenshot injection); verification was completed directly using isolated headless Chrome via CDP with visual inspection of all 8 PNG screenshots.

**Hosted vs Isolated & Exact Blocker**
- Verified locally with synthetic identities and local fixture RPC/task backend.
- **Blocker:** Real hosted walkthrough with real signed-in accounts waits on Gate A (hosted 2027 staging deployment).

---

### Section 3 — Invitations, consent, and the January cutover

**Implemented**
- Added database migration [`hive-app/supabase/migrations/20261128000000_hive_annual_renewal_consent.sql`](hive-app/supabase/migrations/20261128000000_hive_annual_renewal_consent.sql):
  - `hive_annual_renewal_profile_preview(p_token)`: read-only lookup of caller's own eligible prior-vintage fields per HIVE; never copies or activates anything.
  - `hive_decline_annual_invite(p_token)` + trigger `hive_fence_declined_annual_invite`: records decline, prevents later silent acceptance, creates zero 2027 membership, and leaves 2026 membership/profile completely untouched.
  - `hive_accept_annual_invite_with_choice(p_token, p_creed_hash, p_mode, p_selected_fields)`: enforces Creed agreement, allowlisted fields only (`introduction`, `focus`, `help_needed`, `ask_me_about`, `birthday_month_day`), idempotent retries, and copies ONLY explicitly checked fields when `carry_selected` is chosen (never copies by default; rejects `carry_selected` for new members).
- Updated [`hive-app/app/annual-invite.tsx`](hive-app/app/annual-invite.tsx) with the per-HIVE 3-way choice UI (`Join fresh`, `Join with selected profile details from 2026` with all checkboxes unchecked by default, and `Decline 2027 invitation` with confirmation) + Creed gate.
- Built [`hive-app/lib/annualCutoverPlanner.ts`](hive-app/lib/annualCutoverPlanner.ts) and [`hive-app/components/vintage/VintageCutoverPreview.tsx`](hive-app/components/vintage/VintageCutoverPreview.tsx) (mounted inside 2027 Admin) separating **December preview links (Bumblebee Ball preview)** and **January 1 welcome** from access activation, enforcing `accessChanges: 'none'`, `profileChanges: 'none'`, `liveDeliveryBlocked: true`, Legacy Dec 31 PT cutoff vs Tech rolling intake, and explicit approval decision sheet.

**Test Evidence (Isolated Local)**
- `python3 scripts/test-2027-renewal-and-cutover.py` (real disposable PostgreSQL): **PASS (exit 0)**:
  - Returning member carries forward ONLY selected fields (`introduction`, `birthday_month_day`); unselected stay blank; 2026 intact; ineligible fields rejected.
  - Declining returning member creates zero 2027 membership, blocks later acceptance, preserves 2026 intact.
  - New member joins fresh with zero copied profile data and cannot call `carry_selected`.
  - Dual member makes independent per-HIVE choices (carry-selected in Legacy, fresh in Tech).
  - 2026-only member retains 2026 intact with zero 2027 access.
  - Late member: Legacy closes strictly at `2027-01-01 00:00 America/Los_Angeles`; Tech stays open rolling throughout 2027.
- `node scripts/test-2027-cutover-planner.mjs`: **PASS (exit 0)** — cutoff parity, unapproved send refusal, December preview & January 1 welcome simulation decoupled from access activation.
- Browser E2E (`PASS [Browser 3]` & `PASS [Browser 4]`): visually verified returning-member 3-way consent screen and Admin cutover simulation (`Zero real emails sent; zero access changes`).

**Hosted vs Isolated & Exact Blocker**
- Verified locally with synthetic personas and simulated sends only.
- **Blocker:** Live invitation creation/delivery, Bumblebee Ball preview grants, and December/January email sends require Nat's approval of exact recipients, copy, Pacific times, and access-change confirmation.

---

### Section 4 — Boards, calendar, and archive rules

**Implemented**
- Updated [`hive-app/components/vintage/SharedBoards.tsx`](hive-app/components/vintage/SharedBoards.tsx):
  - Single Boards entry opens **HIVE Help**, **HIVE Approved**, and **Discussion** only (zero lessons, brag, or favorites boards).
  - Added plain search input (`Search <Board>…`, no mic/clip per house rule) filtering authorized posts by title, content, and audience.
  - Added explicit vintage label (`Legacy · 2027`, `Tech · 2027`, `Both HIVEs · 2027`) on posts and threads.
  - Enhanced HIVE Help monthly threads to display the monthly plan/theme (`hiveHelpThemeFor`), proposed-month marker, participation count + one-tap participation note shortcut, Legacy current focus + Tech adaptation, nested discussion, and photos (`VintageFiles`).
  - Clarified Discussion guidance ("Share wins, member updates, and general recommendations here").
- Preserved former-member bee placeholder (`🐝` + `Former HIVE member`), nested replies, archive state, and historical meeting packet access (`VintageMeetingPackets.tsx`).
- Added permanent guardrail test [`hive-app/scripts/test-2027-boards-and-removals.mjs`](hive-app/scripts/test-2027-boards-and-removals.mjs).

**Test Evidence (Isolated Local)**
- `node scripts/test-2027-boards-and-removals.mjs`: **PASS (exit 0)** — verifies single Boards entry, Help/Approved/Discussion only, 12 monthly themes, search, bee placeholder, and removal of Clive, Buzz/newsletter, HIVE-Wide landing, lessons/brag/favorites boards.
- `python3 scripts/test-vintage-board-rls.py`: **PASS (exit 0)** — verifies 12 seeded monthly Help threads, synthetic 2026→2027 HIVE Approved import preserving archive state, reply nesting, attachment metadata, recorded `share_scope`, former-member bee attribution, and HIVE-scoped historical meeting packets.
- Browser E2E (`PASS [Browser 1b]` & `PASS [Browser 1d]`): visually verified HIVE Approved bee placeholder on post & reply, Discussion search, Legacy/Tech audience isolation, and Calendar → HIVE Help discussion link.

**Hosted vs Isolated & Exact Blocker**
- Verified locally against synthetic data and disposable PostgreSQL.
- **Blocker:** Production 2026→2027 HIVE Approved carry-forward import (10 threads, 23 replies, private attachment byte verification) requires Nat's approval and hosted 2027 storage/DB provisioning (Gate C).

---

### Section 5 — Meetings and canonical tasks

**Implemented**
- Added stable member-scoped Edge Function route contract [`hive-app/supabase/functions/hive-vintage-tasks/index.ts`](hive-app/supabase/functions/hive-vintage-tasks/index.ts) (registered with `verify_jwt = false` in [`hive-app/supabase/config.toml`](hive-app/supabase/config.toml)) wrapping `createHiveTaskGateway` + `createHiveTaskHttp`. Fails closed (`503 unavailable`) while `HIVE_DNA_LIVE_ENABLED !== 'true'`; **never** forwards owner-only Galaxy credentials and **never** writes a second production task store.
- Added local synthetic canonical task adapter [`hive-app/supabase/functions/_shared/hiveSyntheticTaskProvider.mjs`](hive-app/supabase/functions/_shared/hiveSyntheticTaskProvider.mjs) implementing both the gateway provider contract (`list`, `read`, `change`) and pilot transfer writer contract (`create`, `read`) with per-HIVE project isolation, revision conflict (`409`), idempotent `operationId` retries, and `authorizeWrite` revocation fencing.
- Added consent-based transcript rehearsal engine [`hive-app/lib/meetingTranscriptRehearsal.ts`](hive-app/lib/meetingTranscriptRehearsal.ts) and UI component [`hive-app/components/vintage/VintageTranscriptReview.tsx`](hive-app/components/vintage/VintageTranscriptReview.tsx) wired into [`hive-app/app/(app)/vintage-meeting-guide.tsx`](hive-app/app/(app)/vintage-meeting-guide.tsx):
  - **Legacy HIVE:** Consent-based Otter rehearsal fixture with 3 distinct speakers, mandatory recording consent check, mandatory speaker-to-member verification gate before assignment, fictional assigned action, zero real notifications.
  - **Tech HIVE:** Authorized Google Meet artifact fixture with speaker verification gate before assignment.
- Added end-to-end automated proof [`hive-app/scripts/test-2027-meeting-to-dashboard-e2e.mjs`](hive-app/scripts/test-2027-meeting-to-dashboard-e2e.mjs).

**Test Evidence (Isolated Local)**
- `node scripts/test-2027-meeting-to-dashboard-e2e.mjs`: **PASS (exit 0)**:
  - Rejects missing recording consent and unverified speaker names.
  - Proves Legacy Otter rehearsal → speaker verification → reviewed action → `transferReviewedMeetingAction` → synthetic canonical DNA adapter → Legacy HIVE Dashboard (Team + Mine), absent from Tech.
  - Proves Tech authorized Google Meet artifact → speaker verification → reviewed action → synthetic canonical DNA adapter → Tech HIVE Dashboard, absent from Legacy.
  - Verifies ordinary member, dual member, expired/revoked access (`403`), idempotent retry (`operationId`), and concurrent same-task edits (`409 conflict` → refresh → `200 ok`), with **0 real notifications**.
- Existing task/pilot suites (`test-hive-task-integration.mjs`, `test-hive-task-http.mjs`, `test-hive-task-gateway.mjs`, `test-meeting-pilot-transfer.mjs`): **ALL PASS (exit 0)**.
- Browser E2E (`PASS [Browser 1a]` & `PASS [Browser 1f]`): verified Dashboard task edit via `/functions/v1/hive-vintage-tasks` and Otter speaker-verification block → confirm → success flow in live UI.

**Hosted vs Isolated & Exact Blocker**
- Verified locally with synthetic canonical DNA adapter only.
- **Blocker:** Real member-authorized DNA task service integration is not built/authorized on Galaxy yet. `EXPO_PUBLIC_HIVE_DNA_ENABLED` and `EXPO_PUBLIC_HIVE_PLANET_LAUNCH` remain **OFF** pending signed-in integration proof.

---

### Section 6 — Admin, Honey Pot, and notifications

**Implemented**
- Upgraded [`hive-app/components/vintage/VintageAdminRoster.tsx`](hive-app/components/vintage/VintageAdminRoster.tsx) to show active HIVE name + 2027 vintage, approved/pending counts, scoped `Admin` / `Treasurer` / `Member` roles, and embedded `VintageCutoverPreview` (now tailored for **Tech HIVE December meeting early-access rollout** while Legacy stays on December Bumblebee Ball preview + January 1 start).
- Built the complete **Twilio SMS** foundation for HIVE 2027 (and reusable across Nat Galaxy planets):
  - Migration [`hive-app/supabase/migrations/20261129000000_hive_annual_sms_twilio.sql`](hive-app/supabase/migrations/20261129000000_hive_annual_sms_twilio.sql): `hive_member_sms_enrollments` with strict RLS, E.164 validation, explicit consent tracking, `hive_resolve_verified_sms_contact`, `hive_claim_board_sms_batch`, `hive_record_verified_board_sms_sent`, and `hive_record_inbound_sms_keyword` (immediate `STOP` opt-out + disabling 2027 `sms_enabled`).
  - Shared provider/worker/webhook modules: `annualTwilioBoardProvider.mjs`, `annualVerifiedSms.mjs`, `annualBoardSmsWorker.mjs`, `annualBoardSmsEvent.mjs` (HMAC-SHA1 `X-Twilio-Signature` verification + `StatusCallback` + inbound `STOP`/`START`/`HELP` TwiML).
  - Fail-closed Edge Functions registered in `supabase/config.toml`: `annual-board-sms-worker/index.ts` and `annual-board-sms-event/index.ts`.
  - Upgraded [`hive-app/components/vintage/VintageNotificationSettings.tsx`](hive-app/components/vintage/VintageNotificationSettings.tsx) with HIVE-branded Mobile Number & SMS Consent enrollment, status badge, opt-out button, per-activity Email/Text switches, and live sample SMS preview.
- Built the **read-only Mercury Honey Pot** provider adapter & Tech HIVE Treasurer integration:
  - `honeyPotMercuryProvider.mjs` + fail-closed Edge Function `hive-honey-pot-sync/index.ts` (per-HIVE read-only Mercury API token + account ID feeding `reconcileHoneyPotFeed`).
  - Upgraded [`hive-app/components/vintage/VintageHoneyPotPrototype.tsx`](hive-app/components/vintage/VintageHoneyPotPrototype.tsx) to wear per-HIVE branding (Circuit Navy for Tech HIVE / Honey Gold for Legacy HIVE), display the active 2027 Treasurer badge (e.g., Laura for Tech HIVE), and show Mercury read-only feed readiness with zero manual entry.
  - Added go-live checklist [`hive-app/docs/2027-SMS-TWILIO-SETUP.md`](hive-app/docs/2027-SMS-TWILIO-SETUP.md) + provider comparison [`hive-app/docs/2027-HONEY-POT-PROVIDER-COMPARISON.md`](hive-app/docs/2027-HONEY-POT-PROVIDER-COMPARISON.md).
- Added comprehensive Section 6 tests: `test-2027-twilio-sms.mjs`, `test-2027-sms-db.py`, `test-2027-honey-pot-reconciliation.mjs`, and `test-2027-notifications-non-delivering.mjs`.

**Test Evidence (Isolated Local)**
- `node scripts/test-2027-twilio-sms.mjs`: **PASS (exit 0)** — Twilio REST provider, HMAC-SHA1 `X-Twilio-Signature` StatusCallback + forged-signature rejection + inbound `STOP` TwiML, SMS worker DB fence, and Mercury Honey Pot read-only normalizer/provider.
- `python3 scripts/test-2027-sms-db.py`: **PASS (exit 0)** — real disposable PostgreSQL test verifying migration, RLS isolation, E.164 & consent checks, OTP verification gate, SMS outbox claiming, Twilio SID conflict fence, and inbound `STOP`/`START` handling.
- `node scripts/test-2027-honey-pot-reconciliation.mjs` & `node scripts/test-2027-notifications-non-delivering.mjs`: **PASS (exit 0)**.
- Browser E2E (`PASS [Browser 1e]` & `PASS [Browser 4]`): visually verified Tech HIVE Honey Pot (`Treasurer: Laura (Tech Treasurer)` + Mercury read-only card + `$165.70` reconciliation), Tech HIVE Settings Twilio SMS enrollment + sample SMS preview, and Tech Admin December early-access simulation.

**Hosted vs Isolated & Exact Blocker**
- Verified locally with disposable PostgreSQL, synthetic feeds, and non-delivering test stubs.
- **Blocker (credentials only):** Provisioning hosted 2027 Supabase/Vercel, adding Twilio credentials + A2P 10DLC campaign approval, and adding Laura's Mercury read-only API token + account ID.

---

### Section 7 — Release proof, approval gates & concrete decisions for Nat

**Standing Guardrails Honored**
- Live 2026 app, database, public site, and 2026 lints/workflows remain **untouched and passing**.
- **No** actual invitations, bulk profile copy, sharing changes, role changes, provider enrollments, spending, production deploys, or DNS/alias cutovers were performed.
- **The Bumblebee Ball is treated strictly as a December preview target, not the January 1 cutover.**
- Launch flags (`EXPO_PUBLIC_HIVE_DNA_ENABLED`, `EXPO_PUBLIC_HIVE_PLANET_LAUNCH`, live mail/SMS/Honey Pot) remain **OFF**.

**Concrete Decisions Needed from Nat Before Proceeding to Hosted / Live Gates**

1. **Hosted 2027 Environment (Gate A):** Approve provisioning a dedicated 2027 Supabase project, separate Vercel project, and preview HTTPS domain (leaving `app.the-hive.app` untouched on 2026).
2. **Bumblebee Ball December Preview vs January 1 Cutover (Gates B & E):**
   - Approve exact recipient list, copy, and Pacific send time for December preview links (Legacy & Tech separately) and confirm who receives time-bounded December preview grants (`hive_vintage_preview_grants`).
   - Approve exact recipient list, copy, and Pacific send time for the January 1 welcome message (separate from access start).
3. **HIVE Approved Carry-Forward Import (Gate C):** Authorize running the idempotent 2026→2027 import of the 10 audited HIVE Approved threads (7 active, 3 archived) with bee placeholders for former members and verified private attachment copies into hosted 2027.
4. **Admin & Treasurer Roles (Gate D):** Confirm final 2027 Admin and Treasurer assignments separately for Legacy HIVE and Tech HIVE.
5. **Honey Pot Provider & Tech Honey Pot (Gate D):**
   - Confirm whether Tech HIVE wants a 2027 Honey Pot.
   - Choose the verified provider feed for automated reconciliation (see `hive-app/docs/2027-HONEY-POT-PROVIDER-COMPARISON.md`) before any account/API setup.
6. **Member-Authorized DNA Task Service (Gate D):** Approve building/connecting the member-scoped DNA backend endpoint (never reusing owner-only Galaxy credentials) before enabling `EXPO_PUBLIC_HIVE_DNA_ENABLED`.
7. **Notifications & Tech WhatsApp (Gate D):**
   - Approve email/SMS provider configuration before activating live board/meeting/task reminders.
   - Confirm whether **Tech WhatsApp** is still relevant for 2027 or should be left out/linked only as an external reference in Things We Know.
