import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { AppHeader } from '../../components/navigation';
import { SafeAreaView } from '../../components/ui/SafeArea';
import { useAuth, type BranchDestination } from '../../lib/hooks/useAuth';
import { hiveAccent, hiveDisplayName, hiveSeal } from '../../lib/hiveBrand';
import { hasMeetingDeck } from '../../lib/checkIns';
import { sanitizeReturnTo } from '../../lib/authReturnTo';
import { STUDIO_BASE } from '../../lib/studioMount';
import { signOutMember } from '../../lib/signOutMember';

const tools: [BranchDestination, string][] = [
  ['/meetings', 'Meetings'], ['/meeting-helper', 'Meeting Helper'],
  ['/surveys', 'Surveys & check-ins'], ['/board', 'Boards'],
];
const bold = 'Lato_700Bold';

export default function Branches() {
  const { memberships, switchCommunity } = useAuth();
  const { width, height } = useWindowDimensions();
  const compact = width < 760 || height < 560;
  const [opening, setOpening] = useState('');
  const lock = useRef(false);

  useEffect(() => {
    if (!STUDIO_BASE) return;
    const path = sanitizeReturnTo(sessionStorage.getItem('hive:after-google'));
    sessionStorage.removeItem('hive:after-google');
    if (path && path !== '/branches' && path !== '/') router.replace(path as never);
  }, []);

  async function open(id: string, route: BranchDestination) {
    if (lock.current) return;
    lock.current = true;
    setOpening(id + route);
    try {
      await switchCommunity(id, route);
    } finally {
      lock.current = false;
      setOpening('');
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: '#0B0B12' }}>
      <AppHeader title="My branches" tone="wide" />
      <ScrollView style={{ backgroundColor: '#12192a' }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: compact ? 14 : 36 }}>
        <View style={{ width: '100%', maxWidth: 940, alignSelf: 'center', gap: compact ? 16 : 26 }}>
          <View style={{ flexDirection: width >= 760 ? 'row' : 'column', justifyContent: 'center', gap: compact ? 14 : 24 }}>
            {[...memberships].sort((a, b) => (a.community?.slug || '').localeCompare(b.community?.slug || '')).map(({ community, community_id: id }) => {
              const tech = community?.slug === 'tech';
              const ink = hiveAccent(community);
              const name = hiveDisplayName(community?.name);
              const paper = tech ? '#e7edf3' : '#fbf1db';
              const size = compact ? 78 : 150;
              return (
                <View key={id} style={{ flex: width >= 760 ? 1 : undefined, maxWidth: 470, width: '100%', alignSelf: 'center', backgroundColor: paper, borderRadius: 23, overflow: 'hidden', borderWidth: 1, borderColor: tech ? '#8297af' : '#d7b572' }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={name + ' dashboard'} disabled={!!opening} onPress={() => open(id, '/hive')}
                    style={({ pressed }) => ({ backgroundColor: ink, padding: compact ? 14 : 28, flexDirection: compact ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: 16, opacity: pressed ? 0.8 : 1 })}>
                    <Image source={hiveSeal(community?.slug)} style={{ width: size, height: size }} resizeMode="contain" />
                    <View style={{ alignItems: compact ? 'flex-start' : 'center', gap: 9 }}>
                      <Text style={{ color: '#fff8eb', fontFamily: 'LibreBaskerville_700Bold', fontSize: compact ? 20 : 28 }}>{name}</Text>
                      <Text style={{ color: paper, fontFamily: bold, fontSize: 16 }}>{opening === id + '/hive' ? 'Opening…' : 'Open dashboard  →'}</Text>
                    </View>
                  </Pressable>
                  <View style={{ paddingHorizontal: compact ? 15 : 26, paddingVertical: 5 }}>
                    {tools.filter(([route]) => route !== '/meeting-helper' || hasMeetingDeck(community)).map(([route, label], index) => (
                      <Pressable key={route} accessibilityRole="button" accessibilityLabel={name + ' ' + label} disabled={!!opening} onPress={() => open(id, route)}
                        style={({ pressed }) => ({ minHeight: compact ? 44 : 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: index ? 1 : 0, borderColor: ink + '30', opacity: pressed ? 0.55 : 1 })}>
                        <Text style={{ fontFamily: bold, fontSize: 16, color: ink }}>{opening === id + route ? 'Opening…' : label}</Text>
                        <Text style={{ color: ink, fontSize: 22 }}>›</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 26, flexWrap: 'wrap' }}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/hive-wide' as never)} style={{ padding: 12 }}>
              <Text style={{ fontFamily: bold, color: '#F6DCAA' }}>HIVE-Wide activity</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => void signOutMember()} style={{ padding: 12 }}>
              <Text style={{ fontFamily: bold, color: '#DFE7EF' }}>{Platform.OS === 'web' && STUDIO_BASE ? 'Sign out of Studio & HIVE' : 'Sign out'}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
