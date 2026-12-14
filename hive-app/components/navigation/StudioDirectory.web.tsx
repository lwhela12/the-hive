import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../lib/hooks/useAuth';
import { useMemberRosterQuery } from '../../lib/hooks/useMembersQuery';
import { studioDirectoryBranch } from '../../lib/studioViews';
import { insideStudio } from '../../lib/studioWorkspace';

const roles = { admin: 'Admin', treasurer: 'Treasurer', member: 'Member' };

function MemberNames({ id, viewer }: { id: string; viewer: string }) {
  const { data, isError, refetch, isFetching } = useMemberRosterQuery({
    scopeIds: [id], wholeHive: false, directoryViewer: viewer,
  });
  if (isError || (data && !data.length)) {
    return <div role="alert">We couldn’t load the members of this HIVE.{' '}
      <button disabled={isFetching} onClick={() => void refetch()}>{isFetching ? 'Loading…' : 'Try again'}</button>
    </div>;
  }
  if (!data) return <p role="status">Finding members…</p>;
  const rows = data.map(({ userId, profile, role }) => {
    const name = profile.name?.trim();
    return { key: userId, name: name && !name.includes('@') ? name : 'Member', role };
  }).sort((a, b) => a.name.localeCompare(b.name));
  return <ul aria-label="HIVE members">
    {rows.map(({ key, name, role }) => (
      <li key={key}>
        <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
        <div><strong>{name}</strong><small>{roles[role] || roles.member}</small></div>
      </li>
    ))}
  </ul>;
}

// Render into the named slot of the same-origin Studio shell. The parent
// requests a view, never a list of profiles, member IDs, or a branch grant.
export function StudioDirectory() {
  const { communityId, community, memberships, session } = useAuth();
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!insideStudio) return;
    function receive(event: MessageEvent) {
      if (event.source !== window.parent || event.origin !== window.location.origin ||
          event.data?.channel !== 'syas-hive-v1' || event.data.type !== 'directory') return;
      const target = event.data.key === 'open'
        ? window.parent.document.getElementById('hive-member-directory') : null;
      setHost(target);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);

  const branch = studioDirectoryBranch(communityId, community?.slug, host?.dataset.branch, memberships);
  const viewer = session?.user.id;
  if (!insideStudio || !branch || !viewer || !host?.isConnected) return null;
  return createPortal(<MemberNames key={viewer + ':' + branch} id={branch} viewer={viewer} />, host);
}
