import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from '../ui/SafeArea';
import { AppHeader } from '../navigation';
import { VintageMeetingUpdates } from './VintageMeetingUpdates';
import { VintageMeetingPackets } from './VintageMeetingPackets';
import { useAuth } from '../../lib/hooks/useAuth';
import { hiveAccent } from '../../lib/hiveBrand';
import { formatDateMedium, formatTime } from '../../lib/dateUtils';
import { supabase } from '../../lib/supabase';

type Meeting = {
  id: string;
  title: string;
  event_date: string;
  event_time: string | null;
  location: string | null;
  meet_link: string | null;
};

/**
 * 2027 Meetings — 4 clear action boxes at top (Join Meeting, Pre-Meeting Survey,
 * Meeting Helper, Meeting Packets) + upcoming meetings list.
 * Away & Availability lives on Calendar, not here.
 */
export function VintageMeetings() {
  const { community, communityId, session } = useAuth();
  const accent = hiveAccent(community);
  const router = useRouter();
  const userId = session?.user.id;
  const key = `${userId ?? ''}:${communityId ?? ''}`;

  const [result, setResult] = useState<{ key: string; rows: Meeting[] | null; error: boolean } | null>(null);
  const [retry, setRetry] = useState(0);
  const [openError, setOpenError] = useState('');
  const [openUpdates, setOpenUpdates] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<'none' | 'survey' | 'packets'>('none');

  useEffect(() => {
    let active = true;
    setResult(null);
    setOpenError('');
    if (!communityId || !userId) {
      setResult({ key, rows: null, error: false });
      return () => { active = false; };
    }
    void (async () => {
      try {
        const links = await (supabase as any)
          .from('hive_vintage_event_links')
          .select('event_id')
          .eq('community_id', communityId)
          .eq('vintage', 2027);
        if (links.error || !Array.isArray(links.data) || links.data.length > 1000) throw Error('unavailable');
        const ids = links.data.map((row: { event_id: string }) => row.event_id);
        if (!ids.length) {
          if (active) setResult({ key, rows: [], error: false });
          return;
        }
        const response = await supabase
          .from('events')
          .select('id,title,event_date,event_time,location,meet_link')
          .eq('community_id', communityId)
          .eq('event_type', 'meeting')
          .in('id', ids)
          .or('status.is.null,status.eq.scheduled')
          .order('event_date', { ascending: true });
        if (response.error || !Array.isArray(response.data)) throw Error('unavailable');
        if (active) setResult({ key, rows: response.data as Meeting[], error: false });
      } catch {
        if (active) setResult({ key, rows: null, error: true });
      }
    })();
    return () => { active = false; };
  }, [communityId, userId, key, retry]);

  const current = result?.key === key ? result : null;
  const nextMeeting = current?.rows?.[0] ?? null;

  function handleJoinMeeting() {
    setOpenError('');
    if (nextMeeting?.meet_link && /^https:\/\//i.test(nextMeeting.meet_link)) {
      void Linking.openURL(nextMeeting.meet_link).catch(() => setOpenError('Could not open the meeting link.'));
      return;
    }
    if (nextMeeting && communityId) {
      router.push({ pathname: '/(app)/vintage-meeting-guide', params: { communityId, eventId: nextMeeting.id } } as never);
      return;
    }
    setOpenError('No video link is posted for the next meeting yet.');
  }

  function handleMeetingHelper() {
    if (nextMeeting && communityId) {
      router.push({ pathname: '/(app)/vintage-meeting-guide', params: { communityId, eventId: nextMeeting.id } } as never);
      return;
    }
    router.push('/meeting-helper' as never);
  }

  const actionBoxes = [
    {
      key: 'join',
      emoji: '🎥',
      title: 'Join Meeting',
      subtitle: nextMeeting?.meet_link ? 'Open video call link' : nextMeeting?.location || 'Online link when posted',
      primary: false,
      onPress: handleJoinMeeting,
    },
    {
      key: 'survey',
      emoji: '📝',
      title: 'Pre-Meeting Survey',
      subtitle: 'Quick check-in before we meet',
      primary: false,
      onPress: () => setActivePanel((p) => (p === 'survey' ? 'none' : 'survey')),
    },
    {
      key: 'helper',
      emoji: '🎬',
      title: 'Meeting Helper',
      subtitle: 'Run the meeting & follow along live',
      primary: true,
      onPress: handleMeetingHelper,
    },
    {
      key: 'packets',
      emoji: '📁',
      title: 'Meeting Packets',
      subtitle: 'Past summaries, notes & recordings',
      primary: false,
      onPress: () => setActivePanel((p) => (p === 'packets' ? 'none' : 'packets')),
    },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fdfbf2' }} edges={['top']}>
      <AppHeader title="Meetings" />
      <ScrollView contentContainerStyle={{ padding: 20, width: '100%', maxWidth: 880, alignSelf: 'center', gap: 18, paddingBottom: 48 }}>
        {/* 4 Clear Action Boxes (2x2 on desktop, stacked cleanly on phone) */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {actionBoxes.map((box) => {
            const isSelected = (box.key === 'survey' && activePanel === 'survey') || (box.key === 'packets' && activePanel === 'packets');
            return (
              <Pressable
                key={box.key}
                accessibilityRole="button"
                onPress={box.onPress}
                style={{
                  flexGrow: 1,
                  flexBasis: '46%',
                  minWidth: 260,
                  padding: 18,
                  borderRadius: 16,
                  backgroundColor: box.primary ? accent : isSelected ? '#f6ecd6' : '#fffdf8',
                  borderWidth: 1,
                  borderColor: box.primary ? accent : isSelected ? accent : 'rgba(189,147,72,0.34)',
                  gap: 6,
                }}
              >
                <Text style={{ fontSize: 24 }}>{box.emoji}</Text>
                <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 16, color: box.primary ? '#ffffff' : '#24201a' }}>
                  {box.title}
                </Text>
                <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13, color: box.primary ? 'rgba(255,255,255,0.88)' : '#6c5a3b' }}>
                  {box.subtitle}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {!!openError && <Text accessibilityRole="alert" style={{ color: '#a22828', fontWeight: '600' }}>{openError}</Text>}

        {/* Pre-Meeting Survey inline panel */}
        {activePanel === 'survey' && (
          <View style={{ padding: 18, borderRadius: 16, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#dfd1b5', gap: 10 }}>
            <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 16, color: '#24201a' }}>
              Pre-Meeting Survey
            </Text>
            <Text style={{ fontSize: 13.5, color: '#5c4e36', lineHeight: 20 }}>
              Share your update, attendance, and what you need help with before the next meeting so it feeds straight into Meeting Helper.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {nextMeeting && communityId && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setOpenUpdates(nextMeeting.id)}
                  style={{ minHeight: 42, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 999, backgroundColor: accent }}
                >
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#ffffff' }}>Post my check-in update</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/meeting-helper' as never)}
                style={{ minHeight: 42, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 999, backgroundColor: '#f3ebda' }}
              >
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: '#4c3e27' }}>Mark away dates on Calendar →</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Meeting Packets panel (shown on tap or below) */}
        {activePanel === 'packets' && communityId && userId && (
          <VintageMeetingPackets key={key} communityId={communityId} vintage={2027} userId={userId} />
        )}

        {/* Upcoming Meetings (chronological: Dec 20 Bumblebee Ball sits right on top of Jan 2027!) */}
        <View style={{ gap: 10 }}>
          <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 17, color: '#24201a' }}>
            Upcoming
          </Text>

          {/* Sun, Dec 20 — Shared across BOTH Legacy HIVE & Tech HIVE so remote Tech members can join too */}
          <View
            style={{
              padding: 18,
              borderRadius: 16,
              backgroundColor: '#241E17',
              borderWidth: 1.5,
              borderColor: '#BD9348',
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <View style={{ gap: 3, flex: 1, minWidth: 220 }}>
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11.5, letterSpacing: 1.4, color: '#E8C984', textTransform: 'uppercase' }}>
                  DEC 20, 2026 · 5-8PM · 10816 PASSION VINE CT + REMOTE
                </Text>
                <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 17.5, color: '#FFFDF7' }}>
                  ✨ 2026 Bumblebee Ball — Live Meeting Helper Deck
                </Text>
                <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13.5, color: '#DFD6C3', lineHeight: 19 }}>
                  OG & Tech HIVE Year-End Celebration · Run of Show, 2026 stats, live 2027 preview, awards & remote video.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/bumblebee-ball' as never)}
                style={{
                  minHeight: 42,
                  paddingHorizontal: 18,
                  justifyContent: 'center',
                  borderRadius: 999,
                  backgroundColor: '#BD9348',
                }}
              >
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#FFFFFF' }}>Open Ball Deck →</Text>
              </Pressable>
            </View>
          </View>
          {!current ? (
            <ActivityIndicator accessibilityLabel="Loading meetings" />
          ) : current.rows === null ? (
            <View style={{ gap: 8 }}>
              <Text>{current.error ? 'Could not load meetings.' : 'Choose a HIVE to see meetings.'}</Text>
              {current.error && (
                <Pressable accessibilityRole="button" onPress={() => setRetry((n) => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Text style={{ color: accent, fontWeight: '700' }}>Try again</Text>
                </Pressable>
              )}
            </View>
          ) : current.rows.length === 0 ? (
            <Text style={{ color: '#7a6b52' }}>No upcoming meetings scheduled yet.</Text>
          ) : (
            current.rows.map((meeting) => (
              <View
                key={meeting.id}
                style={{
                  padding: 18,
                  borderRadius: 16,
                  backgroundColor: '#fffdf8',
                  borderWidth: 1,
                  borderColor: 'rgba(189,147,72,0.32)',
                  gap: 10,
                }}
              >
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <View style={{ gap: 3 }}>
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 16.5, color: '#24201a' }}>{meeting.title}</Text>
                    <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13.5, color: '#6c5a3b' }}>
                      {formatDateMedium(meeting.event_date)}
                      {meeting.event_time ? ` · ${formatTime(meeting.event_time)}` : ''}
                      {meeting.location ? ` · ${meeting.location}` : ''}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => router.push({ pathname: '/(app)/vintage-meeting-guide', params: { communityId, eventId: meeting.id } } as never)}
                    style={{ minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 999, backgroundColor: accent }}
                  >
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: '#ffffff' }}>Open meeting guide</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: openUpdates === meeting.id }}
                    onPress={() => setOpenUpdates((cur) => (cur === meeting.id ? null : meeting.id))}
                    style={{ minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 999, backgroundColor: '#f3ebda' }}
                  >
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: '#4c3e27' }}>
                      Check-in updates {openUpdates === meeting.id ? '▴' : '▾'}
                    </Text>
                  </Pressable>
                  {!!meeting.meet_link && /^https:\/\//i.test(meeting.meet_link) && (
                    <Pressable
                      accessibilityRole="link"
                      onPress={() => {
                        setOpenError('');
                        void Linking.openURL(meeting.meet_link!).catch(() => setOpenError('Could not open the meeting link.'));
                      }}
                      style={{ minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 999, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#d7c8ab' }}
                    >
                      <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: accent }}>Join video</Text>
                    </Pressable>
                  )}
                </View>

                {openUpdates === meeting.id && communityId && userId && (
                  <VintageMeetingUpdates key={`${key}:${meeting.id}`} communityId={communityId} userId={userId} eventId={meeting.id} />
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
