import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { readVintageProfile, saveVintageProfile, type VintageProfileDraft } from '../../lib/vintageProfile';
import type { VintageArea } from '../../lib/vintageBoardTypes';
import { useAuth } from '../../lib/hooks/useAuth';
import { hiveAccent, hiveDisplayName, hiveTreasurerSeal } from '../../lib/hiveBrand';
import { supabase } from '../../lib/supabase';
import { Avatar } from '../ui/Avatar';
import { BeeProgressArc } from '../profile/BeeProgressArc';
import { ProfileShowcase } from '../profile/ProfileShowcase';
import { VintageIdentityEditor } from './VintageIdentityEditor';

const blank: VintageProfileDraft = {
  introduction: '',
  focus: '',
  help_needed: '',
  ask_me_about: '',
  share_scope: 'hive',
  birthday_month_day: '',
};

const MONTHS = [
  ['01', 'January'], ['02', 'February'], ['03', 'March'], ['04', 'April'],
  ['05', 'May'], ['06', 'June'], ['07', 'July'], ['08', 'August'],
  ['09', 'September'], ['10', 'October'], ['11', 'November'], ['12', 'December'],
] as const;

function parseMonthDay(mmdd: string): { month: string; day: string } {
  const m = /^(\d{2})-(\d{2})$/.exec((mmdd || '').trim());
  if (!m) return { month: '', day: '' };
  return { month: m[1], day: String(Number(m[2])) };
}

function formatMonthDayLabel(mmdd: string): string {
  const m = /^(\d{2})-(\d{2})$/.exec((mmdd || '').trim());
  if (!m) return '';
  const found = MONTHS.find(([code]) => code === m[1]);
  return found ? `${found[1]} ${Number(m[2])}` : mmdd;
}

