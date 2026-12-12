import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'expo-router';
import { useAuth } from '../../lib/hooks/useAuth';
import { clearBoardNavigationState } from '../../lib/boardNavigation';
import { resetHomeNavigationState } from '../../lib/homeNavigation';
import { activeKeyForPath, ADMIN_DESTINATION, destinationsForPlace } from '../../lib/navigation';
import { hiveDisplayName } from '../../lib/hiveBrand';
import { hasMeetingDeck } from '../../lib/checkIns';
import { tellStudio } from '../../lib/studioWorkspace';
import { QuickAdd } from './QuickAdd';
import { useOpenFeedback } from '../../lib/openFeedback';
import { signOutMember } from '../../lib/signOutMember';
import { useStudioShell } from './StudioUmbrellaRail';

function GuestProjects() {
  const links = useStudioShell();
  useEffect(() => {
    if (links) tellStudio('planets', { slugs: links.planets.map(item => item.slug) });
  }, [links]);
  return null;
}

// Studio owns the controls. Each command is resolved against membership and
// role in this session, never a URL, account, or role supplied by the parent.
export function StudioBridge({ unread }: { unread: number }) {
  const { community, communityId, communityRole, memberships, profile, wholeHive,
    switchCommunity, enterWholeHive, syncPlace } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const openFeedback = useOpenFeedback();
  const guest = window.frameElement?.getAttribute('data-guest') === 'yes';
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    const isAdmin = communityRole === 'admin' || communityRole === 'treasurer';
    const isOwner = profile?.is_owner === true;
    const tools = destinationsForPlace({ isAdmin, isOwner, wholeHive })
      .filter(item => item.key !== 'meeting-helper' || hasMeetingDeck(community));
    if (isAdmin || isOwner) tools.push(ADMIN_DESTINATION);
    const inSurvey = /^\/(beforewemeet|endofmonth|checkin|halfway)(?:\/|$)/.test(pathname);
    const current = inSurvey ? 'surveys' : activeKeyForPath(pathname);
    function publish() {
      tellStudio('state', {
        branches: memberships.map(({ community: branch }) => ({
          key: branch.slug, label: hiveDisplayName(branch.name),
        })),
        active: wholeHive ? 'wide' : community?.slug,
        tools: tools.map(({ key }) => key),
        selected: current === 'hive-wide' ? 'home' : current,
        unread,
      });
    }
    function receive(event: MessageEvent) {
      if (event.source !== window.parent || event.origin !== window.location.origin ||
          event.data?.channel !== 'syas-hive-v1') return;
      const { type, key } = event.data;
      if (type === 'sync') return publish();
      if (type === 'signout' && guest) {
        // The auth guard signals the parent once the local session clears.
        void signOutMember();
        return;
      }
      if (type === 'add' && !wholeHive) return setAdding(true);
      if (type === 'branch') {
        setAdding(false);
        if (key === 'wide') return enterWholeHive();
        const branch = memberships.find(m => m.community.slug === key);
        if (!branch) return;
        const unsupported = current === 'meeting-helper' && !hasMeetingDeck(branch.community);
        // A form may carry a specific survey, meeting and branch. Switching
        // branches returns to that branch's list without reusing the link.
        const leaveForm = inSurvey && branch.community_id !== communityId;
        void switchCommunity(branch.community_id, leaveForm ? '/surveys' : unsupported ? '/hive' : undefined);
        return;
      }
      if (type !== 'tool') return;
      const target = tools.find(item => item.key === key);
      if (!target) return;
      setAdding(false);
      if (key === 'boards') clearBoardNavigationState(communityId);
      if (key === 'home') resetHomeNavigationState();
      if (key === 'feedback') return openFeedback();
      if (key === 'admin') syncPlace(true);
      // Disambiguate the Clive tab from Expo's index sign-in redirect.
      router.replace((key === 'clive' ? '/(app)' : target.route) as never);
    }
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        tellStudio('jump');
      }
    }
    window.addEventListener('message', receive);
    window.addEventListener('keydown', shortcut);
    publish();
    return () => {
      window.removeEventListener('message', receive);
      window.removeEventListener('keydown', shortcut);
    };
  }, [community, communityId, communityRole, memberships, profile?.is_owner, wholeHive, pathname,
    switchCommunity, enterWholeHive, syncPlace, router, unread, guest, openFeedback]);
  return <>
    {guest && <GuestProjects />}
    {adding && <QuickAdd visible onClose={() => setAdding(false)} onSaved={() => router.replace(pathname as never)} />}
  </>;
}
