import type { VintageBoardKey, VintagePost } from './vintageBoardTypes';

/** Monthly HIVE Help threads read as a year; other posts remain newest first. */
export function orderVintagePosts(board: VintageBoardKey, posts: VintagePost[]): VintagePost[] {
  if (board !== 'help') return posts;
  return [...posts].sort((a, b) => {
    const monthA = a.help_month ?? 13;
    const monthB = b.help_month ?? 13;
    if (monthA !== monthB) return monthA - monthB;
    return b.created_at.localeCompare(a.created_at);
  });
}
