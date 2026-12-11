import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import {
  formatCents,
  reconcileHoneyPotFeed,
  SYNTHETIC_HONEY_POT_FEED,
  SYNTHETIC_PROVIDER_REPORTED_BALANCE_CENTS,
  type ProviderFeedEvent,
} from '../../lib/honeyPotReconciliation';
import { formatDateMedium } from '../../lib/dateUtils';
import { useAuth } from '../../lib/hooks/useAuth';
import { hiveAccent, hiveDisplayName, hiveTreasurerSeal } from '../../lib/hiveBrand';
import { supabase } from '../../lib/supabase';

/**
 * Read-only 2027 Honey Pot screen — Build Standard clean layout:
 * - Zero walls of text: scannable balance hero, 4 stat tiles, clean ledger rows.
 * - Prototype feed verification tools tucked behind a collapsed drawer.
 */
export function VintageHoneyPotPrototype() {
  const { community, communityId } = useAuth();
  const isTech = community?.slug === 'tech';
  const accent = hiveAccent(community);
  const hiveName = hiveDisplayName(community?.name) || (isTech ? 'Tech HIVE' : 'Legacy HIVE');

  const [treasurerName, setTreasurerName] = useState<string | null>(null);
  const [extraEvents, setExtraEvents] = useState<ProviderFeedEvent[]>([]);
  const [reportedOffsetCents, setReportedOffsetCents] = useState(0);
  const [toolsOpen, setToolsOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setTreasurerName(null);
    if (!communityId) return () => { active = false; };
    void (async () => {
      try {
        const [tRes, dirRes] = await Promise.all([
          (supabase as any).rpc('hive_annual_treasurer', { p_community: communityId, p_vintage: 2027 }),
          (supabase as any).rpc('hive_vintage_member_directory', { p_community: communityId, p_vintage: 2027 }),
        ]);
        const tid = !tRes?.error && typeof tRes?.data === 'string' ? tRes.data : null;
        const members = !dirRes?.error && Array.isArray(dirRes?.data) ? dirRes.data : [];
        const matched = tid ? members.find((m: { user_id: string; display_name: string }) => m.user_id === tid) : null;
        if (active) setTreasurerName(matched?.display_name ?? null);
      } catch {
        if (active) setTreasurerName(null);
      }
    })();
    return () => { active = false; };
  }, [communityId]);

  const ledger = useMemo(
    () =>
      reconcileHoneyPotFeed(
        [...SYNTHETIC_HONEY_POT_FEED, ...extraEvents],
        SYNTHETIC_PROVIDER_REPORTED_BALANCE_CENTS + reportedOffsetCents,
      ),
    [extraEvents, reportedOffsetCents],
  );

  function replayDuplicate() {
    setExtraEvents((prev) => [...prev, { ...SYNTHETIC_HONEY_POT_FEED[0], receivedAt: new Date().toISOString() }]);
  }

  const cardBg = '#fffdf8';
  const border = isTech ? 'rgba(1,31,70,0.16)' : 'rgba(189,147,72,0.34)';
  const reconciled = ledger.reconciliationStatus === 'reconciled';

  const stats = [
    { label: 'Incoming', value: formatCents(ledger.grossIncomingCents), color: '#1f5e24' },
    { label: 'Outgoing', value: `-${formatCents(ledger.totalOutgoingCents)}`, color: '#8a3427' },
    { label: 'Fees', value: `-${formatCents(ledger.totalFeesCents)}`, color: '#6c5a3b' },
    { label: 'Refunds', value: `-${formatCents(ledger.totalRefundsCents)}`, color: '#6c5a3b' },
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16, maxWidth: 840, width: '100%', alignSelf: 'center', paddingBottom: 40 }}>
      {/* Balance + Treasurer Hero (5-second test) */}
      <View
        style={{
          padding: 20,
          borderRadius: 18,
          backgroundColor: cardBg,
          borderWidth: 1,
          borderColor: border,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Image
            source={hiveTreasurerSeal(community?.slug ?? null)}
            style={{ width: 64, height: 64 }}
            contentFit="contain"
            accessibilityLabel={`${hiveName} Treasurer 2027 seal`}
          />
          <View style={{ gap: 4 }}>
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: '#7a6b52' }}>
              Current balance
            </Text>
            <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 32, color: '#24201a' }}>
              {formatCents(ledger.computedBalanceCents)}
            </Text>
          </View>
        </View>

        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <View style={{ paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: accent }}>
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: '#ffffff' }}>
              {treasurerName ? `Treasurer · ${treasurerName}` : 'Treasurer · Unassigned'}
            </Text>
          </View>
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 999,
              backgroundColor: reconciled ? '#e8f5ea' : '#fdecec',
            }}
          >
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11.5, color: reconciled ? '#1f5e24' : '#a22828' }}>
              {reconciled
                ? '✓ Auto-synced · Read-only'
                : `⚠ Discrepancy ${formatCents(ledger.discrepancyCents)}`}
            </Text>
          </View>
        </View>
      </View>

      {/* 4 Compact Stat Tiles */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {stats.map((s) => (
          <View
            key={s.label}
            style={{
              flex: 1,
              minWidth: 135,
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: 14,
              backgroundColor: cardBg,
              borderWidth: 1,
              borderColor: border,
              gap: 3,
            }}
          >
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, color: '#8a7a60' }}>
              {s.label}
            </Text>
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 18, color: s.color }}>
              {s.value}
            </Text>
          </View>
        ))}
      </View>

      {/* Scannable Activity Ledger */}
      <View style={{ borderRadius: 16, backgroundColor: cardBg, borderWidth: 1, borderColor: border, overflow: 'hidden' }}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderColor: '#efe6d5', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 15, color: '#24201a' }}>
            Activity ({ledger.rows.length})
          </Text>
          <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 12, color: '#8a7a60' }}>
            Preview feed · Mercury ready
          </Text>
        </View>
        {ledger.rows.map((row, idx) => (
          <View
            key={row.eventId}
            style={{
              paddingHorizontal: 16,
              paddingVertical: 13,
              borderTopWidth: idx === 0 ? 0 : 1,
              borderColor: '#f2eadb',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 14.5, color: '#24201a' }} numberOfLines={1}>
                {row.description.replace(/\s*\(synthetic\)/gi, '')}
              </Text>
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 12.5, color: '#7a6b52' }}>
                {formatDateMedium(row.occurredAt.slice(0, 10))} · {row.counterpartyLabel.replace(/\s*\(synthetic\)/gi, '')}
                {row.isLateEvent ? ' · Settled late' : ''}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 15, color: row.signedCents >= 0 ? '#1f5e24' : '#8a3427' }}>
                {row.signedCents >= 0 ? `+${formatCents(row.signedCents)}` : formatCents(row.signedCents)}
              </Text>
              <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 11.5, color: '#8a7a60' }}>
                Bal {formatCents(row.runningBalanceCents)}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Collapsible Feed Audit & Test Controls (hidden by default so members see zero clutter) */}
      <View style={{ borderRadius: 14, backgroundColor: '#f6efe0', borderWidth: 1, borderColor: '#e5d8bd', overflow: 'hidden' }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setToolsOpen((v) => !v)}
          style={{ minHeight: 44, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12.5, color: '#6c5a3b' }}>
            Feed audit &amp; preview tests ({ledger.audit.duplicatesIgnored.length} duplicates ignored · {ledger.audit.lateEventsProcessed.length} late settled)
          </Text>
          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: accent }}>
            {toolsOpen ? 'Hide ▴' : 'Show ▾'}
          </Text>
        </Pressable>
        {toolsOpen && (
          <View style={{ padding: 14, paddingTop: 4, gap: 10 }}>
            <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 12.5, color: '#5c4e36' }}>
              Mercury read-only feed: {reconciled ? `Reconciled (${formatCents(ledger.providerReportedBalanceCents)})` : `Discrepancy flagged (${formatCents(ledger.discrepancyCents)})`}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                onPress={replayDuplicate}
                style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#d9c9a8' }}
              >
                <Text style={{ color: '#30291d', fontWeight: '600', fontSize: 13 }}>Replay duplicate event</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setReportedOffsetCents((n) => (n === 0 ? 2500 : 0))}
                style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#d9c9a8' }}
              >
                <Text style={{ color: '#30291d', fontWeight: '600', fontSize: 13 }}>
                  {reportedOffsetCents === 0 ? 'Simulate provider mismatch' : 'Restore matching balance'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
