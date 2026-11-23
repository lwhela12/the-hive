import { Redirect, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../lib/hooks/useAuth';
import { ArrivalScreen } from '../components/ui/ThinkingBee';
import { HIVE_GOLD } from '../lib/hiveBrand';
import { SPACE_SKIN } from '../lib/pageSkin';

export default function Index() {
  const { session, communityId, loading, wholeHive } = useAuth();
  /**
   * A link that came to talk to Clive gets to talk to Clive.
   *
   * Clive lives at `/` inside the `(app)` group, and so does this waiting room
   * — and on a COLD load, which is what a link out of an email always is, this
   * file wins and the redirect below sends the whole thing to HIVE-Wide.
   * In-app navigation never hit it, so nothing caught it until Nat pressed a
   * button in a real email: *"refine with clive only brought me here, to HIVE
   * wide."*
   *
   * Her rule, and it is the same one the check-in link broke this morning:
   * *"we never want to leave people with homework, we always need to make sure
   * that the buttons bring them all the way to where they need to be."*
   */
  const clive = useLocalSearchParams<{ prefill?: string; refineWish?: string; hive?: string }>();

  // This is the waiting room, not a page. Nobody is meant to read it — it holds
  // for the length of one auth check and then sends you on — so it draws the
  // colour of wherever you are heading and nothing else.
  //
  // It used to draw cream with a bee on it. Cream reads as white, and everybody
  // lands at HIVE-Wide, so on a fresh tab that was a pale sheet dropped into the
  // middle of a near-black arrival — one of the "flashes of different colours"
  // Nat saw crossing over from the public site (2026-08-06). In a browser this
  // is invisible anyway now: the boot splash stays up until a real screen says
  // it has drawn something, and this room never says it.
  if (loading) {
    return <ArrivalScreen background={wholeHive ? SPACE_SKIN.page : HIVE_GOLD} />;
  }

  // Not logged in -> go to login
  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  // Logged in but no community -> go to join screen
  if (!communityId) {
    return <Redirect href={(process.env.EXPO_PUBLIC_HIVE_VINTAGE === '2027' ? '/annual-access' : '/join') as never} />;
  }

  if (process.env.EXPO_PUBLIC_HIVE_VINTAGE === '2027') return <Redirect href={'/hive' as never} />;

  // Anything carrying an opening line for Clive goes to Clive, HIVE and all.
  if (clive.prefill || clive.refineWish) {
    return <Redirect href={{ pathname: '/(app)', params: clive } as never} />;
  }

  // Fresh app entry starts above the HIVEs rather than inside one — the same
  // call that retired the "Which HIVE today?" question (Nat 2026-08-03). From
  // up there every HIVE is one tap away in the rail, and nobody has to answer
  // anything to get through the door.
  // In-session navigation is still preserved by the app tabs while the user switches apps.
  return <Redirect href={'/hive-wide' as never} />;
}
