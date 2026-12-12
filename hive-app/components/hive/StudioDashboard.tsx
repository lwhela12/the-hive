import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { dashboardCss } from './studioDashboardStyle';

export type StudioLane = {
  id: string;
  title: string;
  short: string;
  count: number;
  actions: ReactNode;
  cards: ReactNode;
  loading?: boolean;
  retry?: () => void;
  empty: string;
  add?: { label: string; open: () => void };
};

// Web-only content for the Studio rail. Lanes use the same view models and
// action callbacks as the native home, including survey receipts and scope.
export function StudioDashboard({ view, active, done, activity, wishes, calendar, tech, people }: {
  view: 'home' | 'calendar' | 'wishes';
  active: StudioLane;
  done: StudioLane;
  activity: StudioLane;
  wishes: StudioLane;
  calendar: ReactNode;
  tech: boolean;
  people: ReactNode;
}) {
  // Only a layout hint. The member app never receives planning cards.
  const docked = view === 'home' && window.frameElement?.getAttribute('data-hive-lane') === 'yes';
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width:660px)').matches);
  useEffect(() => {
    const screen = window.matchMedia('(max-width:660px)');
    const resize = () => setCompact(screen.matches);
    screen.addEventListener('change', resize);
    return () => screen.removeEventListener('change', resize);
  }, []);
  const oneLane = docked || compact;
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [view]);
  // A drop uses the same saved completion action as the keyboard/tap check.
  // Only real action cards are draggable. Surveys keep their own completion rules.
  const drag = useRef<HTMLButtonElement | null>(null);
  const [over, setOver] = useState<string | null>(null);
  function resetDrag() {
    drag.current = null;
    setOver(null);
  }
  function target(event: DragEvent) {
    if (!drag.current?.isConnected) return null;
    const lane = (event.target as Element).closest<HTMLElement>('[data-lane]');
    return lane && !lane.contains(drag.current) ? lane.dataset.lane : null;
  }
  const details = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const activityBar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: KeyboardEvent) {
      // WebKit can leave focus on the body after clicking a button.
      if (event.defaultPrevented || event.key !== 'Escape') return;
      if (document.activeElement !== document.body && !activityBar.current?.contains(document.activeElement)) return;
      event.preventDefault();
      setOpen(false);
      toggle.current?.focus();
    }
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [open]);
  return (
    <div className="hs-board" data-tech={tech} data-view={view} data-docked={docked}>
      <style>{dashboardCss}</style>
      {view === 'wishes' ? <section className="hs-wishes">
        {people}
        <div className="hs-tools">{wishes.actions}
          {wishes.add && <button type="button" className="hs-new" onClick={wishes.add.open}>+ {wishes.add.label}</button>}
        </div>
        <LaneCards key={wishes.title} lane={wishes} />
      </section> : view === 'calendar' ? calendar : <div className="hs-lanes" data-single={oneLane}
        onDragStart={event => {
          if (oneLane) { event.preventDefault(); return; }
          const check = (event.target as Element).closest('article')?.querySelector<HTMLButtonElement>('.hs-check');
          if (!check) { event.preventDefault(); return; }
          drag.current = check;
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', '');
        }}
        onDragOver={event => {
          const dest = target(event);
          if (dest) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }
          setOver(dest ?? null);
        }}
        onDragEnd={resetDrag}
        onDrop={event => {
          if (target(event)) { event.preventDefault(); drag.current?.click(); }
          resetDrag();
        }}>
        <TaskLane lane={active} over={over} completed={oneLane ? done : undefined} />
        {!oneLane && <TaskLane lane={done} over={over} />}
      </div>}
      {view === 'home' && <div className="hs-activity" ref={activityBar}>
        <button ref={toggle} type="button" className="hs-toggle" aria-expanded={open}
          aria-controls={details} onClick={() => setOpen(value => !value)}>
          <span>{activity.title} ({activity.loading ? '…' : activity.count})</span>
          <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18">
            <path d="M4 13L10 7L16 13" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
        <div id={details} hidden={!open}>
          <div className="hs-tools">{activity.actions}</div>
          <LaneCards lane={activity} />
        </div>
      </div>}
    </div>
  );
}

function TaskLane({ lane, completed, over }: { lane: StudioLane; completed?: StudioLane; over: string | null }) {
  const [showingDone, setShowingDone] = useState(false);
  const current = completed && showingDone ? completed : lane;
  return <section className="hs-lane" data-lane={current.id} data-drop={current.id === over} aria-label={current.title}>
    <header>
      <h2>{completed && !showingDone ? 'My cards' : current.title}</h2>
      <span className="hs-count">{current.loading ? '…' : current.count}</span>
      {completed && <button type="button" aria-pressed={showingDone}
        onClick={() => setShowingDone(!showingDone)}>{showingDone ? 'Open' : 'Done'} · {showingDone ? lane.count : completed.count}</button>}
    </header>
    {current.actions && <div className="hs-tools">{current.actions}</div>}
    <LaneCards key={current.id} lane={current} />
    {current.add && <button type="button" className="hs-add" onClick={current.add.open}>+ {current.add.label}</button>}
  </section>;
}

function LaneCards({ lane }: { lane: StudioLane }) {
  return (
    <div className="hs-cards" tabIndex={0} role="region" aria-label={lane.title + ' cards'}>
      {lane.retry && <button type="button" className="hs-retry" onClick={lane.retry}>
        Couldn’t refresh {lane.short.toLowerCase()}. Try again
      </button>}
      {lane.cards}
      {!lane.count && !lane.retry && <p className="hs-empty" role="status">{lane.loading ? 'Loading…' : lane.empty}</p>}
    </div>
  );
}
