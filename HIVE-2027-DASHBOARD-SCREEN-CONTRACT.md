# HIVE 2027 dashboard screen contract

Prepared by Codex on Nat's behalf. Work in progress, not rollout approval.

- Question: What needs my attention in this HIVE? Title: Dashboard. Primary action: open a task.
- Team and Mine filter the same authorized canonical records. Board, List and Calendar show those same records in different arrangements. Calendar's undated section prevents tasks without a due date from disappearing; due dates are not social events.
- Loading, failed connection, task editing and verified persistence belong to the service-connected container and are not implemented by the presentation component. It must never mount with a fabricated empty task list when the service fails.
- Current component is not wired into the live app. Full-shell desktop, phone portrait and landscape inspection and real signed-in journeys remain required under the Build Standard.

November 23 isolated component fixture: headless, temporary browser profile at 1440x900, 390x844 and 844x390. A delayed HIVE A response did not replace HIVE B's data after a switch; a simulated service failure showed the error state rather than stale tasks. Calendar opened at all three sizes. The phone fixture was visually inspected. This used mock data and a standalone component, not the branded app shell, actual task service or real sign-in; it is not walkthrough or release proof.

Task-detail fixture, November 23: isolated headless phone-sized component test simulated an uncertain status update, retried the same operation ID, and observed a refresh only after a confirmed result. This does not test persistence across app reloads or the canonical service. Durable recovery and the full signed-in journey remain open.
