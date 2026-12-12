import { useEffect, useMemo, type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { helpHeading } from '../../lib/calendarHelp';
import { useCalendarHelp } from '../../lib/hooks/useCalendarHelp';
import { queryKeys } from '../../lib/queryClient';
import { supabase } from '../../lib/supabase';
import { tellStudio } from '../../lib/studioWorkspace';
import type { Event } from '../../types';

type Card = { id: string; title: string; due?: string | null; onPress?: () => void };
type Props = {
  member: string | null;
  branch: string | null;
  today: string;
  events: Event[];
  tasks: Card[];
  busy: boolean;
  retry?: () => void;
  hideBirthdays: boolean;
  toggleBirthdays: () => void;
  openYear: () => void;
  add: (day: string | null) => void;
  renderEvents: (events: Event[]) => ReactNode;
  monthParam?: string;
  dayParam?: string;
};
const pad = (n: number) => String(n).padStart(2, '0');
const keyFor = (date: Date) => date.getFullYear() + '-' + pad(date.getMonth() + 1);
const atNoon = (day: string) => new Date(day + 'T12:00:00');
const labelFor = (day: string) => atNoon(day).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
const includes = (event: Event, start: string, end: string) =>
  event.event_date <= end && (event.end_date || event.event_date) >= start;

export function StudioCalendar({ today, member, branch, events, tasks, busy, retry, hideBirthdays, toggleBirthdays,
  openYear, add, renderEvents, monthParam, dayParam }: Props) {
  // Keep the date in this view's route across branch remounts, without
  // carrying any previously loaded events or member details across them.
  const router = useRouter();
  const month = typeof monthParam === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(monthParam)
    ? monthParam : today.slice(0, 7);
  const day = typeof dayParam === 'string' && /^20\d\d-\d\d-\d\d$/.test(dayParam) && dayParam.startsWith(month + '-') &&
    keyFor(atNoon(dayParam)) === month ? dayParam : null;
  const setDay = (value: string | null) => router.setParams({ month, day: value ?? undefined });
  const setMonth = (value: string) => router.setParams({ month: value, day: undefined });
  const first = month + '-01';
  const start = atNoon(first);
  const label = start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const count = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const last = month + '-' + pad(count);
  const help = useCalendarHelp(member, branch);
  const theme = help.forMonth(month);
  const step = (offset: number) => {
    setMonth(keyFor(new Date(start.getFullYear(), start.getMonth() + offset, 1)));
  };

  // The home cache has birthdays and the next 50 events. A targeted month
  // read fills in history and months beyond that window. Keep the same RLS.
  const monthEvents = useQuery({
    queryKey: [...queryKeys.events(branch || ''), 'month', member, month],
    enabled: Boolean(branch && member && (first < today || events.length >= 50)),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('events').select('*').eq('community_id', branch!)
        .lte('event_date', last).or(`event_date.gte.${first},end_date.gte.${first}`)
        .or('status.is.null,status.eq.scheduled,status.eq.completed')
        .order('event_date', { ascending: true }).order('event_time', { ascending: true }).limit(200);
      if (error) throw error;
      return (data ?? []) as Event[];
    },
  });
  const entries = useMemo(() => {
    const merged = new Map<string, Event>();
    for (const event of [...(monthEvents.data ?? []), ...events]) {
      if (!includes(event, first, last) || (hideBirthdays && event.event_type === 'birthday')) continue;
      merged.set(event.id, event);
    }
    return [...merged.values()].sort((a, b) => a.event_date.localeCompare(b.event_date)
      || (a.event_time || '').localeCompare(b.event_time || ''));
  }, [monthEvents.data, events, first, last, hideBirthdays]);
  const matching = day ? entries.filter(event => includes(event, day, day)) : entries;
  const future = matching.filter(event => (event.end_date || event.event_date) >= today && event.status !== 'completed');
  const past = matching.filter(event => !future.includes(event));
  const due = tasks.filter(task => day ? task.due === day : task.due?.startsWith(month));
  const loading = busy || monthEvents.isLoading;
  useEffect(() => {
    // Only the selected date crosses the navigation bridge. Studio renders
    // any private planning deadlines from its independently authorized store.
    tellStudio('calendar', { month, day });
  }, [month, day]);
  return <div className="hs-calendar">
    <section className="hs-month" aria-labelledby="hs-month-label">
      <header>
        <h2 id="hs-month-label" aria-live="polite">{label}</h2>
        <div className="hs-tools">
          <button type="button" aria-label="Previous month" onClick={() => step(-1)}>‹</button>
          <button type="button" onClick={() => setMonth(today.slice(0, 7))}>Today</button>
          <button type="button" aria-label="Next month" onClick={() => step(1)}>›</button>
        </div>
      </header>
      <p className="hs-focus" aria-live="polite">{help.loading && !theme ? 'Checking HIVE Help…' : helpHeading(theme)}</p>
      {help.failed && <button type="button" className="hs-retry" onClick={help.retry}>Couldn’t check HIVE Help updates. Retry</button>}
      <div className="hs-grid">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(name => <span aria-hidden key={name}>{name}</span>)}
        {Array.from({ length: count }, (_, i) => {
          const date = month + '-' + pad(i + 1);
          const titles = [...entries.filter(event => includes(event, date, date)),
            ...tasks.filter(task => task.due === date)].map(row => row.title);
          return <button type="button" key={date} style={{ gridColumnStart: i === 0 ? start.getDay() + 1 : undefined }}
            aria-label={labelFor(date) + (titles.length ? ' · ' + titles.join(', ') : '')}
            aria-current={today === date ? 'date' : undefined} aria-pressed={day === date}
            onClick={() => setDay(day === date ? null : date)}>
            <span>{i + 1}</span>
            {titles.length > 0 && <><b>{titles.length}</b><small>{titles[0]}</small></>}
          </button>;
        })}
      </div>
      <div className="hs-tools">
        <button type="button" onClick={openYear}>Year calendar</button>
        <button type="button" aria-pressed={!hideBirthdays} onClick={toggleBirthdays}>{hideBirthdays ? 'Show birthdays' : 'Hide birthdays'}</button>
      </div>
    </section>
    <section className="hs-agenda" aria-label="Calendar agenda">
      <header>
        <h2 aria-live="polite">{day ? labelFor(day) : start.toLocaleDateString('en-US', { month: 'long' }) + ' agenda'}</h2>
        {day && <button type="button" onClick={() => setDay(null)}>Full month</button>}
        <button className="hs-new" type="button" onClick={() => add(day)}>+ Add event</button>
      </header>
      <div className="hs-cards" key={day ?? month}>
        {retry && <button type="button" className="hs-retry" onClick={retry}>Couldn’t load events. Retry</button>}
        {monthEvents.isError && <button type="button" className="hs-retry" onClick={() => void monthEvents.refetch()}>Couldn’t refresh this month. Retry</button>}
        {future.length > 0 && <div className="hs-events">{renderEvents(future)}</div>}
        {due.map(card => <button type="button" className="hs-card" key={card.id} onClick={card.onPress}>
          <strong>{card.title}</strong><div className="hs-foot">Due {labelFor(card.due!)}</div>
        </button>)}
        {past.length > 0 && <details key={day || month} open={Boolean(day) || last < today}>
          <summary>Past events ({past.length})</summary>
          {past.map(event => <p key={event.id} className="hs-card">{labelFor(event.event_date)} · {event.title}</p>)}
        </details>}
        {!future.length && !due.length && !past.length && !retry && !monthEvents.isError &&
          <p className="hs-empty" role="status">{loading ? 'Loading events…' : day ? 'Nothing scheduled for this day.' : 'Nothing scheduled this month.'}</p>}
      </div>
    </section>
  </div>;
}
