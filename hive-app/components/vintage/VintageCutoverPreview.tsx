import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  buildCutoverPlan,
  simulateCutoverSend,
  type CutoverArea,
  type CutoverPhase,
  type SimulatedDeliveryReceipt,
} from '../../lib/annualCutoverPlanner';

type Props = {
  area: CutoverArea;
  appOrigin: string;
  syntheticRecipients?: { memberId: string; displayName: string; email: string; kind: 'returning' | 'new' | 'dual' | 'late'; inviteUrl: string | null; hasPreviewGrant: boolean }[];
};

const DEFAULT_FIXTURE_RECIPIENTS = [
  { memberId: 'fixture-returning', displayName: 'Maya (returning)', email: 'maya@example.invalid', kind: 'returning' as const, inviteUrl: 'https://fixture.invalid/annual-invite?token=11111111-1111-4111-8111-111111111111', hasPreviewGrant: true },
  { memberId: 'fixture-new', displayName: 'Devon (new)', email: 'devon@example.invalid', kind: 'new' as const, inviteUrl: 'https://fixture.invalid/annual-invite?token=22222222-2222-4222-8222-222222222222', hasPreviewGrant: false },
];

export function VintageCutoverPreview({ area, appOrigin, syntheticRecipients = DEFAULT_FIXTURE_RECIPIENTS }: Props) {
  const [phase, setPhase] = useState<CutoverPhase>('december_preview');
  const [receipt, setReceipt] = useState<SimulatedDeliveryReceipt | null>(null);
  const [error, setError] = useState('');

  const plan = useMemo(() => buildCutoverPlan({
    id: `plan-${area}-${phase}`,
    area,
    phase,
    scheduledPacific: phase === 'december_preview'
      ? area === 'tech'
        ? 'Dec 2026 · Tech HIVE December meeting early access (via preview grant; Legacy stays Jan 1)'
        : 'Dec 15, 2026 · 6pm PT (Bumblebee Ball preview — not cutover)'
      : 'Jan 1, 2027 · 9am PT (Welcome only — separate from access start)',
    recipients: syntheticRecipients,
    appOrigin,
  }), [area, phase, syntheticRecipients, appOrigin]);

  function runSimulation() {
    setError('');
    try {
      setReceipt(simulateCutoverSend(plan, { approvedForSimulation: true }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Simulation could not run.');
    }
  }

  return (
    <View style={{ padding: 16, borderRadius: 12, backgroundColor: '#fffdf8', borderWidth: 1, borderColor: '#dfd1b5', gap: 10 }}>
      <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '700', color: '#30291d' }}>
        December preview &amp; January 1 welcome (simulated only)
      </Text>
      <Text style={{ color: '#6c5a3b' }}>
        Messaging is decoupled from membership activation. Live sending is blocked until Nat approves recipients, copy, send time, and confirms access rules.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {([
          ['december_preview', 'December preview link'],
          ['january_welcome', 'January 1 welcome'],
        ] as const).map(([value, label]) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: phase === value }}
            onPress={() => { setPhase(value); setReceipt(null); }}
            style={{
              minHeight: 44,
              justifyContent: 'center',
              paddingHorizontal: 12,
              borderRadius: 8,
              backgroundColor: phase === value ? '#6C521A' : '#EEE6D4',
            }}
          >
            <Text style={{ color: phase === value ? 'white' : '#30291d', fontWeight: '600' }}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ padding: 12, backgroundColor: '#f8f3e8', borderRadius: 8, gap: 6 }}>
        <Text style={{ fontWeight: '700', color: '#30291d' }}>Decision sheet (pending Nat’s approval)</Text>
        <Text style={{ color: '#30291d' }}>Subject: {plan.subject}</Text>
        <Text style={{ color: '#30291d' }}>Scheduled time: {plan.scheduledPacific}</Text>
        <Text style={{ color: '#30291d' }}>Recipients ({plan.recipients.length}): {plan.recipients.map(r => `${r.displayName} <${r.email}>`).join(', ')}</Text>
        <Text style={{ color: '#30291d' }}>Access changes: None (activation is managed separately)</Text>
        <Text style={{ color: '#30291d' }}>Profile changes: None (members choose per HIVE on invite acceptance)</Text>
        <Text style={{ color: '#6c5a3b' }}>{plan.body}</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={runSimulation}
        style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#6C521A', alignSelf: 'flex-start' }}
      >
        <Text style={{ color: 'white', fontWeight: '700' }}>Simulate send (no mail delivered)</Text>
      </Pressable>

      {!!error && <Text accessibilityRole="alert" style={{ color: '#A22828' }}>{error}</Text>}
      {receipt && (
        <View style={{ padding: 10, backgroundColor: '#edf7ed', borderRadius: 8, gap: 4 }}>
          <Text accessibilityLiveRegion="polite" style={{ fontWeight: '700', color: '#1f5e24' }}>
            Simulation recorded: {receipt.deliveredCount} simulated, {receipt.skippedCount} skipped. Zero real emails sent; zero access changes.
          </Text>
          {receipt.entries.map((entry) => (
            <Text key={entry.email} style={{ color: '#30291d' }}>
              • {entry.email}: {entry.status === 'simulated_only' ? 'Simulated only' : 'Skipped (missing link)'}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}
