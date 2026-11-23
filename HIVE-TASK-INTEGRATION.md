# HIVE 2027 task integration boundary

Prepared by Codex on Nat's behalf. Source checked November 23, 2026: the Galaxy task endpoint in the `nat-galaxy-functional-20261122` worktree and HIVE's current action-item hooks. This is an implementation note, not proof of a running integration.

The Galaxy `/api/galaxy/tasks` route currently requires a confirmed Galaxy session belonging to the owner. It rejects other identities before task reads and writes. HIVE's existing meeting action items live in its own `action_items` table. The current code does not establish that those records are the canonical DNA tasks. Calling the owner-only Galaxy endpoint from every HIVE member or copying action items into a separate dashboard would not satisfy the shared same-task requirement.

Required next connection:

1. Establish the current canonical Galaxy/DNA task service and stable HIVE project identifiers against the actual live deployment, not just this older local worktree.
2. Add a server-verified HIVE member and vintage authorization boundary to a project-scoped feed and mutation API. Never forward an owner session, service key, or broad owner projection to members. The service must recheck permission at read and write time, and direct links must apply the same policy.
3. Use the canonical immutable task ID, revision and operation ID throughout HIVE. Keep task owner, due-date kind, state, checklists and source meeting link on the same record. Mine is a view filter; Team contains only records the viewer is authorized to see.
4. Pilot a synthetic meeting action through the real meeting-ingestion path, DNA and the HIVE dashboard; edit it in each allowed interface and verify the same record, conflict handling, idempotency and denial for another vintage. Do not send member notifications during a fixture test.
5. Verify ordinary HIVE members, dual members, former members and Nat's own cross-project view independently; preserve existing 2026 behavior. The new board work does not implement this dashboard or imply this proof.

Live deployment check, November 23: Vercel reports the private Galaxy domain is assigned to deployment `dpl_6abDK39QaPYqvG7zu2bmzEbpp2oi`. Its complete listed source tree does not include `api/galaxy/tasks.mjs` or `server/dna-task-route.mjs`; its `server/board.mjs` hash differs from the local worktree. A newer READY production-target deployment contains the same owner-only task route as the local checkout, but has no aliases. Therefore the local route is evidence of candidate behavior, not evidence that this task endpoint is live at the private domain. Do not assume either a production task API or HIVE team access is available. Signed-in live behavior remains unverified.


Further contract check, November 23: the candidate Galaxy task-details endpoint is not a complete HIVE task API. It accepts a task ID for individual reads, but does not provide the member-scoped Team/Mine list. Its supported mutations cover focus, dates, and checklist items; they do not change the canonical task's status, title, or owner. Its owner field is free text rather than a verified HIVE member identity. The existing endpoint therefore cannot by itself power the requested board, complete a task, or reliably implement Mine. A production solution must add an authorized project-scoped list and explicit canonical status/assignment mutations, including stable member mapping and conflict handling, before wiring the dashboard. Do not represent a local view filter or separate HIVE action item as synchronized completion.
