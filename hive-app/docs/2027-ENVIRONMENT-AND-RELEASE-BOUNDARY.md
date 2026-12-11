# HIVE 2027 — Environment Isolation & Release Layout

Status: **Local design & isolated verification complete; NO hosted provisioning, remote fork, deployment, or DNS/alias changes executed.**
Source revision baseline: `e2f7f32bdd30e2ee4d17bff34270edb85505b160`

---

## 1. Hard Separation from Live 2026

2026 HIVE (`app.the-hive.app`) remains untouched and live throughout all 2027 preview and preparation work.

| Layer | Live 2026 (Untouched) | Isolated 2027 (Dedicated) | Boundary Rule |
|---|---|---|---|
| **Web Hosting (Vercel)** | Existing `the-hive` project → `app.the-hive.app` | Separate 2027 Vercel project → preview/staging origin (e.g., `2027-preview` domain, TBD by Nat) | Never deploy 2027 env vars to the 2026 Vercel project or alias `app.the-hive.app` before explicit cutover authorization. |
| **Database (Supabase)** | Existing 2026 Postgres project | Dedicated 2027 Supabase project with separate DB password, separate `anon` key, separate `service_role` key, and separate JWT signing secret/JWKS | Zero shared database credentials; 2026 `community_memberships` does NOT grant 2027 access. |
| **Auth & Sessions** | 2026 Supabase Auth issuer + JWTs | Separate 2027 Auth issuer (or explicit annual membership gate `hive_vintage_memberships` with `vintage = 2027`) | Stale 2026 sessions cannot satisfy `hive_private.has_active_vintage(community_id, 2027)` or `hive_vintage_my_memberships(2027)`. |
| **Storage Buckets** | `avatars`, `attachments`, `meeting-recordings` (2026 policies) | Dedicated private buckets: `hive-vintage-attachments`, private annual avatars (`20261124130000_hive_private_annual_avatars.sql`) | Every 2027 file is keyed under `<post_id>/<uploader_id>/<uuid>`, signed for 60s only after server-verified `requirePost()` + RLS check; never shares 2026 `attachments` paths. |
| **Edge Functions & Secrets** | Existing 2026 functions & secrets | Separate 2027 function deployments with dedicated secrets (`SUPABASE_SERVICE_ROLE_KEY`, non-delivering mail/SMS stubs until approved, dedicated Turnstile secret if intake opens) | Owner-only Galaxy credentials are NEVER stored in or forwarded by 2027 edge functions. |
| **Public Site (`site/`)** | `hive-public` (`the-hive.app`) | Untouched until explicit public-site cutover approval | No waitlist/newsletter/public-site mutations. |

---

## 2. Shared 2027 Codebase: Legacy HIVE & Tech HIVE Planets

Legacy HIVE and Tech HIVE run from the **same 2027 codebase** (`hive-app/` built with `EXPO_PUBLIC_HIVE_VINTAGE=2027`), with strict runtime isolation per HIVE:

- **Distinct identities & routes**:
  - Each HIVE has its own `community_id`, `hive_vintage_config(community_id, 2027)`, `hive_vintage_memberships`, `hive_vintage_administrators`, and `hive_vintage_treasurers`.
  - Server-side RPC `hive_vintage_selected_area(2027, community_id)` maps the selected community to `'legacy'` or `'tech'` only when the caller holds an active (or valid prelaunch preview) 2027 membership.
  - Deep links carrying `?communityId=<id>` validate membership before rendering (`useVintageLinkedCommunity`, `VintageBoardsRoute`); unauthorized or revoked links fail closed without switching or leaking data.
- **Distinct branding (no cross-bleed)**:
  - **Legacy HIVE**: Honey `#BD9348` / Ink `#313130` (warm daylight cream `#F6F4E5`).
  - **Tech HIVE**: Deep Space Slate `#223042` / Space-Gray Slate `#3E4A5A` / Brushed Steel `#586C82` + Antique Honey `#C99E49`.
  - No separate HIVE-Wide landing page in 2027; each planet renders its own `AppHeader` (`tone="hive"`) wearing its own colour and name, plus the shared `SideRail` listing only the member's active 2027 HIVEs.