export function VintageProfileEditor({
  communityId,
  vintage,
  userId,
  area,
}: {
  communityId: string;
  vintage: number;
  userId: string;
  area: VintageArea;
}) {
  const { profile, community } = useAuth();
  const accent = hiveAccent(community);
  const hiveName = hiveDisplayName(community?.name) || (area === 'tech' ? 'Tech HIVE' : 'Legacy HIVE');
  const key = `${communityId}:${vintage}:${userId}`;

  const [draft, setDraft] = useState<VintageProfileDraft>(blank);
  const [revision, setRevision] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [isTreasurer, setIsTreasurer] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const scopeRef = useRef(key);
  scopeRef.current = key;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setNotice('');
    setLoadedKey('');
    void (async () => {
      try {
        const [row, tRes] = await Promise.all([
          readVintageProfile(communityId, vintage, userId),
          (supabase as any).rpc('hive_annual_treasurer', { p_community: communityId, p_vintage: 2027 }),
        ]);
        if (!active) return;
        setDraft(
          row
            ? {
                introduction: row.introduction,
                focus: row.focus,
                help_needed: row.help_needed,
                ask_me_about: row.ask_me_about,
                share_scope: row.share_scope,
                birthday_month_day: row.birthday_month_day,
              }
            : blank,
        );
        setRevision(row?.updated_at ?? null);
        setIsTreasurer(!tRes?.error && tRes?.data === userId);
        setLoadedKey(key);
      } catch {
        if (active) setError('Could not load your profile.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [communityId, vintage, userId, key, attempt]);

  const completionPct = useMemo(() => {
    const items = [draft.introduction, draft.focus, draft.help_needed, draft.ask_me_about, draft.birthday_month_day];
    const filled = items.filter((v) => v.trim().length > 0).length;
    return Math.round((filled / items.length) * 100);
  }, [draft]);

  const { month: bdayMonth, day: bdayDay } = parseMonthDay(draft.birthday_month_day);
  function updateBirthday(nextMonth: string, nextDay: string) {
    if (!nextMonth && !nextDay) {
      setDraft((old) => ({ ...old, birthday_month_day: '' }));
      return;
    }
    const dayNum = Math.min(31, Math.max(1, Number(nextDay.replace(/\D/g, '')) || 1));
    if (!nextMonth) return;
    setDraft((old) => ({ ...old, birthday_month_day: `${nextMonth}-${String(dayNum).padStart(2, '0')}` }));
  }

  async function save() {
    if (saving || loadedKey !== key) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const row = await saveVintageProfile(communityId, vintage, userId, draft, revision);
      if (scopeRef.current === key) {
        setRevision(row.updated_at);
        setNotice('Profile saved.');
        setEditing(false);
      }
    } catch (e) {
      if (scopeRef.current === key) {
        setError(e instanceof Error ? e.message : 'Could not save your profile.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading || (loadedKey !== key && !error)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator accessibilityLabel="Loading profile" />
      </View>
    );
  }
  if (loadedKey !== key) {
    return (
      <View style={{ padding: 24, gap: 12 }}>
        <Text accessibilityRole="alert">{error}</Text>
        <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: accent, fontWeight: '700' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const fields: { key: Exclude<keyof VintageProfileDraft, 'share_scope' | 'birthday_month_day'>; label: string; limit: number }[] = [
    { key: 'introduction', label: 'A little about me', limit: 2000 },
    { key: 'focus', label: area === 'legacy' ? 'What I’m working toward' : 'What I’m building or exploring', limit: 2000 },
    { key: 'help_needed', label: area === 'legacy' ? 'Where I’m stuck' : 'Feedback or help I need', limit: 2000 },
    { key: 'ask_me_about', label: 'Ask me about', limit: 500 },
  ];

  const bdayLabel = formatMonthDayLabel(draft.birthday_month_day);

  return (
    <ScrollView contentContainerStyle={{ padding: 20, maxWidth: 1020, width: '100%', alignSelf: 'center', gap: 20, paddingBottom: 48 }}>
      {/* Top Hero — matches the warm 2026 Profile personality */}
      <View style={{ alignItems: 'center', gap: 10 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            backgroundColor: '#fdf3dc',
            borderWidth: 1,
            borderColor: 'rgba(222,193,129,0.5)',
            borderRadius: 999,
            paddingHorizontal: 14,
            paddingVertical: 5,
          }}
        >
          <Text style={{ fontSize: 11 }}>🛠</Text>
          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 10, letterSpacing: 1.1, textTransform: 'uppercase', color: '#8e6f35' }}>
            Backstage · only you see this page
          </Text>
        </View>

        <View style={{ alignItems: 'center' }}>
          <BeeProgressArc profileCompletionPercent={completionPct} />
          <View style={{ marginTop: -26 }}>
            <Avatar name={profile?.name || 'HIVE member'} url={profile?.avatar_url} size={76} />
          </View>
        </View>

        <View style={{ alignItems: 'center', gap: 4 }}>
          <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 24, color: '#24201a' }}>
            {profile?.name || 'Your 2027 Profile'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13.5, color: '#7a6b52' }}>
              {hiveName} · {vintage} · {draft.share_scope === 'both' ? 'Shared with Legacy & Tech' : `${hiveName} only`}
            </Text>
            {isTreasurer && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: accent }}>
                <Image source={hiveTreasurerSeal(community?.slug ?? null)} style={{ width: 18, height: 18 }} contentFit="contain" />
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11.5, color: '#ffffff' }}>2027 Treasurer</Text>
              </View>
            )}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => { setEditing((v) => !v); setNotice(''); setError(''); }}
          style={{
            minHeight: 42,
            paddingHorizontal: 18,
            justifyContent: 'center',
            borderRadius: 999,
            backgroundColor: editing ? '#eee6d4' : accent,
          }}
        >
          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: editing ? '#30291d' : '#ffffff' }}>
            {editing ? 'Preview honeycomb profile' : 'Edit my 2027 profile'}
          </Text>
        </Pressable>

        {!!notice && (
          <Text accessibilityLiveRegion="polite" style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: '#1f5e24' }}>
            {notice}
          </Text>
        )}
      </View>

      {!editing ? (
        <ProfileShowcase
          knownFor={draft.ask_me_about}
          bio={draft.introduction}
          showEmptyCells
          honeycombItems={[
            { label: 'Title', value: isTreasurer ? '2027 Treasurer' : `${hiveName} Member` },
            { label: 'Project', value: draft.focus },
            { label: 'Birthday', value: bdayLabel || null },
            { label: 'Fun fact 1', value: draft.help_needed ? `Help needed: ${draft.help_needed}` : null },
          ]}
        />
      ) : (
        <View style={{ gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          <View style={{ padding: 18, borderRadius: 16, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e5d8bd', gap: 12 }}>
            <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 16, color: '#24201a' }}>Photo &amp; Name</Text>
            <VintageIdentityEditor />
          </View>

          <View style={{ padding: 18, borderRadius: 16, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e5d8bd', gap: 14 }}>
            <Text style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 16, color: '#24201a' }}>About You</Text>
            {fields.map((field) => (
              <View key={field.key} style={{ gap: 6 }}>
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#30291d' }}>{field.label}</Text>
                <TextInput
                  accessibilityLabel={field.label}
                  value={draft[field.key]}
                  onChangeText={(value) => setDraft((old) => ({ ...old, [field.key]: value }))}
                  maxLength={field.limit}
                  multiline
                  style={{
                    borderWidth: 1,
                    borderColor: '#d7c8ab',
                    borderRadius: 10,
                    padding: 12,
                    minHeight: 76,
                    backgroundColor: '#ffffff',
                    textAlignVertical: 'top',
                    color: '#24201a',
                  }}
                />
              </View>
            ))}

            {/* Friendly Month + Day Birthday Picker (no raw MM-DD codes!) */}
            <View style={{ gap: 8 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#30291d' }}>
                Birthday (optional{bdayLabel ? ` · ${bdayLabel}` : ''})
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {MONTHS.map(([code, label]) => {
                  const active = bdayMonth === code;
                  return (
                    <Pressable
                      key={code}
                      accessibilityRole="button"
                      onPress={() => updateBirthday(active ? '' : code, bdayDay || '1')}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        borderRadius: 999,
                        backgroundColor: active ? accent : '#f4ecdb',
                      }}
                    >
                      <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: active ? '#ffffff' : '#4c3e27' }}>
                        {label.slice(0, 3)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {!!bdayMonth && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13, color: '#6c5a3b' }}>Day of month:</Text>
                  <TextInput
                    accessibilityLabel="Birthday day"
                    value={bdayDay}
                    onChangeText={(v) => updateBirthday(bdayMonth, v)}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="12"
                    style={{
                      width: 68,
                      minHeight: 40,
                      paddingHorizontal: 12,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: '#d7c8ab',
                      backgroundColor: '#ffffff',
                      textAlign: 'center',
                      color: '#24201a',
                    }}
                  />
                  <Pressable onPress={() => updateBirthday('', '')} style={{ paddingHorizontal: 10, paddingVertical: 6 }}>
                    <Text style={{ fontSize: 12.5, color: '#8a3427', fontWeight: '600' }}>Clear</Text>
                  </Pressable>
                </View>
              )}
            </View>

            <View style={{ gap: 8 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#30291d' }}>Who can see your 2027 profile?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {([
                  { value: 'hive', label: `${hiveName} only` },
                  { value: 'both', label: 'Legacy & Tech HIVE' },
                ] as const).map((option) => {
                  const selected = draft.share_scope === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => setDraft((old) => ({ ...old, share_scope: option.value }))}
                      style={{
                        minHeight: 44,
                        justifyContent: 'center',
                        borderWidth: 1,
                        borderColor: selected ? accent : '#d7c8ab',
                        borderRadius: 10,
                        paddingHorizontal: 14,
                        backgroundColor: selected ? accent : '#ffffff',
                      }}
                    >
                      <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: selected ? '#ffffff' : '#30291d' }}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {!!error && <Text accessibilityRole="alert" style={{ color: '#a22828', fontWeight: '600' }}>{error}</Text>}

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void save()}
              style={{
                minHeight: 46,
                justifyContent: 'center',
                alignItems: 'center',
                paddingHorizontal: 20,
                backgroundColor: accent,
                borderRadius: 12,
                opacity: saving ? 0.6 : 1,
              }}
            >
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 15, color: '#ffffff' }}>
                {saving ? 'Saving…' : 'Save 2027 profile'}
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </ScrollView>
  );
}
