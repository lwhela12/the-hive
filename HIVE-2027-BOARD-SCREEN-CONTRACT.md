# HIVE 2027 shared boards: screen contract

Prepared by Codex on Nat's behalf; implementation in progress.

- Board list: Which shared board do I want? Title: Boards. Primary action: open HIVE Help, HIVE Approved, or Discussion. Show the current HIVE and vintage in the existing navigation context.
- Board: What is happening here? Title: the selected board name. Primary action: open a thread or start a post. Each post shows its Legacy, Tech, or both audience.
- Thread: What was shared and how do I respond? Title: the thread title. Primary action: reply. Keep its audience visible.
- Composer: What do I want to share and with whom? Primary action: post after selecting the audience. Preserve text when a request fails; indicate saving, success, and errors.

The Legacy and Tech entry points resolve the same shared board records. The current area narrows the visible audience, including for dual members. Database policies remain the authority. Historical HIVE Approved recommendations and former-member bee attribution require their own secured carry-forward implementation before this is complete. HIVE Help month links, event links, photos, editing, search, moderation, and deep links also remain to be connected.

Design gate: use the live Build Standard, existing HIVE brand and side rail; test desktop, phone portrait and landscape in an isolated browser, with real signed-in journeys. This contract is not visual or release approval.

November 23 isolated fixture check: the actual `SharedBoards` component rendered and opened a synthetic board and thread at 1440×900, 390×844 and 844×390 without a browser page error. This was a headless temporary browser profile; no personal browser was attached. The service, avatar, edit icon and file components were substituted with fixtures, and the full app navigation and live database were not present. The screen needs a branded full-shell review and real signed-in interaction checks; this is not a walkthrough or release pass.

Additional isolated fixture interaction check, November 23: at desktop, phone portrait and phone landscape sizes, a synthetic reply and post edit each produced their visible success confirmation; the page had no document-level horizontal overflow. The service and several controls were mocked, so these checks do not prove server persistence, file behavior, full-shell layout or release readiness.

November 23 threaded-reply fixture: a temporary headless browser at desktop, phone portrait and phone landscape sizes selected a comment, posted a synthetic nested reply, and verified the reply appeared beneath and indented from its parent. Data services and file controls were mocked; this does not prove real persistence, full-shell layout or signed-in access.
