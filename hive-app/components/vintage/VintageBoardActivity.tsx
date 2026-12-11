import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/hooks/useAuth';
import { accentPalette, hiveAccent } from '../../lib/hiveBrand';
import { formatDateShort } from '../../lib/dateUtils';

type Activity = {
  kind: 'post' | 'reply' | 'event';
  board_key: 'help' | 'approved' | 'discussion' | null;
  post_id: string | null;
  reply_id: string | null;
  event_id: string | null;
  title: string;
  occurred_at: string;
};

/** Activity stays available regardless of notification preferences. */
export function VintageBoardActivity({ communityId, userId }: { communityId: string; userId: string }) {
  const router = useRouter();
  const { community } = useAuth();
  const palette = accentPalette(hiveAccent(community));
  const key = `${communityId}:${userId}`;
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; rows: Activity[] | null; failed: boolean } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setResult(null);
      void (async () => {
        try {
          const { data, error } = await (supabase as any).rpc('hive_vintage_board_activity', {
            p_community: communityId,
            p_vintage: 2027,
          });
          if (error || !Array.isArray(data)) throw Error('Activity unavailable');
          if (active) setResult({ key, rows: data as Activity[], failed: false });
        } catch {
          if (active) setResult({ key, rows: null, failed: true });
        }
      })();
      return () => {
        active = false;
      };
    }, [communityId, key, attempt]),
  );

  const current = result?.key === key ? result : null;
  const count = current?.rows?.length ?? 0;

  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4, maxWidth: 1240, width: '100%', alignSelf: 'center' }}>
      <View
        style={{
          backgroundColor: '#FFFDF8',
          borderWidth: 1,
          borderColor: palette.line(0.55),
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: 6,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((value) => !value)}
          style={{ minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons name="sparkles-outline" size={16} color={palette.ink} />
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: '#313130' }}>
              Recent HIVE activity
            </Text>
            {current && !current.failed && (
              <View
                style={{
                  backgroundColor: palette.wash,
                  borderRadius: 999,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                }}
              >
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11, color: palette.ink }}>{count}</Text>
              </View>
            )}
            {!open && current?.rows?.[0] ? (
              <Text numberOfLines={1} style={{ fontFamily: 'Lato_400Regular', fontSize: 13, color: '#6b6254', flex: 1 }}>
                · {current.rows[0].title}
              </Text>
            ) : null}
          </View>
          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: palette.ink }}>
            {open ? 'Hide ▴' : 'Show ▾'}
          </Text>
        </Pressable>

        {open && (
          <View style={{ gap: 6, paddingTop: 6, paddingBottom: 8, borderTopWidth: 1, borderColor: palette.line(0.35) }}>
            <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 12, color: '#6c5a3b' }}>
              Posts, replies, and events in this HIVE.
            </Text>
            {!current ? (
              <ActivityIndicator accessibilityLabel="Loading HIVE activity" />
            ) : current.failed ? (
              <>
                <Text accessibilityRole="alert" style={{ color: '#a22828' }}>Could not load HIVE activity.</Text>
                <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={{ minHeight: 40, justifyContent: 'center' }}>
                  <Text style={{ fontFamily: 'Lato_700Bold', color: palette.ink }}>Try again</Text>
                </Pressable>
              </>
            ) : !current.rows?.length ? (
              <Text style={{ color: '#6c5a3b' }}>No HIVE activity yet.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled>
                {current.rows.map((row) => (
                  <Pressable
                    key={`${row.kind}:${row.reply_id ?? row.post_id ?? row.event_id}`}
                    accessibilityRole="link"
                    onPress={() => {
                      if (row.kind === 'event' && row.event_id) {
                        router.push({ pathname: '/(app)/vintage-event', params: { communityId, eventId: row.event_id } } as never);
                      } else if (row.board_key && row.post_id) {
                        router.push({
                          pathname: '/(app)/board',
                          params: { communityId, board: row.board_key, postId: row.post_id, ...(row.reply_id ? { replyId: row.reply_id } : {}) },
                        } as never);
                      }
                    }}
                    style={{
                      minHeight: 40,
                      paddingVertical: 6,
                      borderBottomWidth: 1,
                      borderColor: '#eee6d4',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <Text numberOfLines={1} style={{ fontFamily: 'Lato_400Regular', color: '#30291d', flex: 1 }}>
                      {row.kind === 'reply' ? 'Reply in ' : row.kind === 'event' ? 'Event: ' : 'Post: '}
                      <Text style={{ fontFamily: 'Lato_700Bold' }}>{row.title}</Text>
                    </Text>
                    <Text style={{ fontFamily: 'Lato_400Regular', color: '#6c5a3b', fontSize: 12 }}>
                      {formatDateShort(row.occurred_at)}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        )}
      </View>
    </View>
  );
}
