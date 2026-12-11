/**
 * Consent-based meeting transcript rehearsal (Legacy Otter + Tech Google Meet).
 *
 * Enforces:
 * 1. Explicit recording consent before any transcript is processed.
 * 2. Mandatory speaker-name verification against real HIVE members before an
 *    action item can be assigned (never guesses an owner from an unverified label).
 * 3. Zero real notifications during rehearsal or review.
 */

export type TranscriptSource = 'otter_rehearsal' | 'google_meet_authorized';

export type TranscriptSegment = {
  id: string;
  speakerLabel: string;
  timestamp: string;
  text: string;
};

export type SpeakerMapping = {
  speakerLabel: string;
  memberId: string | null;
  memberDisplayName: string | null;
  verified: boolean;
};

export type CandidateAction = {
  sourceId: string;
  speakerLabel: string;
  description: string;
  dueDate: string | null;
};

export type MeetingTranscriptFixture = {
  id: string;
  area: 'legacy' | 'tech';
  communityId: string;
  meetingId: string;
  title: string;
  source: TranscriptSource;
  consentRecorded: boolean;
  authorizedArtifact: boolean;
  segments: TranscriptSegment[];
  candidateActions: CandidateAction[];
};

export type ReviewedMeetingAction = {
  sourceId: string;
  meeting_id: string;
  community_id: string;
  description: string;
  assigned_to: string;
  due_date: string | null;
  completed: false;
  result: 'queued';
  verifiedSpeakerLabel: string;
  notificationsSent: 0;
};

export const LEGACY_COMMUNITY_FIXTURE_ID = '11111111-1111-4111-8111-111111111111';
export const TECH_COMMUNITY_FIXTURE_ID = '22222222-2222-4222-8222-222222222222';

export const LEGACY_OTTER_REHEARSAL_FIXTURE: MeetingTranscriptFixture = {
  id: 'rehearsal-legacy-otter-01',
  area: 'legacy',
  communityId: LEGACY_COMMUNITY_FIXTURE_ID,
  meetingId: '33333333-3333-4333-8333-333333333301',
  title: 'Legacy HIVE January Rehearsal (Otter)',
  source: 'otter_rehearsal',
  consentRecorded: true,
  authorizedArtifact: true,
  segments: [
    { id: 's1', speakerLabel: 'Speaker 1', timestamp: '00:00:08', text: 'Everyone consented to a short Otter rehearsal recording for our 2027 task test.' },
    { id: 's2', speakerLabel: 'Speaker 2', timestamp: '00:00:24', text: 'I can draft the February Love Week kickoff note and share the checklist by February 5.' },
    { id: 's3', speakerLabel: 'Speaker 3', timestamp: '00:00:41', text: 'Great — let us verify speaker names first before assigning that task.' },
  ],
  candidateActions: [
    {
      sourceId: '44444444-4444-4444-8444-444444444401',
      speakerLabel: 'Speaker 2',
      description: 'Draft February Love Week kickoff note and share checklist',
      dueDate: '2027-02-05',
    },
  ],
};

export const TECH_MEET_ARTIFACT_FIXTURE: MeetingTranscriptFixture = {
  id: 'rehearsal-tech-meet-01',
  area: 'tech',
  communityId: TECH_COMMUNITY_FIXTURE_ID,
  meetingId: '33333333-3333-4333-8333-333333333302',
  title: 'Tech HIVE January Check-In (Authorized Google Meet Artifact)',
  source: 'google_meet_authorized',
  consentRecorded: true,
  authorizedArtifact: true,
  segments: [
    { id: 't1', speakerLabel: 'Meet: Devon', timestamp: '00:01:12', text: 'This Google Meet transcript artifact is authorized for Tech HIVE 2027.' },
    { id: 't2', speakerLabel: 'Meet: Jordan', timestamp: '00:01:35', text: 'I will publish the Tech HIVE January tool links to Things We Know by January 22.' },
  ],
  candidateActions: [
    {
      sourceId: '44444444-4444-4444-8444-444444444402',
      speakerLabel: 'Meet: Jordan',
      description: 'Publish Tech HIVE January tool links to Things We Know',
      dueDate: '2027-01-22',
    },
  ],
};

export function distinctSpeakers(fixture: MeetingTranscriptFixture): string[] {
  return [...new Set(fixture.segments.map((s) => s.speakerLabel))];
}

/**
 * Produces a reviewed action ONLY when:
 * - recording consent is confirmed,
 * - artifact is authorized for the matching HIVE source,
 * - speaker-to-member mapping is explicitly verified against an active member of this HIVE.
 */
export function buildReviewedActionFromTranscript(input: {
  fixture: MeetingTranscriptFixture;
  candidateSourceId: string;
  speakerMappings: SpeakerMapping[];
  activeMemberIds: string[];
}): { ok: true; action: ReviewedMeetingAction } | { ok: false; reason: string } {
  const { fixture, candidateSourceId, speakerMappings, activeMemberIds } = input;
  if (!fixture.consentRecorded) {
    return { ok: false, reason: 'Recording consent must be confirmed before reviewing transcript actions.' };
  }
  if (!fixture.authorizedArtifact) {
    return { ok: false, reason: 'Transcript artifact is not authorized for this HIVE.' };
  }
  if (fixture.area === 'tech' && fixture.source !== 'google_meet_authorized') {
    return { ok: false, reason: 'Tech HIVE uses authorized Google Meet artifacts.' };
  }
  if (fixture.area === 'legacy' && fixture.source !== 'otter_rehearsal') {
    return { ok: false, reason: 'Legacy HIVE rehearsal requires a consent-based Otter transcript.' };
  }

  const candidate = fixture.candidateActions.find((a) => a.sourceId === candidateSourceId);
  if (!candidate) {
    return { ok: false, reason: 'Candidate action was not found in this transcript.' };
  }

  const mapping = speakerMappings.find((m) => m.speakerLabel === candidate.speakerLabel);
  if (!mapping || !mapping.verified || !mapping.memberId) {
    return { ok: false, reason: `Verify the speaker name for "${candidate.speakerLabel}" before assigning an action.` };
  }
  if (!activeMemberIds.includes(mapping.memberId)) {
    return { ok: false, reason: 'Assigned owner must be an active 2027 member of this HIVE.' };
  }

  return {
    ok: true,
    action: {
      sourceId: candidate.sourceId,
      meeting_id: fixture.meetingId,
      community_id: fixture.communityId,
      description: candidate.description,
      assigned_to: mapping.memberId,
      due_date: candidate.dueDate,
      completed: false,
      result: 'queued',
      verifiedSpeakerLabel: mapping.speakerLabel,
      notificationsSent: 0,
    },
  };
}
