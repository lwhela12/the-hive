// Studio controls the 2027 menu. Existing records and native routes stay intact.
export const STUDIO_TOOLS = new Set([
  'home', 'calendar', 'wishes', 'boards', 'meetings', 'surveys', 'meeting-helper',
  'honey-pot', 'settings', 'feedback', 'admin',
]);

export function studioHomeView(view: unknown) {
  return view === 'calendar' || view === 'wishes' ? view : 'home';
}

export function studioRedirect(path: string) {
  if (path === '/hive-wide-boards') return '/board';
  if (['/', '/index', '/branches'].includes(path) ||
      /^\/(?:messages|members|profile|buzz|newsletter|hive-wide)(?:\/|$)/.test(path)) return '/hive';
  return null;
}

export const BOARD_NAMES = ['HIVE Approved', 'HIVE Help', 'General Discussion'] as const;
export type StudioBoardName = typeof BOARD_NAMES[number];

// Work with the stored branch categories as well as the single shared copy.
// Do not infer scope from the old board name, or move content between boards.
export function studioBoardName(name: string, kind?: string | null): StudioBoardName | null {
  const title = name.trim().replace(/\s+/g, ' ');
  if (kind === 'helper_log' && /^HIVE Help$/i.test(title)) return 'HIVE Help';
  if (kind && kind !== 'discussion') return null;
  if (/^HIVE Approved$/i.test(title)) return 'HIVE Approved';
  if (/^HIVE Help$/i.test(title)) return 'HIVE Help';
  if (/^(?:(?:HIVE[- ]Wide|OG|Legacy|Tech)(?: HIVE)? )?General Discussion$/i.test(title)) return 'General Discussion';
  return null;
}

type Board = { name: string; topic_kind?: string | null; status?: string | null; audience?: string | null;
  community_id: string; reach?: string | null };
export function studioBoardGroup(board: Board, branch: string | null | undefined) {
  if (!branch || !board?.name || (board.status && board.status !== 'active') || board.audience !== 'community') return null;
  if (board.reach !== 'all_hives' && (board.reach !== 'hive' || board.community_id !== branch)) return null;
  return studioBoardName(board.name, board.topic_kind);
}

// A matching page label alone cannot authorize a branch. Use only membership
// in the current signed-in session, including after switching communities.
export function studioDirectoryBranch(
  id: string | null, active: string | undefined, slot: string | undefined,
  memberships: readonly { community_id: string; community: { slug: string } }[],
) {
  if (!id || !active || active === 'wide' || active !== slot) return null;
  return memberships.some(m => m.community_id === id && m.community.slug === active) ? id : null;
}
