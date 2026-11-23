# HIVE Approved transition audit

Prepared by Codex on Nat's behalf, November 23, 2026. Read-only inspection of HIVE's existing project; no production data was changed.

The existing active HIVE Approved category is `9654edce-d0dc-4ee8-a010-b7873361d2ff`, with `all_hives` reach. It contains 10 threads: seven active and three archived. Its 23 replies are recorded with `share_scope = hive`, including three nested replies and six replies with attachments (19 replies, two nested, five with attachments in active threads). All ten threads have `visibility = all_hives`.

The current 2027 foundation's post/reply model does not yet preserve the source's reply scope, nesting, attachments, or archive status. Copying these records as plain shared posts/replies would lose information and could broaden access. Do not run a production import until a tested mapping preserves each applicable scope, source identity, attachments, nesting and archived state. Inspect effective source policies and storage access before choosing how a hive-scoped reply is displayed in the 2027 vintage. Archived material must remain archived. Use source IDs for repeatable imports, preserve the original records, and verify counts and attachments with authorized synthetic identities.

The separate local rollover helper currently covers only the new data model and is not an import from the existing 2026 board. It must be upgraded to carry all supported metadata and scope before being considered complete.

Follow-up, November 23: the live SELECT policy for replies on a shared HIVE-Wide post allows any current HIVE member to read those replies even when the reply's stored `share_scope` is `hive`. The stored value alone therefore does not prove that those replies were private within the source board. The live attachments bucket SELECT policy is based on current community membership rather than vintage or a particular board. Preserve the recorded scope and independently verify effective access and file paths; do not infer file visibility from the reply field alone.

The local new-model rollover now retains archive markers, nested reply relationships and attachment metadata in synthetic tests. Actual 2026 import, per-attachment access, and the security boundary for 2027 still require implementation and verification.
