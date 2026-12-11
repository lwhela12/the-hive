import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { AppHeader } from '../navigation';
import { SafeAreaView } from '../ui/SafeArea';
import { Avatar } from '../ui/Avatar';
import { ProfileShowcase } from '../profile/ProfileShowcase';
import { useAuth } from '../../lib/hooks/useAuth';
import { hiveAccent, hiveDisplayName, hiveTreasurerSeal } from '../../lib/hiveBrand';
import { supabase } from '../../lib/supabase';

const memberHoneycombCell = require('../../assets/generated/member-honeycomb-cell.png');
const memberHoneycombCellMe = require('../../assets/generated/member-honeycomb-cell-me.png');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthDay(mmdd?: string): string {
  if (!mmdd) return '';
  const m = /^(\d{2})-(\d{2})$/.exec(mmdd.trim());
  if (!m) return mmdd;
  const monthIdx = Number(m[1]) - 1;
  const day = Number(m[2]);
  if (monthIdx < 0 || monthIdx > 11 || !day) return mmdd;
  return `${MONTHS[monthIdx]} ${day}`;
}

type Member = {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  introduction: string;
  focus: string;
  help_needed: string;
  ask_me_about: string;
  birthday_month_day?: string;
};

export function VintageMembers() {
  const { community, communityId, session } = useAuth();
  const { width } = useWindowDimensions();
  const accent = hiveAccent(community);
  const hiveName = hiveDisplayName(community?.name) || 'HIVE';
  const key = `${session?.user.id ?? ''}:${communityId ?? ''}`;

  const [result, setResult] = useState<{
    key: string;
    members: Member[] | null;
    treasurerId: string | null;
    error: boolean;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Member | null>(null);

  useEffect(() => {
    let active = true;
    setResult(null);
    setSelected(null);
    if (!communityId || !session?.user) {
      setResult({ key, members: null, treasurerId: null, error: false });
      return () => { active = false; };
    }
    void (async () => {
      try {
        const [directory, birthdays, treasurer] = await Promise.all([
          (supabase as any).rpc('hive_vintage_member_directory', { p_community: communityId, p_vintage: 2027 }),
          (supabase as any).rpc('hive_vintage_birthdays', { p_community: communityId, p_vintage: 2027 }),
          (supabase as any).rpc('hive_annual_treasurer', { p_community: communityId, p_vintage: 2027 }),
        ]);
        const failed = !!directory.error || !!birthdays.error;
        const byUser = new Map<string, string>(
          (birthdays.data ?? []).map((row: { user_id: string; birthday_month_day: string }) => [
            row.user_id,
            row.birthday_month_day,
          ]),
        );
        const treasurerId = !treasurer?.error && typeof treasurer?.data === 'string' ? treasurer.data : null;
        if (active) {
          setResult({
            key,
            members: failed
              ? null
              : (directory.data ?? []).map((member: Member) => ({
                  ...member,
                  birthday_month_day: byUser.get(member.user_id) ?? '',
                })),
            treasurerId,
            error: failed,
          });
        }
      } catch {
        if (active) setResult({ key, members: null, treasurerId: null, error: true });
      }
    })();
    return () => { active = false; };
  }, [communityId, key, session?.user, attempt]);

  const current = result?.key === key ? result : null;
  const filtered = useMemo(() => {
    const list = current?.members ?? [];
    const needle = query.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((m) =>
      [m.display_name, m.focus, m.ask_me_about, m.introduction, m.help_needed]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [current?.members, query]);

  // Staggered honeycomb grid math inspired by the 2026 HIVE directory
  const availableWidth = Math.min(Math.max(width - 260, 320), 960);
  const cols = width >= 1120 ? 3 : width >= 620 ? 2 : 1;
  const cellW = cols === 1 ? Math.min(width - 48, 290) : Math.min(Math.floor((availableWidth - 40) / cols), 272);
  const cellH = Math.round(cellW * 0.88);
  const colStep = Math.round(cellW * 0.84);
  const rowStep = Math.round(cellH * 0.96);

  if (selected) {
    const isTreasurer = current?.treasurerId === selected.user_id;
    const bday = formatMonthDay(selected.birthday_month_day);
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#fdfbf2' }} edges={['top']}>
        <AppHeader title="Members" />
        <ScrollView contentContainerStyle={{ padding: 20, maxWidth: 1020, width: '100%', alignSelf: 'center', gap: 18, paddingBottom: 40 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSelected(null)}
            style={{ alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#f3ebda' }}
          >
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#4c3e27' }}>← All {hiveName} members</Text>
          </Pressable>

          <View style={{ alignItems: 'center', gap: 8 }}>
            <Avatar name={selected.display_name} url={selected.avatar_url} size={84} />
            <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 24, color: '#24201a' }}>
              {selected.display_name}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: '#f3ebda' }}>
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: '#5c4b2f' }}>{hiveName} · 2027</Text>
              </View>
              {isTreasurer && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: accent }}>
                  <Image source={hiveTreasurerSeal(community?.slug ?? null)} style={{ width: 20, height: 20 }} contentFit="contain" />
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: '#ffffff' }}>2027 Treasurer</Text>
                </View>
              )}
            </View>
          </View>

          <ProfileShowcase
            knownFor={selected.ask_me_about}
            bio={selected.introduction}
            honeycombItems={[
              { label: 'Project', value: selected.focus },
              { label: 'Birthday', value: bday || null },
              { label: 'Fun fact 1', value: selected.help_needed ? `Help needed: ${selected.help_needed}` : null },
              { label: 'Title', value: isTreasurer ? '2027 Treasurer' : `${hiveName} Member` },
            ]}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const totalRows = cols === 1 ? filtered.length : Math.ceil(filtered.length / cols);
  const gridHeight = cols === 1
    ? filtered.length * (cellH + 14)
    : totalRows * rowStep + Math.round(cellH * 0.55);
  const gridWidth = cols === 1 ? cellW : (cols - 1) * colStep + cellW;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fdfbf2' }} edges={['top']}>
      <AppHeader title="Members" />
      <ScrollView contentContainerStyle={{ padding: 20, maxWidth: 1020, width: '100%', alignSelf: 'center', gap: 18, paddingBottom: 48 }}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${hiveName} members…`}
          placeholderTextColor="#9c8d74"
          accessibilityLabel="Search members"
          style={{
            minHeight: 44,
            paddingHorizontal: 16,
            borderRadius: 999,
            backgroundColor: '#ffffff',
            borderWidth: 1,
            borderColor: '#e2d5bc',
            fontSize: 14.5,
            color: '#24201a',
          }}
        />

        {!current ? (
          <ActivityIndicator accessibilityLabel="Loading members" />
        ) : current.members === null ? (
          <View style={{ gap: 12 }}>
            <Text>{current.error ? 'Could not open the member directory.' : 'Choose a HIVE to see its members.'}</Text>
            {current.error && (
              <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: accent, fontWeight: '700' }}>Try again</Text>
              </Pressable>
            )}
          </View>
        ) : filtered.length === 0 ? (
          <Text style={{ color: '#7a6b52', textAlign: 'center', paddingVertical: 24 }}>
            {query.trim() ? 'No members match that search.' : 'No members listed yet.'}
          </Text>
        ) : (
          <View style={{ alignItems: 'center' }}>
            <View style={{ width: gridWidth, height: gridHeight, position: 'relative' }}>
              {filtered.map((member, index) => {
                const isMe = member.user_id === session?.user.id;
                const isTreasurer = current.treasurerId === member.user_id;
                const col = cols === 1 ? 0 : index % cols;
                const row = cols === 1 ? index : Math.floor(index / cols);
                const left = cols === 1 ? 0 : col * colStep;
                const stagger = cols > 1 && col % 2 === 1 ? Math.round(cellH * 0.48) : 0;
                const top = cols === 1 ? index * (cellH + 14) : row * rowStep + stagger;
                const bday = formatMonthDay(member.birthday_month_day);

                return (
                  <Pressable
                    key={member.user_id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${member.display_name}`}
                    onPress={() => setSelected(member)}
                    style={{
                      position: 'absolute',
                      left,
                      top,
                      width: cellW,
                      height: cellH,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Image
                      source={isMe ? memberHoneycombCellMe : memberHoneycombCell}
                      contentFit="fill"
                      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
                    />
                    {isTreasurer && (
                      <Image
                        source={hiveTreasurerSeal(community?.slug ?? null)}
                        style={{ position: 'absolute', top: 18, right: 26, width: 38, height: 38 }}
                        contentFit="contain"
                        accessibilityLabel={`${hiveName} 2027 Treasurer seal`}
                      />
                    )}
                    <View style={{ alignItems: 'center', paddingHorizontal: 38, gap: 4 }}>
                      <Avatar name={member.display_name} url={member.avatar_url} size={50} />
                      <Text
                        numberOfLines={1}
                        style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 15, color: '#2b2419', textAlign: 'center' }}
                      >
                        {isMe ? `${member.display_name.split(' ')[0]} (you)` : member.display_name}
                      </Text>
                      {isTreasurer && (
                        <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 10.5, letterSpacing: 0.4, textTransform: 'uppercase', color: '#795817' }}>
                          2027 Treasurer
                        </Text>
                      )}
                      {!!bday && (
                        <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 11.5, color: '#7a6337' }}>
                          Birthday: {bday}
                        </Text>
                      )}
                      {!!member.focus?.trim() && (
                        <Text
                          numberOfLines={2}
                          style={{ fontFamily: 'Lato_400Regular', fontSize: 11.5, lineHeight: 15, color: '#4c3e27', textAlign: 'center', marginTop: 2 }}
                        >
                          {member.focus}
                        </Text>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
