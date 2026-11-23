# 2027 HIVE access: baseline and required proof

Written by Codex on Nat's behalf. Local audit of commit db438c4; not a live access certification.

The existing `community_memberships` table has one row per community/user and no vintage or activation window (migration 004). `is_community_member` tests only community and user (migration 005). `member_meetings` uses that predicate (migration 275). Consequently the checked-in policy alone does not establish annual cutoff or 2027 membership. Community membership must not be mistaken for vintage entitlement.

The desired 2027 behavior requires Legacy and Tech memberships scoped independently to a vintage; a ten-member Legacy cap; Tech enrollment throughout the year; explicit profile carry-forward only for consecutive vintages; archived historical records; and no continuing access merely because HIVE Approved recommendations carry forward. The precise 2026/2027 cutover, invitation and acceptance rules must follow the existing DNA rollover work and current live doctrine rather than being inferred from screen labels.

Before integrating or enabling a 2027 release:

1. Inventory the current production schema, effective RLS, storage policies, Drive grants, membership and invitation flows, and all clients of membership predicates. Include owner/admin exceptions and cross-HIVE shared boards.
2. Design and test vintage membership and a Pacific-time cutoff in isolation. Avoid globally changing the existing helper while 2026 remains live. Cover simultaneous admissions at the Legacy cap, separate Tech membership, late acceptance of timely Legacy applications, revocation and a returning member after a gap.
3. Apply access rules to every 2027 data path, including search, activity, direct URLs, meeting records, file downloads, notifications and assistant access. HIVE Approved carries recommendations, not access rights.
4. Verify application and connected Drive revocation independently; failed removals need visible remediation. Current team meeting access is subject to the user's project meeting filing rule; reconcile vintage boundaries with that rule before changing permissions.
5. Rehearse with synthetic Legacy-only, Tech-only, dual, former, future and nonmember identities. Test negative access through direct links as well as navigation. Keep 2026 stable and do not claim launch readiness on local tests.

No migration or permission change has been applied. This is a starting audit, not the complete 2027 implementation.
