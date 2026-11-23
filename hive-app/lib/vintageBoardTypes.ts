export type VintageArea = 'legacy' | 'tech';
export type VintageBoardKey = 'help' | 'approved' | 'discussion';
export type VintageAudience = VintageArea | 'both';
export type VintageBoard = { id: string; vintage: number; board_key: VintageBoardKey };
export type VintagePost = { id: string; board_id: string; author_id: string; audience: VintageAudience; title: string; content: string; created_at: string; help_month?: number | null };
export type VintageReply = { id: string; post_id: string; parent_reply_id?: string | null; author_id: string; content: string; created_at: string };
export type VintageBoardContext = { vintage: number; area: VintageArea; key: VintageBoardKey };

export type VintageFile = { id: string; post_id: string; reply_id: string | null; uploader_id: string; object_key: string; filename: string; created_at: string };
