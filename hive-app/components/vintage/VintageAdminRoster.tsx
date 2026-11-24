import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from '../ui/SafeArea';
import { AppHeader } from '../navigation';
import { useAuth } from '../../lib/hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { VintageMemberRemoval } from './VintageMemberRemoval';
import { VintageInvitations } from './VintageInvitations';
import { VintageTreasurer } from './VintageTreasurer';
import { VintageInterestReview } from './VintageInterestReview';
import { VintageNewInterest } from './VintageNewInterest';
import { VintageFeedbackRecovery } from './VintageFeedbackRecovery';

type Offboarding = {user_id:string;external_status:string};
type Member = { user_id: string; display_name: string; membership_state: string; role: string };
export function VintageAdminRoster() {
  const { communityId, session } = useAuth();
  const selection = `${session?.user.id ?? ''}:${communityId ?? ''}`;
  const [result, setResult] = useState<{ selection: string; members: Member[] | null; offboarding:Offboarding[]; error: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  useEffect(() => {
    let active = true;
    setResult(null);
    if (!communityId || !session?.user) { setResult({ selection, members: null, offboarding:[], error: false }); return () => { active = false; }; }
    void (async () => {
      try {
        const [roster, jobs] = await Promise.all([(supabase as any).rpc('hive_vintage_admin_roster', { p_community: communityId, p_vintage: 2027 }), (supabase as any).rpc('hive_annual_offboarding_status', { p_community: communityId, p_vintage: 2027 })]);
        const error=!!roster.error || !!jobs.error || !Array.isArray(roster.data) || !Array.isArray(jobs.data);
        if (active) setResult({ selection, members: error ? null : roster.data, offboarding:error?[]:jobs.data, error });
      } catch { if (active) setResult({ selection, members: null, offboarding:[], error: true }); }
    })();
    return () => { active = false; };
  }, [attempt, communityId, selection, session?.user]);
  const current = result?.selection === selection ? result : null;
  return <SafeAreaView style={{ flex: 1, backgroundColor: '#f8f3e8' }} edges={['top']}>
    <AppHeader title="Admin" tone="wide" />
    <ScrollView contentContainerStyle={{ padding: 24, maxWidth: 800, width: '100%', alignSelf: 'center', gap: 16 }}>
      <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: '700', color: '#30291d' }}>2027 members</Text>
      {!current ? <ActivityIndicator accessibilityLabel="Loading members" /> : current.members === null ? <View style={{ gap: 12 }}>
        <Text style={{ color: '#493c29' }}>{current.error ? 'Could not open the member list. Check your access or connection.' : 'Choose a HIVE to see its members.'}</Text>
        {current.error && <Pressable accessibilityRole="button" onPress={retry} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: '#745019', fontWeight: '700' }}>Try again</Text></Pressable>}
      </View> : current.members.length === 0 ? <Text>No members are listed yet.</Text> : current.members.map(member => <View key={member.user_id} style={{ padding: 16, borderRadius: 12, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#dfd1b5', gap: 4 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: '#30291d' }}>{member.display_name}</Text>
        <Text style={{ color: '#6c5a3b' }}>{member.role === 'admin' ? 'Admin' : 'Member'} · {member.membership_state}</Text>
        {current.offboarding.some(job=>job.user_id===member.user_id && job.external_status!=='verified') && <Text accessibilityRole="alert" style={{color:'#8a3427'}}>{current.offboarding.some(job=>job.user_id===member.user_id && job.external_status==='reactivated')?'Membership was restored after an earlier removal; review access before another removal.':current.offboarding.some(job=>job.user_id===member.user_id && job.external_status==='failed')?'External access removal failed and needs attention.':'External access follow-up pending.'} Drive and other resources have not been verified as removed.</Text>}
        {member.role!=='admin' && session?.user.id && communityId && <VintageMemberRemoval communityId={communityId} actorId={session.user.id} memberId={member.user_id} revoked={member.membership_state==='revoked'} onRemoved={retry}/>}

      </View>)}
      {current?.members && communityId && session?.user.id && <VintageTreasurer key={`treasurer:${selection}`} communityId={communityId} userId={session.user.id} members={current.members}/>}
      {current?.members && communityId && session?.user.id && <VintageNewInterest key={`new-interest:${selection}`} communityId={communityId} userId={session.user.id}/>}
      {current?.members && communityId && session?.user.id && <VintageInterestReview key={`interest:${selection}`} communityId={communityId} userId={session.user.id}/>}
      {current?.members && communityId && session?.user.id && <VintageInvitations key={selection} communityId={communityId} userId={session.user.id}/>}
      {current?.members && communityId && session?.user.id && <VintageFeedbackRecovery key={`feedback:${selection}`} communityId={communityId} userId={session.user.id}/>}
      <Text style={{ color: '#6c5a3b' }}>Automatic external-access removal is still being connected.</Text>
    </ScrollView>
  </SafeAreaView>;
}
