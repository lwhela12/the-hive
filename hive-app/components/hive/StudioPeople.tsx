import { useEffect, useRef } from 'react';
import { branchMemberAsk, getWishBodyPreview } from '../../lib/wishDisplay';
import type { Wish } from '../../types';
import { Avatar } from '../ui/Avatar';

type Person = { id: string; name: string; avatar_url?: string | null };

// A face opens one existing, branch-visible ask. No profile fetch, edit or
// cross-branch lookup. A stale link never supplies a name or photo.
export function StudioPeople({ members, userId, branch, selected, choose, wishes, loading, failed, retry, onOpen }: {
  members: Person[]; userId: string | null; branch: string | null; selected: string | null;
  choose: (id: string | null) => void; wishes: Wish[]; loading: boolean;
  failed: boolean; retry: () => void; onOpen: (id: string) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const current = members.find(m => m.id === selected);
  const ask = current && branchMemberAsk(wishes, current.id, branch);
  const ordered = members.slice().sort((a, b) => Number(b.id === userId) - Number(a.id === userId));
  useEffect(() => {
    if (current) strip.current?.querySelector('[aria-expanded=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [current]);
  function close() {
    strip.current?.querySelector<HTMLButtonElement>('[aria-expanded=true]')?.focus();
    choose(null);
  }
  if (!members.length && !selected) return null;
  return <section className="hs-members" aria-label="Branch members" onKeyDown={event => {
    if (selected && event.key === 'Escape') close();
  }}>
    <div className="hs-faces" ref={strip}>
      {ordered.map(person =>
        <button key={person.id} type="button" aria-label={person.name} title={person.name}
          aria-expanded={selected === person.id} aria-controls={selected === person.id ? 'hs-ask' : undefined}
          onClick={() => choose(selected === person.id ? null : person.id)}>
          <span><Avatar name={person.name} url={person.avatar_url} size={36} /></span>
          <span>{person.id === userId ? 'You' : person.name.split(' ')[0]}</span>
        </button>)}
    </div>
    {selected && <div id="hs-ask" aria-live="polite">
      <div><strong>{current?.name || 'Member unavailable in this branch'}</strong>
        {current && (loading ? <p>Loading…</p> : failed ?
          <button onClick={retry}>Couldn’t load wishes. Try again</button> : ask ?
          <button onClick={() => onOpen(ask.id)}>Current ask · {ask.title?.trim() || getWishBodyPreview(ask, 150)} →</button> :
          <p>No current ask shared.</p>)}</div>
      <button onClick={close} aria-label="Close member details">Close</button>
    </div>}
  </section>;
}