- **Shared boards with audience isolation**:
  - One `Boards` entry opens **HIVE Help**, **HIVE Approved**, and **Discussion**.
  - `hive_vintage_board_posts.audience` (`'legacy' | 'tech' | 'both'`) is enforced at the Postgres RLS layer (`hive_private.can_read_vintage_post`) AND narrowed by the currently selected planet (including for dual members).
- **Removed 2026-only surfaces in 2027**:
  - No Clive, no separate HIVE-Wide landing, no The Buzz / newsletter revival, no new lessons board, no separate brag or favorites boards.

---

## 3. Feature Flags & Default-OFF Safety Gates

Defined centrally in [`hive-app/lib/hive2027Config.ts`](../lib/hive2027Config.ts):

| Environment Variable | 2026 Build | 2027 Local Review | 2027 Hosted Staging (Initial) | Live Production Cutover |
|---|---|---|---|---|
| `EXPO_PUBLIC_HIVE_VINTAGE` | *(unset)* | `'2027'` | `'2027'` | `'2027'` (after approval) |
| `EXPO_PUBLIC_HIVE_2027_APP_URL` | *(unset)* | `https://fixture.invalid/` | Dedicated 2027 staging HTTPS origin | Approved 2027 HTTPS origin |
| `EXPO_PUBLIC_HIVE_DNA_ENABLED` | `false` | `false` | `false` (until signed-in member DNA integration proof) | Requires signed-in proof + approval |
| `EXPO_PUBLIC_HIVE_PLANET_LAUNCH` | `false` | `false` | `false` (Bumblebee Ball is preview only) | Requires explicit cutover approval |
| `EXPO_PUBLIC_HIVE_SYNTHETIC_TASKS` | `false` | `'true'` (local harness only) | `false` (forbidden in hosted) | `false` |
| `EXPO_PUBLIC_HIVE_2027_INTEREST_ENABLED` | `false` | `'true'` (with mock Turnstile) | `false` until rate limits + Turnstile approved | Separate approval |
| Live email / SMS / Honey Pot provider | N/A | **OFF (simulated only)** | **OFF (simulated only)** | Separate approval per provider |

---

## 4. Release Layout & Approval Gates (Before Any Remote Action)

1. **Gate A — Hosted 2027 Infrastructure Provisioning** *(Blocked pending Nat/operator approval)*:
   - Create separate 2027 Supabase project + Vercel project + dedicated env vars.
   - Apply `20261123*`–`20261128*` migrations to the fresh 2027 database (never touch 2026 DB).
   - Seed `hive_vintage_config` (Legacy cap + Tech rolling null cap) and `hive_vintage_board_groups` via `hive_private.provision_vintage_2027`.
2. **Gate B — Bumblebee Ball Preview (December)** *(Preview target, NOT cutover)*:
   - Issue explicit preview grants (`hive_vintage_preview_grants`, time-bounded before `2027-01-01 00:00 America/Los_Angeles`) ONLY for approved preview participants.
   - December link/preview emails remain simulated until Nat approves exact recipient list, copy, send time, and confirms zero unintended access grants.
3. **Gate C — HIVE Approved Carry-Forward Import** *(Blocked pending Nat approval)*:
   - Run idempotent carry-forward of the 10 audited HIVE Approved threads (`HIVE-APPROVED-TRANSITION-AUDIT.md`), preserving archived state (3 archived, 7 active), nesting, recorded `share_scope`, bee placeholders for former members, and verified byte-for-byte private attachment copies.
4. **Gate D — External Integrations** *(Each independently approval-gated)*:
   - Member-authorized DNA task service (replace synthetic adapter; flip `EXPO_PUBLIC_HIVE_DNA_ENABLED` only after signed-in proof).
   - Honey Pot verified provider feed & treasurer/admin role confirmation.
   - Email/SMS delivery provider activation (opt-in verified contacts only).
   - Tech WhatsApp decision (if still relevant).
5. **Gate E — January 1, 2027 Cutover** *(Separate authorization required)*:
   - Regular `hive_vintage_memberships` `starts_at` (`2027-01-01 00:00 America/Los_Angeles`) activates accepted memberships automatically without bulk-copying 2026 profiles or altering live 2026 archive data.
   - January 1 welcome send occurs separately from access activation, only after Nat approves recipients, copy, and timing.
