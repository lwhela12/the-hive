import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from '../ui/SafeArea';
import { AppHeader } from '../navigation';
import { useAuth } from '../../lib/hooks/useAuth';
import { hiveAccent, hiveDisplayName, hiveTreasurerSeal } from '../../lib/hiveBrand';
import { supabase } from '../../lib/supabase';
import { VintageMemberRemoval } from './VintageMemberRemoval';
import { VintageInvitations, appOrigin } from './VintageInvitations';
import { VintageTreasurer } from './VintageTreasurer';
import { VintageInterestReview } from './VintageInterestReview';
import { VintageNewInterest } from './VintageNewInterest';
import { VintageFeedbackRecovery } from './VintageFeedbackRecovery';
import { VintageCutoverPreview } from './VintageCutoverPreview';

type Offboarding = { user_id: string; external_status: string };
type Member = { user_id: string; display_name: string; membership_state: string; role: string };
type AdminTab = 'members' | 'pending' | 'treasurer' | 'rollout';

/**
 * 2027 Admin — clean 2026-inspired tabbed layout:
 * Members | Pending | Treasurer & Invites | Rollout
 * Zero walls of text, zero confusing cross-HIVE tags.
 */
export function VintageAdminRoster() {
  const { community, communityId, session } = useAuth();
  const accent = hiveAccent(community);
  const selection = `${session?.user.id ?? ''}:${communityId ?? ''}`;
  const [tab, setTab] = useState<AdminTab>('members');
  const [result, setResult] = useState<{
    selection: string;
    members: Member[] | null;
    offboarding: Offboarding[];
    treasurerId: string | null;
    area: 'legacy' | 'tech';
    error: boolean;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    setResult(null);
    if (!communityId || !session?.user) {
      setResult({ selection, members: null, offboarding: [], treasurerId: null, area: 'legacy', error: false });
      return () => { active = false; };
    }
    void (async () => {
      try {
        const [roster, jobs, treasurer, areaRes] = await Promise.all([
          (supabase as any).rpc('hive_vintage_admin_roster', { p_community: communityId, p_vintage: 2027 }),
          (supabase as any).rpc('hive_annual_offboarding_status', { p_community: communityId, p_vintage: 2027 }),
          (supabase as any).rpc('hive_annual_treasurer', { p_community: communityId, p_vintage: 2027 }),
          (supabase as any).rpc('hive_vintage_selected_area', { p_community: communityId, p_vintage: 2027 }),
        ]);
        const error = !!roster.error || !!jobs.error || !Array.isArray(roster.data) || !Array.isArray(jobs.data);
        const treasurerId = !treasurer?.error && typeof treasurer?.data === 'string' ? treasurer.data : null;
        const area = areaRes?.data === 'tech' ? 'tech' : 'legacy';
        if (active) {
          setResult({ selection, members: error ? null : roster.data, offboarding: error ? [] : jobs.data, treasurerId, area, error });
        }
      } catch {
        if (active) setResult({ selection, members: null, offboarding: [], treasurerId: null, area: 'legacy', error: true });
      }
    })();
    return () => { active = false; };
  }, [attempt, communityId, selection, session?.user]);

  const current = result?.selection === selection ? result : null;
  const hiveLabel = hiveDisplayName(community?.name) || (current?.area === 'tech' ? 'Tech HIVE' : 'Legacy HIVE');
  const activeMembers = current?.members?.filter((m) => m.membership_state === 'active') ?? [];
  const pendingMembers = current?.members?.filter((m) => m.membership_state !== 'active') ?? [];

  const tabs: { key: AdminTab; label: string }[] = [
    { key: 'members', label: `Members (${activeMembers.length})` },
    { key: 'pending', label: `Pending (${pendingMembers.length})` },
    { key: 'treasurer', label: 'Treasurer & Invites' },
    { key: 'rollout', label: current?.area === 'tech' ? 'Dec Rollout' : 'Jan 1 Rollout' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fdfbf2' }} edges={['top']}>
      <AppHeader title="Admin" />
      <ScrollView contentContainerStyle={{ padding: 20, maxWidth: 880, width: '100%', alignSelf: 'center', gap: 16, paddingBottom: 48 }}>
        {/* Clean 2026-style Tab Bar */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {tabs.map((t) => {
            const selected = tab === t.key;
            return (
              <Pressable
                key={t.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setTab(t.key)}
                style={{
                  minHeight: 40,
                  paddingHorizontal: 14,
                  justifyContent: 'center',
                  borderRadius: 999,
                  backgroundColor: selected ? accent : '#fffdf8',
                  borderWidth: 1,
                  borderColor: selected ? accent : '#dfd1b5',
                }}
              >
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: selected ? '#ffffff' : '#4c3e27' }}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {!current ? (
          <ActivityIndicator accessibilityLabel="Loading members" />
        ) : current.members === null ? (
          <View style={{ gap: 12 }}>
            <Text style={{ color: '#493c29' }}>
              {current.error ? 'Could not open the member list.' : 'Choose a HIVE to manage its roster.'}
            </Text>
            {current.error && (
              <Pressable accessibilityRole="button" onPress={retry} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: accent, fontWeight: '700' }}>Try again</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <>
            {/* Tab 1: Active Members */}
            {tab === 'members' && (
              <View style={{ borderRadius: 16, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e5d8bd', overflow: 'hidden' }}>
                {activeMembers.length === 0 ? (
                  <Text style={{ padding: 16, color: '#7a6b52' }}>No active members yet.</Text>
                ) : (
                  activeMembers.map((member, idx) => {
                    const isTreasurer = current.treasurerId === member.user_id;
                    const badgeLabel = member.role === 'admin'
                      ? (isTreasurer ? 'ADMIN · TREASURER' : 'ADMIN')
                      : (isTreasurer ? 'TREASURER' : 'MEMBER');
                    const offboardAlert = current.offboarding.find((job) => job.user_id === member.user_id && job.external_status !== 'verified');
                    return (
                      <View
                        key={member.user_id}
                        style={{
                          paddingHorizontal: 16,
                          paddingVertical: 13,
                          borderTopWidth: idx === 0 ? 0 : 1,
                          borderColor: '#f1e8d6',
                          gap: 6,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                            {isTreasurer && (
                              <Image
                                source={hiveTreasurerSeal(community?.slug ?? null)}
                                style={{ width: 34, height: 34 }}
                                contentFit="contain"
                                accessibilityLabel={`${hiveLabel} 2027 Treasurer seal`}
                              />
                            )}
                            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 15, color: '#24201a' }}>{member.display_name}</Text>
                          </View>
                          <View
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 4,
                              borderRadius: 999,
                              backgroundColor: isTreasurer || member.role === 'admin' ? accent : '#f3ebda',
                            }}
                          >
                            <Text
                              style={{
                                fontFamily: 'Lato_700Bold',
                                fontSize: 10.5,
                                letterSpacing: 0.6,
                                color: isTreasurer || member.role === 'admin' ? '#ffffff' : '#5c4b2f',
                              }}
                            >
                              {badgeLabel}
                            </Text>
                          </View>
                        </View>
                        {offboardAlert && (
                          <Text accessibilityRole="alert" style={{ fontSize: 12.5, color: '#8a3427' }}>
                            External access follow-up pending ({offboardAlert.external_status}).
                          </Text>
                        )}
                        {member.role !== 'admin' && session?.user.id && communityId && (
                          <VintageMemberRemoval
                            communityId={communityId}
                            actorId={session.user.id}
                            memberId={member.user_id}
                            revoked={member.membership_state === 'revoked'}
                            onRemoved={retry}
                          />
                        )}
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* Tab 2: Pending & Interest */}
            {tab === 'pending' && communityId && session?.user.id && (
              <View style={{ gap: 14 }}>
                <View style={{ borderRadius: 16, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#e5d8bd', overflow: 'hidden' }}>
                  {pendingMembers.length === 0 ? (
                    <Text style={{ padding: 16, color: '#7a6b52' }}>No pending members.</Text>
                  ) : (
                    pendingMembers.map((member, idx) => (
                      <View
                        key={member.user_id}
                        style={{
                          paddingHorizontal: 16,
                          paddingVertical: 13,
                          borderTopWidth: idx === 0 ? 0 : 1,
                          borderColor: '#f1e8d6',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 15, color: '#24201a' }}>{member.display_name}</Text>
                        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: '#fdf3dc' }}>
                          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11, color: '#8e6f35' }}>PENDING</Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
                <VintageNewInterest key={`new-interest:${selection}`} communityId={communityId} userId={session.user.id} />
                <VintageInterestReview key={`interest:${selection}`} communityId={communityId} userId={session.user.id} />
              </View>
            )}

            {/* Tab 3: Treasurer & Invites */}
            {tab === 'treasurer' && communityId && session?.user.id && (
              <View style={{ gap: 14 }}>
                <VintageTreasurer key={`treasurer:${selection}`} communityId={communityId} userId={session.user.id} members={current.members} />
                <VintageInvitations key={selection} communityId={communityId} userId={session.user.id} />
                <VintageFeedbackRecovery key={`feedback:${selection}`} communityId={communityId} userId={session.user.id} />
              </View>
            )}

            {/* Tab 4: December / January Rollout */}
            {tab === 'rollout' && communityId && session?.user.id && (
              <VintageCutoverPreview key={`cutover:${selection}`} area={current.area} appOrigin={appOrigin() ?? 'https://fixture.invalid'} />
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
