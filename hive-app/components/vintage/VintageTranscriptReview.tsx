import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  buildReviewedActionFromTranscript,
  distinctSpeakers,
  LEGACY_OTTER_REHEARSAL_FIXTURE,
  TECH_MEET_ARTIFACT_FIXTURE,
  type ReviewedMeetingAction,
  type SpeakerMapping,
} from '../../lib/meetingTranscriptRehearsal';
import { formatDateMedium } from '../../lib/dateUtils';

type MemberOption = { id: string; name: string };

export function VintageTranscriptReview({
  area,
  members = [],
  onPromoteAction,
}: {
  area: 'legacy' | 'tech';
  members?: MemberOption[];
  onPromoteAction?: (action: ReviewedMeetingAction) => Promise<string> | string;
}) {
  const fixture = area === 'legacy' ? LEGACY_OTTER_REHEARSAL_FIXTURE : TECH_MEET_ARTIFACT_FIXTURE;
  const speakers = distinctSpeakers(fixture);
  const effectiveMembers = members.length
    ? members
    : area === 'legacy'
      ? [
          { id: '00000000-0000-4000-8000-000000000011', name: 'Maya (Legacy member)' },
          { id: '00000000-0000-4000-8000-000000000012', name: 'Jordan (Dual member)' },
        ]
      : [
          { id: '00000000-0000-4000-8000-000000000013', name: 'Devon (Tech member)' },
          { id: '00000000-0000-4000-8000-000000000012', name: 'Jordan (Dual member)' },
        ];

  const [mappings, setMappings] = useState<SpeakerMapping[]>(() =>
    speakers.map((speakerLabel) => ({
      speakerLabel,
      memberId: null,
      memberDisplayName: null,
      verified: false,
    })),
  );
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  function assignSpeaker(speakerLabel: string, member: MemberOption) {
    setMappings((prev) =>
      prev.map((m) =>
        m.speakerLabel === speakerLabel
          ? { ...m, memberId: member.id, memberDisplayName: member.name, verified: false }
          : m,
      ),
    );
    setError('');
  }

  function toggleVerify(speakerLabel: string) {
    setMappings((prev) =>
      prev.map((m) =>
        m.speakerLabel === speakerLabel && m.memberId
          ? { ...m, verified: !m.verified }
          : m,
      ),
    );
    setError('');
  }

  async function queueAction(sourceId: string) {
    setError('');
    setStatus('');
    const checked = buildReviewedActionFromTranscript({
      fixture,
      candidateSourceId: sourceId,
      speakerMappings: mappings,
      activeMemberIds: effectiveMembers.map((m) => m.id),
    });
    if (!checked.ok) {
      setError(checked.reason);
      return;
    }
    if (onPromoteAction) {
      const receipt = await onPromoteAction(checked.action);
      setStatus(`Queued to synthetic DNA adapter (${receipt}). Zero real notifications sent.`);
    } else {
      setStatus('Reviewed action verified locally. Live DNA connection is off pending signed-in integration proof; zero notifications sent.');
    }
  }

  return (
    <View style={{ padding: 14, borderRadius: 10, backgroundColor: '#f8f3e8', borderWidth: 1, borderColor: '#dfd1b5', gap: 10 }}>
      <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: '700', color: '#30291d' }}>
        {area === 'legacy' ? 'Otter transcript rehearsal (consent-based)' : 'Authorized Google Meet transcript review'}
      </Text>
      <Text style={{ color: '#6c5a3b' }}>
        Consent recorded: {fixture.consentRecorded ? 'Yes' : 'No'} · Live DNA connection: Off (synthetic rehearsal only · no real notifications).
      </Text>

      <View style={{ gap: 6 }}>
        <Text style={{ fontWeight: '700', color: '#30291d' }}>1. Verify speakers before assigning</Text>
        {mappings.map((mapping) => (
          <View key={mapping.speakerLabel} style={{ padding: 10, backgroundColor: '#fffdf8', borderRadius: 8, borderWidth: 1, borderColor: '#dfd1b5', gap: 6 }}>
            <Text style={{ fontWeight: '700', color: '#30291d' }}>
              {mapping.speakerLabel} → {mapping.memberDisplayName ?? 'Unassigned'} {mapping.verified ? '✓ Verified' : '(Not verified)'}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {effectiveMembers.map((member) => (
                <Pressable
                  key={member.id}
                  accessibilityRole="button"
                  onPress={() => assignSpeaker(mapping.speakerLabel, member)}
                  style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 6, backgroundColor: mapping.memberId === member.id ? '#6C521A' : '#EEE6D4' }}
                >
                  <Text style={{ color: mapping.memberId === member.id ? 'white' : '#30291d' }}>{member.name}</Text>
                </Pressable>
              ))}
              {mapping.memberId && (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: mapping.verified }}
                  onPress={() => toggleVerify(mapping.speakerLabel)}
                  style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 6, backgroundColor: mapping.verified ? '#2c6e31' : '#e6dcc5' }}
                >
                  <Text style={{ color: mapping.verified ? 'white' : '#30291d', fontWeight: '600' }}>
                    {mapping.verified ? '☑ Verified' : '☐ Confirm speaker'}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ))}
      </View>

      <View style={{ gap: 6 }}>
        <Text style={{ fontWeight: '700', color: '#30291d' }}>2. Reviewed actions</Text>
        {fixture.candidateActions.map((candidate) => (
          <View key={candidate.sourceId} style={{ padding: 10, backgroundColor: '#fffdf8', borderRadius: 8, borderWidth: 1, borderColor: '#dfd1b5', gap: 4 }}>
            <Text style={{ fontWeight: '700', color: '#30291d' }}>{candidate.description}</Text>
            <Text style={{ color: '#6c5a3b' }}>
              Spoken by {candidate.speakerLabel}{candidate.dueDate ? ` · Due ${formatDateMedium(candidate.dueDate)}` : ''}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void queueAction(candidate.sourceId)}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#6C521A', alignSelf: 'flex-start' }}
            >
              <Text style={{ color: 'white', fontWeight: '700' }}>Send reviewed action to Dashboard (synthetic)</Text>
            </Pressable>
          </View>
        ))}
      </View>

      {!!error && <Text accessibilityRole="alert" style={{ color: '#A22828' }}>{error}</Text>}
      {!!status && <Text accessibilityLiveRegion="polite" style={{ color: '#1f5e24', fontWeight: '600' }}>{status}</Text>}
    </View>
  );
}
