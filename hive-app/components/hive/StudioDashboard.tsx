import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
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
export function StudioDashboard({ lanes, activity, tech, people }: {
  activity: StudioLane;
  lanes: StudioLane[];
  tech: boolean;
  people: ReactNode;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const selected = useRef(0);
  const [open, setOpen] = useState(false);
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
    <div className="hs-board" data-tech={tech}>
      <style>{dashboardCss}</style>
      {people}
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
              <span className="hs-count">{lane.loading ? '…' : lane.retry && !lane.count ? '–' : lane.count}</span>
            </header>
            <div className="hs-tools">{lane.actions}</div>
            <LaneCards lane={lane} />
            {lane.add && <button className="hs-add" onClick={lane.add.open}><span aria-hidden="true">+</span>{lane.add.label}</button>}
          </section>
        ))}
      </div>
      <div className="hs-activity" ref={activityBar}>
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
      </div>
    </div>
  );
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
