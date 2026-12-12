import { BOARD_NAMES, studioBoardGroup, type StudioBoardName } from '../../lib/studioViews';
import type { BoardCategory } from '../../types';
import { StudioCollection } from '../hive/StudioCollection';

const descriptions: Record<StudioBoardName, string> = {
  'HIVE Approved': 'Find and share recommendations you trust.',
  'HIVE Help': 'See this month’s project and log how you helped.',
  'General Discussion': 'Start a conversation, celebrate a win or share a favorite.',
};

type Props = {
  branch: string; name: string; tech: boolean; categories: BoardCategory[];
  stats?: Record<string, { count: number; recentThreads?: Array<{ id: string; title: string }> }>;
  matches: Record<string, { threadTitles: string[] }>;
  query: string; onSearch: (value: string) => void;
  loading: boolean; failed: boolean; retry: () => void;
  open: (board: BoardCategory) => void;
};

export function StudioBoards({ branch, name, tech, categories, stats, matches, query, onSearch, loading, failed, retry, open }: Props) {
  const term = query.trim().toLowerCase();
  const groups = BOARD_NAMES.map(title => ({
    title,
    topics: categories.filter(board => studioBoardGroup(board, branch) === title)
      .sort((a, b) => Number(a.reach === 'all_hives') - Number(b.reach === 'all_hives')),
  })).filter(group => group.topics.length);

  return <StudioCollection title="Boards" branch={name} tech={tech} label="Search boards and threads"
    query={query} onSearch={onSearch} loading={loading} failed={failed} retry={retry}>
    {!groups.length && <p role="status">{term ? 'No matching boards or threads.' : 'No boards available.'}</p>}
    <div className="hc-grid">
      {groups.map(({ title, topics }) => (
        <section key={title} aria-label={title} className="hc-board">
          <h3>{title}</h3>
          <p>{descriptions[title]}</p>
          {topics.map(board => {
            const audience = board.reach === 'all_hives' ? 'Both branches' : name + ' only';
            const count = stats?.[board.id]?.count;
            const titles = term ? matches[board.id]?.threadTitles : stats?.[board.id]?.recentThreads?.map(t => t.title);
            return <button key={board.id} className="hc-topic" onClick={() => open(board)}
              aria-label={title + ' · ' + audience}>
              <span><strong>{audience}</strong><small>{count != null && count + (count === 1 ? ' thread' : ' threads')} →</small></span>
              {titles?.slice(0, 3).map((thread, i) => <em key={i}>{thread}</em>)}
            </button>;
          })}
        </section>
      ))}
    </div>
  </StudioCollection>;
}
