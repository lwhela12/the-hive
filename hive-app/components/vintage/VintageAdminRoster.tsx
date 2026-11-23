import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from '../ui/SafeArea';
import { AppHeader } from '../navigation';
import { useAuth } from '../../lib/hooks/useAuth';
import { supabase } from '../../lib/supabase';

type Member = { user_id: string; display_name: string; membership_state: string; role: string };
export function VintageAdminRoster() {
  const { communityId, session } = useAuth();
  const selection = `${session?.user.id ?? ''}:${communityId ?? ''}`;
  const [result, setResult] = useState<{ selection: string; members: Member[] | null; error: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  useEffect(() => {
    let active = true;
    setResult(null);
    if (!communityId || !session?.user) { setResult({ selection, members: null, error: false }); return () => { active = false; }; }
    void (async () => {
      try {
        const { data, error } = await (supabase as any).rpc('hive_vintage_admin_roster', { p_community: communityId, p_vintage: 2027 });
        if (active) setResult({ selection, members: error ? null : (data ?? []), error: !!error });
      } catch { if (active) setResult({ selection, members: null, error: true }); }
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
      </View>)}
      <Text style={{ color: '#6c5a3b' }}>Membership changes and invitations are still being connected.</Text>
    </ScrollView>
  </SafeAreaView>;
}
