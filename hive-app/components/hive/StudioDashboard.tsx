import { useRef, useState, type ReactNode } from 'react';
import { Avatar } from '../ui/Avatar';
import { dashboardCss } from './studioDashboardStyle';

type Member = { id: string; name: string; avatar_url?: string | null; answer: string };
type Question = {
  prompt: string;
  answered: boolean;
  members: Member[];
  openMember: (id: string) => void;
  answer: () => void;
  catchUp: () => void;
  report: () => void;
};

export type StudioLane = {
  id: string;
  title: string;
  short: string;
  count: number;
  actions: ReactNode;
  cards: ReactNode;
  loading?: boolean;
  empty: string;
  add?: { label: string; open: () => void };
};

function DailyQuestion({ question: q }: { question: Question }) {
  const [expanded, setExpanded] = useState<string>();
  const [showPeople, setShowPeople] = useState(false);
  const selected = q.members.find(member => member.id === expanded);
  return (
    <section className="hs-question" aria-label="Daily question">
      <div className="hs-prompt">
        <div className="hs-label">Daily question</div>
        <h2>{q.prompt}</h2>
        <div className="hs-tools">
          <button className="hs-primary" onClick={q.answer}>{q.answered ? 'Edit answer' : 'Answer'}</button>
          <button onClick={q.catchUp}>Catch up</button>
          <button onClick={q.report}>Report</button>
          <button className="hs-phone" aria-expanded={showPeople} onClick={() => setShowPeople(!showPeople)}>Answers</button>
        </div>
      </div>
      <div className="hs-replies" data-expanded={showPeople}>
        <div className="hs-people">
          {q.members.map(member => (
            <button key={member.id} className="hs-person" data-replied={!!member.answer}
              title={member.answer ? 'Read ' + member.name + '’s answer' : 'Open ' + member.name + '’s profile'}
              aria-label={member.answer ? 'Read ' + member.name + '’s answer' : 'Open ' + member.name + '’s profile'}
              aria-expanded={member.answer ? expanded === member.id : undefined}
              onClick={() => {
                if (!member.answer) q.openMember(member.id);
                else setExpanded(expanded === member.id ? undefined : member.id);
              }}>
              <span className="hs-face"><Avatar name={member.name} url={member.avatar_url} size={38} /></span>
              <span>{member.name.split(' ')[0]}</span>
            </button>
          ))}
        </div>
        {selected && (
          <div className="hs-response">
            <button onClick={() => q.openMember(selected.id)}>{selected.name}</button>
            {selected.answer}
            <button className="hs-close" onClick={() => setExpanded(undefined)}>Close</button>
          </div>
        )}
      </div>
    </section>
  );
}

// Web-only content for the Studio rail. Lanes use the same view models and
// action callbacks as the native home, including survey receipts and scope.
export function StudioDashboard({ lanes, question, tech, shortcuts, customize }: {
  lanes: StudioLane[];
  question: Question;
  tech: boolean;
  shortcuts: ReactNode;
  customize: () => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const selected = useRef(0);
  return (
    <div className="hs-board" data-tech={tech}>
      <style>{dashboardCss}</style>
      <DailyQuestion question={question} />
      <div className="hs-overflow">
        <nav className="hs-jump" aria-label="Dashboard columns">
          {lanes.map((lane, index) => (
            <button key={lane.id} aria-pressed={index === active} onClick={() => {
              const el = rail.current?.children[index] as HTMLElement | undefined;
              if (el) rail.current?.scrollTo({ left: el.offsetLeft, behavior: 'instant' });
              selected.current = index;
              setActive(index);
            }}>{lane.short}</button>
          ))}
        </nav>
        <div className="hs-shortcuts">{shortcuts}</div>
        <button onClick={customize}>Customize</button>
      </div>
      <div className="hs-lanes" ref={rail} onScroll={event => {
        const el = event.currentTarget;
        const step = (el.children[1] as HTMLElement | undefined)?.offsetLeft;
        if (!step) return;
        const first = Math.max(0, Math.round(el.scrollLeft / step));
        const end = first + Math.max(1, Math.round(el.clientWidth / step));
        if (selected.current < first || selected.current >= end) {
          selected.current = Math.min(lanes.length - 1, first);
          setActive(selected.current);
        }
      }}>
        {lanes.map(lane => (
          <section className="hs-lane" key={lane.id} aria-label={lane.title}>
            <header>
              <h2>{lane.title}</h2>
              <span className="hs-count">{lane.loading ? '…' : lane.count}</span>
            </header>
            <div className="hs-tools">{lane.actions}</div>
            <div className="hs-cards" tabIndex={0} role="region" aria-label={lane.title + ' cards'}>
              {lane.cards}
              {!lane.count && <p className="hs-empty" role="status">{lane.loading ? 'Loading…' : lane.empty}</p>}
            </div>
            {lane.add && <button className="hs-add" onClick={lane.add.open}><span aria-hidden="true">+</span>{lane.add.label}</button>}
          </section>
        ))}
      </div>
    </div>
  );
}
