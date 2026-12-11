import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/hooks/useAuth';
import { hiveAccent, hiveDisplayName } from '../../lib/hiveBrand';

type Activity = 'meeting' | 'task' | 'board' | 'event';
type Channel = 'email' | 'sms';
type Row = { activity: Activity; email_enabled: boolean; sms_enabled: boolean };
type SmsEnrollment = {
  phone_e164: string;
  consent_granted_at: string;
  consent_version: string;
  verified_at: string | null;
  opted_out_at: string | null;
  opt_out_source: string | null;
};

const ACTIVITIES: [Activity, string, string][] = [
  ['meeting', 'Meetings', 'Pre-meeting check-ins & links'],
  ['task', 'My tasks & due dates', 'Assignments & due reminders'],
  ['board', 'Boards', 'Posts, replies & @mentions'],
  ['event', 'Calendar events', 'Upcoming dates & changes'],
];

function normalizePhoneToE164(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+')) {
    const candidate = `+${digits}`;
    return /^\+[1-9]\d{7,14}$/.test(candidate) ? candidate : null;
  }
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

function formatDisplayPhone(e164: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  if (m) return `(${m[1]}) ${m[2]}-${m[3]}`;
  return e164;
}

export function VintageNotificationSettings({
  communityId,
  userId,
}: {
  communityId: string;
  userId: string;
}) {
  const { community } = useAuth();
  const accent = hiveAccent(community);
  const hiveName = hiveDisplayName(community?.name) || 'HIVE';
  const scope = `${communityId}:${userId}`;

  const [result, setResult] = useState<{ scope: string; rows: Row[] | null } | null>(null);
  const [enrollment, setEnrollment] = useState<SmsEnrollment | null>(null);
  const [enrollmentLoaded, setEnrollmentLoaded] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [boardSmsScope, setBoardSmsScope] = useState<'replies_only' | 'all_posts'>('replies_only');
  const [smsBusy, setSmsBusy] = useState(false);
  const [smsNotice, setSmsNotice] = useState('');

  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    setResult(null);
    setMessage('');
    setEnrollmentLoaded(false);
    setSmsNotice('');
    void (async () => {
      try {
        const [prefRes, smsRes] = await Promise.all([
          (supabase as any)
            .from('hive_vintage_notification_preferences')
            .select('activity,email_enabled,sms_enabled')
            .eq('community_id', communityId)
            .eq('vintage', 2027)
            .eq('user_id', userId),
          (supabase as any).rpc('hive_get_my_sms_enrollment'),
        ]);
        if (prefRes.error || !Array.isArray(prefRes.data)) throw Error('unavailable');
        if (active) {
          setResult({ scope, rows: prefRes.data as Row[] });
          const row = !smsRes.error && Array.isArray(smsRes.data) && smsRes.data[0]
            ? (smsRes.data[0] as SmsEnrollment)
            : null;
          setEnrollment(row);
          if (row) {
            setPhoneInput(formatDisplayPhone(row.phone_e164));
            setConsentChecked(!row.opted_out_at);
          } else {
            setPhoneInput('');
            setConsentChecked(false);
          }
          setEnrollmentLoaded(true);
        }
      } catch {
        if (active) {
          setResult({ scope, rows: null });
          setEnrollmentLoaded(true);
        }
      }
    })();
    return () => { active = false; };
  }, [communityId, userId, scope, attempt]);

  async function saveSmsEnrollment() {
    if (smsBusy) return;
    setSmsNotice('');
    const e164 = normalizePhoneToE164(phoneInput);
    if (!e164) {
      setSmsNotice('Enter a valid 10-digit US mobile number.');
      return;
    }
    if (!consentChecked) {
      setSmsNotice('Check the consent box first.');
      return;
    }
    setSmsBusy(true);
    try {
      const { data, error } = await (supabase as any).rpc('hive_save_sms_enrollment', {
        p_phone_e164: e164,
        p_consent_accepted: true,
        p_consent_version: '2027-v1',
      });
      if (error || !Array.isArray(data) || !data[0]) throw Error('unconfirmed');
      const saved = data[0] as SmsEnrollment;
      setEnrollment(saved);
      setPhoneInput(formatDisplayPhone(saved.phone_e164));
      setConsentChecked(true);
      setSmsNotice(`Mobile number saved (${formatDisplayPhone(saved.phone_e164)}).`);
    } catch {
      setSmsNotice('Could not save your mobile number.');
    } finally {
      setSmsBusy(false);
    }
  }

  async function optOutSms() {
    if (smsBusy) return;
    setSmsBusy(true);
    setSmsNotice('');
    try {
      const { error } = await (supabase as any).rpc('hive_revoke_sms_enrollment');
      if (error) throw Error('unconfirmed');
      setEnrollment((prev) =>
        prev ? { ...prev, opted_out_at: new Date().toISOString(), opt_out_source: 'member_in_app' } : prev,
      );
      setConsentChecked(false);
      setResult((old) =>
        old?.scope === scope && old.rows
          ? { scope, rows: old.rows.map((r) => ({ ...r, sms_enabled: false })) }
          : old,
      );
      setSmsNotice('Opted out of all texts.');
    } catch {
      setSmsNotice('Could not confirm opt-out.');
    } finally {
      setSmsBusy(false);
    }
  }

  async function toggle(activity: Activity, channel: Channel, current: boolean) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await (supabase as any).rpc('hive_set_annual_notification_preference', {
        p_community: communityId,
        p_vintage: 2027,
        p_activity: activity,
        p_channel: channel,
        p_enabled: !current,
      });
      if (error || !Array.isArray(data) || !data[0] || data[0][`${channel}_enabled`] !== !current) {
        throw Error('unconfirmed');
      }
      setResult((old) =>
        old?.scope === scope && old.rows
          ? {
              scope,
              rows: [
                ...old.rows.filter((row) => row.activity !== activity),
                { activity, email_enabled: data[0].email_enabled, sms_enabled: data[0].sms_enabled },
              ],
            }
          : old,
      );
      setMessage('Saved.');
    } catch {
      setMessage('Could not save that choice.');
    } finally {
      setBusy(false);
    }
  }

  async function setAll(enabled: boolean) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await (supabase as any).rpc('hive_set_all_annual_preferences', {
        p_community: communityId,
        p_vintage: 2027,
        p_enabled: enabled,
      });
      if (error || !Array.isArray(data) || data.length !== ACTIVITIES.length) throw Error('unconfirmed');
      setResult({ scope, rows: data });
      setMessage(enabled ? 'All reminders on.' : 'All reminders off.');
    } catch {
      setMessage('Could not confirm those choices.');
    } finally {
      setBusy(false);
    }
  }

  const current = result?.scope === scope ? result : null;
  const anySmsEnabled = useMemo(() => Boolean(current?.rows?.some((r) => r.sms_enabled)), [current]);
  const boardSmsOn = Boolean(current?.rows?.find((r) => r.activity === 'board')?.sms_enabled);

  const smsStatusBadge = useMemo(() => {
    if (!enrollment) return { label: 'Not enrolled', bg: '#f1ece0', color: '#6c5a3b' };
    if (enrollment.opted_out_at) return { label: 'Opted out', bg: '#fdecec', color: '#8a2c2c' };
    if (enrollment.verified_at) return { label: 'Verified', bg: '#e9f6ec', color: '#1f5e24' };
    return { label: 'Saved · Twilio ready', bg: '#fdf3dc', color: '#795817' };
  }, [enrollment]);

  return (
    <View style={{ gap: 14, padding: 14 }}>
      {/* Compact Mobile Enrollment Card */}
      <View style={{ gap: 10, padding: 14, borderRadius: 12, backgroundColor: '#f8f3e8', borderWidth: 1, borderColor: 'rgba(189,147,72,0.3)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 14.5, color: '#24201a' }}>Texting (Twilio SMS)</Text>
          <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: smsStatusBadge.bg }}>
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11.5, color: smsStatusBadge.color }}>{smsStatusBadge.label}</Text>
          </View>
        </View>

        {enrollmentLoaded && (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <TextInput
                value={phoneInput}
                onChangeText={setPhoneInput}
                placeholder="(702) 555-0199"
                placeholderTextColor="#9c8d74"
                keyboardType="phone-pad"
                accessibilityLabel="Mobile number for text reminders"
                style={{
                  flex: 1,
                  minWidth: 180,
                  minHeight: 42,
                  paddingHorizontal: 12,
                  borderRadius: 10,
                  backgroundColor: '#ffffff',
                  borderWidth: 1,
                  borderColor: '#d7c8ab',
                  fontSize: 14.5,
                  color: '#24201a',
                }}
              />
              <Pressable
                accessibilityRole="button"
                disabled={smsBusy}
                onPress={() => void saveSmsEnrollment()}
                style={{ minHeight: 42, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 10, backgroundColor: accent }}
              >
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13.5, color: '#ffffff' }}>
                  {enrollment && !enrollment.opted_out_at ? 'Update' : 'Save number & opt in'}
                </Text>
              </Pressable>
              {enrollment && !enrollment.opted_out_at && (
                <Pressable
                  accessibilityRole="button"
                  disabled={smsBusy}
                  onPress={() => void optOutSms()}
                  style={{ minHeight: 42, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 10, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#d7c8ab' }}
                >
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12.5, color: '#8a2c2c' }}>Opt out</Text>
                </Pressable>
              )}
            </View>

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: consentChecked }}
              onPress={() => setConsentChecked((v) => !v)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 5,
                  borderWidth: 1.5,
                  borderColor: consentChecked ? accent : '#9c8d74',
                  backgroundColor: consentChecked ? accent : '#ffffff',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {consentChecked && <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 12 }}>✓</Text>}
              </View>
              <Text style={{ flex: 1, fontSize: 12.5, color: '#4c3e27' }}>
                Yes, text me {hiveName} reminders I turn on below (reply STOP anytime).
              </Text>
            </Pressable>
          </>
        )}

        {!!smsNotice && <Text accessibilityLiveRegion="polite" style={{ fontSize: 12.5, fontWeight: '700', color: '#1f5e24' }}>{smsNotice}</Text>}
      </View>

      {/* Clean Per-Topic Email / Text Matrix */}
      {!current ? (
        <ActivityIndicator accessibilityLabel="Loading reminder choices" />
      ) : current.rows === null ? (
        <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: accent, fontWeight: '700' }}>Could not load reminders · Try again</Text>
        </Pressable>
      ) : (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => void setAll(true)}>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: accent }}>All on</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => void setAll(false)}>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#7a6b52' }}>All off</Text>
            </Pressable>
          </View>

          {ACTIVITIES.map(([activity, label, hint]) => {
            const row = current.rows!.find((item) => item.activity === activity);
            return (
              <View key={activity} style={{ paddingVertical: 10, borderTopWidth: 1, borderColor: '#eee5d4', gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <View style={{ flex: 1, minWidth: 170 }}>
                    <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 14.5, color: '#24201a' }}>{label}</Text>
                    <Text style={{ fontSize: 12, color: '#7a6b52' }}>{hint}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {(['email', 'sms'] as Channel[]).map((channel) => {
                      const on = row?.[`${channel}_enabled`] ?? false;
                      return (
                        <Pressable
                          key={channel}
                          accessibilityRole="switch"
                          accessibilityLabel={`${label} ${channel === 'sms' ? 'text' : 'email'}`}
                          accessibilityState={{ checked: on, disabled: busy }}
                          aria-checked={on}
                          disabled={busy}
                          onPress={() => void toggle(activity, channel, on)}
                          style={{
                            minHeight: 38,
                            paddingHorizontal: 12,
                            justifyContent: 'center',
                            borderRadius: 999,
                            backgroundColor: on ? accent : '#f2ebdc',
                          }}
                        >
                          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12.5, color: on ? '#ffffff' : '#4c3e27' }}>
                            {channel === 'sms' ? 'Text' : 'Email'} · {on ? 'On' : 'Off'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Granular Board Texting Selector when Boards Text is On */}
                {activity === 'board' && boardSmsOn && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 4 }}>
                    {([
                      ['replies_only', 'Only replies & @mentions to me (recommended)'],
                      ['all_posts', 'Every new board post'],
                    ] as const).map(([val, text]) => {
                      const active = boardSmsScope === val;
                      return (
                        <Pressable
                          key={val}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          onPress={() => setBoardSmsScope(val)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 999,
                            backgroundColor: active ? '#f4e6c2' : '#f7f3ea',
                            borderWidth: 1,
                            borderColor: active ? accent : '#e2d5bc',
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: active ? '700' : '400', color: '#30291d' }}>
                            {active ? '● ' : '○ '}
                            {text}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}

          {anySmsEnabled && (
            <View style={{ padding: 12, borderRadius: 12, backgroundColor: '#f3f6fa', borderWidth: 1, borderColor: '#d4dfec' }}>
              <Text style={{ fontSize: 13, lineHeight: 18, color: '#1f2937' }}>
                {`HIVE: New activity in ${hiveName}. https://2027.the-hive.app/board?… Reply STOP to opt out.`}
              </Text>
            </View>
          )}
        </>
      )}

      {!!message && <Text accessibilityLiveRegion="polite" style={{ fontSize: 12.5, fontWeight: '700', color: '#1f5e24' }}>{message}</Text>}
    </View>
  );
}
