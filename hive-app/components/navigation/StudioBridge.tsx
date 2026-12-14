import { STUDIO_TOOLS, studioHomeView } from '../../lib/studioViews';
import { useEffect } from 'react';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { useAuth } from '../../lib/hooks/useAuth';
import { clearBoardNavigationState } from '../../lib/boardNavigation';
import { resetHomeNavigationState } from '../../lib/homeNavigation';
import { activeKeyForPath, ADMIN_DESTINATION, destinationsForPlace } from '../../lib/navigation';
import { hiveDisplayName } from '../../lib/hiveBrand';
import { hasMeetingDeck } from '../../lib/checkIns';
import { tellStudio } from '../../lib/studioWorkspace';
import { useOpenFeedback } from '../../lib/openFeedback';
import { signOutMember } from '../../lib/signOutMember';
import { StudioDirectory } from './StudioDirectory';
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
export function StudioBridge() {
  const { community, communityId, communityRole, memberships, profile,
    switchCommunity } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const openFeedback = useOpenFeedback();
  const guest = window.frameElement?.getAttribute('data-guest') === 'yes';
  const { view, person, openWishId } = useGlobalSearchParams();
  const home = person || openWishId ? 'wishes' : studioHomeView(view);
  useEffect(() => {
    const isAdmin = communityRole === 'admin' || communityRole === 'treasurer';
    const isOwner = profile?.is_owner === true;
    const tools = destinationsForPlace({ isAdmin, isOwner, wholeHive: false })
      .filter(item => STUDIO_TOOLS.has(item.key))
      .filter(item => item.key !== 'meeting-helper' || hasMeetingDeck(community));
    if (isAdmin || isOwner) tools.push(ADMIN_DESTINATION);
    const inSurvey = /^\/(beforewemeet|endofmonth|checkin|halfway)(?:\/|$)/.test(pathname);
    const current = inSurvey ? 'surveys' : pathname === '/hive' ? home : activeKeyForPath(pathname);
    function publish() {
      tellStudio('state', {
        branches: memberships.map(({ community: branch }) => ({
          key: branch.slug, label: hiveDisplayName(branch.name),
        })),
        active: community?.slug,
        tools: tools.flatMap(({ key }) => key === 'home' ? ['home', 'calendar', 'wishes'] : [key]),
        selected: current === 'hive-wide' ? 'home' : current,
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
      if (type === 'branch') {
        const branch = memberships.find(m => m.community.slug === key);
        if (!branch) return;
        const unsupported = current === 'meeting-helper' && !hasMeetingDeck(branch.community);
        // A form may carry a specific survey, meeting and branch. Switching
        // branches returns to that branch's list without reusing the link.
        const changing = branch.community_id !== communityId;
        const leaveForm = inSurvey && changing;
        void switchCommunity(branch.community_id, leaveForm ? '/surveys' : unsupported || current === 'admin' ? '/hive' :
          changing && current === 'boards' ? '/board' : undefined);
        return;
      }
      if (type !== 'tool') return;
      const section = studioHomeView(key);
      if (section !== 'home' && tools.some(item => item.key === 'home')) {
        resetHomeNavigationState();
        router.replace({ pathname: '/hive', params: { view: section } });
        return;
      }
      const target = tools.find(item => item.key === key);
      if (!target) return;
      if (key === 'boards') clearBoardNavigationState(communityId);
      if (key === 'home') resetHomeNavigationState();
      if (key === 'feedback') return openFeedback();
      router.replace(target.route as never);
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
  }, [community, communityId, communityRole, memberships, profile?.is_owner, pathname, home,
    switchCommunity, router, guest, openFeedback]);
  return <><StudioDirectory />{guest && <GuestProjects />}</>;
}
