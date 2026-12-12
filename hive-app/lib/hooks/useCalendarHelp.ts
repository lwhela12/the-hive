import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { calendarHelp, type CalendarPost } from '../calendarHelp';

// The member, year and meeting calendars share one bounded, title-only read.
// Never query member replies, applicants or private notes for a calendar.
export function useCalendarHelp(member?: string | null, community?: string | null, enabled = true) {
  const query = useQuery({
    queryKey: ['hive-calendar-help', member, community],
    enabled: Boolean(enabled && community && member),
    staleTime: 60_000,
    queryFn: async () => {
      const board = await supabase.from('board_categories')
        .select('id,created_by,community:communities!inner(slug)')
        .eq('community.slug', 'default').eq('name', 'HIVE Help').eq('topic_kind', 'helper_log')
        .eq('reach', 'all_hives').eq('status', 'active').order('created_at', { ascending: false })
        .limit(1).maybeSingle();
      if (board.error) throw board.error;
      if (!board.data?.created_by) return null;
      const posts = await supabase.from('board_posts')
        .select('title,created_at').eq('category_id', board.data.id).eq('author_id', board.data.created_by)
        .in('visibility', ['all_hives', 'public']).is('archived_at', null).eq('status', 'active')
        .ilike('title', '% HIVE Help%').order('created_at', { ascending: false }).limit(60);
      if (posts.error) throw posts.error;
      const titles: CalendarPost[] = (posts.data ?? []).filter(row => row.title && row.created_at);
      return { titles, owner: board.data.created_by, id: board.data.id };
    },
  });
  return {
    forMonth: (month: string) => calendarHelp(month, query.data?.titles),
    ownedBoard: member && query.data?.owner === member ? query.data.id : null,
    failed: query.isError,
    loading: query.isLoading,
    retry: () => query.refetch(),
  };
}
