/**
 * December preview link and January 1 welcome communication planner.
 *
 * Strictly decoupled from access activation: simulating or sending a message
 * NEVER invites, activates, copies a profile, or grants preview access.
 * All sends remain simulated until Nat approves exact recipients, copy, time,
 * and confirms zero unintended access changes.
 */

export type CutoverArea = 'legacy' | 'tech';
export type CutoverPhase = 'december_preview' | 'january_welcome';

export type CutoverRecipient = {
  memberId: string;
  displayName: string;
  email: string;
  kind: 'returning' | 'new' | 'dual' | 'late';
  inviteUrl: string | null;
  hasPreviewGrant: boolean;
};

export type CutoverCommunicationPlan = {
  id: string;
  area: CutoverArea;
  vintage: 2027;
  phase: CutoverPhase;
  scheduledPacific: string;
  subject: string;
  body: string;
  recipients: CutoverRecipient[];
  /** Explicit invariant: communications never mutate access or profiles. */
  accessChanges: 'none';
  profileChanges: 'none';
  approvalStatus: 'pending_nat_approval' | 'approved_for_simulation_only';
  liveDeliveryBlocked: true;
};

export type SimulatedDeliveryReceipt = {
  planId: string;
  phase: CutoverPhase;
  area: CutoverArea;
  simulatedAt: string;
  deliveredCount: number;
  skippedCount: number;
  accessChanges: 'none';
  entries: {
    email: string;
    status: 'simulated_only' | 'skipped_no_link';
    subject: string;
    linkIncluded: boolean;
  }[];
};

/** Legacy interest closes at midnight Pacific entering Jan 1, 2027; Tech stays rolling throughout 2027. */
export const LEGACY_2027_INTEREST_CUTOFF_UTC = '2027-01-01T08:00:00.000Z';
export const TECH_2027_INTEREST_CUTOFF_UTC = '2028-01-01T08:00:00.000Z';

export function isInterestOpenForArea(area: CutoverArea, nowIso: string): boolean {
  const now = Date.parse(nowIso);
  if (!Number.isFinite(now)) return false;
  const cutoff = Date.parse(
    area === 'legacy' ? LEGACY_2027_INTEREST_CUTOFF_UTC : TECH_2027_INTEREST_CUTOFF_UTC,
  );
  return now < cutoff;
}

export function buildCutoverPlan(input: {
  id: string;
  area: CutoverArea;
  phase: CutoverPhase;
  scheduledPacific: string;
  recipients: CutoverRecipient[];
  appOrigin: string;
}): CutoverCommunicationPlan {
  const hiveName = input.area === 'legacy' ? 'Legacy HIVE' : 'Tech HIVE';
  const isDecember = input.phase === 'december_preview';
  const subject = isDecember
    ? input.area === 'tech'
      ? 'Tech HIVE 2027 early access for our December meeting'
      : `${hiveName} 2027 preview link (Bumblebee Ball preview)`
    : `Welcome to ${hiveName} 2027`;
  const body = isDecember
    ? input.area === 'tech'
      ? [
          'Tech HIVE is moving onto the new 2027 app for our December meeting (while Legacy HIVE opens January 1).',
          'Use your personal invitation link with your verified email address to open Tech HIVE 2027, enroll for text reminders in Settings, and view the new read-only Honey Pot.',
          'If you are returning from 2026, you still choose per HIVE whether to carry selected profile fields, start fresh, or decline (leaving 2026 untouched).',
          `Tech HIVE 2027 origin: ${input.appOrigin}`,
        ].join('\n\n')
      : [
          `You are invited to preview ${hiveName} 2027 ahead of the new year.`,
          'Use your personal invitation link with your verified email address.',
          'If you are returning from 2026, you choose per HIVE whether to carry selected profile fields, start fresh, or decline (leaving 2026 untouched).',
          'Note: this December preview is separate from the January 1 cutover and does not copy any profile details automatically.',
          `Preview origin: ${input.appOrigin}`,
        ].join('\n\n')
    : [
        `Happy New Year — ${hiveName} 2027 is open.`,
        'Sign in with the same email address you used to accept your 2027 invitation.',
        '2026 stays intact in its own vintage; nothing was bulk-copied without your choice.',
        `2027 home: ${input.appOrigin}`,
      ].join('\n\n');

  return {
    id: input.id,
    area: input.area,
    vintage: 2027,
    phase: input.phase,
    scheduledPacific: input.scheduledPacific,
    subject,
    body,
    recipients: input.recipients.map((r) => ({ ...r })),
    accessChanges: 'none',
    profileChanges: 'none',
    approvalStatus: 'pending_nat_approval',
    liveDeliveryBlocked: true,
  };
}

/**
 * Simulates a communication batch without invoking any network mail provider
 * and without touching memberships, preview grants, or profiles.
 */
export function simulateCutoverSend(
  plan: CutoverCommunicationPlan,
  opts: { approvedForSimulation: boolean; nowIso?: string },
): SimulatedDeliveryReceipt {
  if (!opts.approvedForSimulation) {
    throw new Error('Explicit review approval is required even for simulation.');
  }
  if (plan.accessChanges !== 'none' || plan.profileChanges !== 'none') {
    throw new Error('Cutover messaging must remain decoupled from access and profile changes.');
  }
  const entries = plan.recipients.map((recipient) => {
    if (plan.phase === 'december_preview' && !recipient.inviteUrl) {
      return {
        email: recipient.email,
        status: 'skipped_no_link' as const,
        subject: plan.subject,
        linkIncluded: false,
      };
    }
    return {
      email: recipient.email,
      status: 'simulated_only' as const,
      subject: plan.subject,
      linkIncluded: !!recipient.inviteUrl,
    };
  });
  return {
    planId: plan.id,
    phase: plan.phase,
    area: plan.area,
    simulatedAt: opts.nowIso ?? new Date().toISOString(),
    deliveredCount: entries.filter((e) => e.status === 'simulated_only').length,
    skippedCount: entries.filter((e) => e.status === 'skipped_no_link').length,
    accessChanges: 'none',
    entries,
  };
}
