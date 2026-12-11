import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { createHiveTaskGateway } from '../supabase/functions/_shared/hiveTaskGateway.mjs';
import { createHiveTaskHttp } from '../supabase/functions/_shared/hiveTaskHttp.mjs';
import { createHiveSyntheticTaskProvider } from '../supabase/functions/_shared/hiveSyntheticTaskProvider.mjs';
import { transferReviewedMeetingAction } from '../supabase/functions/_shared/hiveMeetingPilotTransfer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-m2d-'));
const loadTs = (rel, name) => {
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const file = path.join(tmp, `${name}.mjs`);
  fs.writeFileSync(file, outputText);
  return import(pathToFileURL(file).href);
};

const rehearsal = await loadTs('lib/meetingTranscriptRehearsal.ts', 'rehearsal');
const taskView = await loadTs('lib/hiveTaskView.ts', 'taskView');
fs.rmSync(tmp, { recursive: true, force: true });

const LEGACY_ID = rehearsal.LEGACY_COMMUNITY_FIXTURE_ID;
const TECH_ID = rehearsal.TECH_COMMUNITY_FIXTURE_ID;

const U_LEGACY = '00000000-0000-4000-8000-000000000011';
const U_DUAL   = '00000000-0000-4000-8000-000000000012';
const U_TECH   = '00000000-0000-4000-8000-000000000013';
const U_EXPIRED = '00000000-0000-4000-8000-000000000014';

// Synthetic JWT-shaped tokens (non-secret local test fixtures)
const tok = (sub) => `hdr.${Buffer.from(sub).toString('base64url')}.sig`;
const activeAccess = new Map([
  [`${tok(U_LEGACY)}:${LEGACY_ID}:2027`, { subject: U_LEGACY, project: 'legacy-2027' }],
  [`${tok(U_DUAL)}:${LEGACY_ID}:2027`, { subject: U_DUAL, project: 'legacy-2027' }],
  [`${tok(U_DUAL)}:${TECH_ID}:2027`, { subject: U_DUAL, project: 'tech-2027' }],
  [`${tok(U_TECH)}:${TECH_ID}:2027`, { subject: U_TECH, project: 'tech-2027' }],
]);

const projectForCommunity = (communityId, vintage) => {
  if (vintage !== 2027) return null;
  if (communityId === LEGACY_ID) return 'legacy-2027';
  if (communityId === TECH_ID) return 'tech-2027';
  return null;
};

const syntheticProvider = createHiveSyntheticTaskProvider({ projectForCommunity });
assert.equal(syntheticProvider.synthetic, true);

const gateway = createHiveTaskGateway({
  authorize: async ({ token, communityId, vintage }) =>
    activeAccess.get(`${token}:${communityId}:${vintage}`) ?? null,
  provider: syntheticProvider,
});
const httpHandler = createHiveTaskHttp(gateway);

async function postTask(token, body) {
  const res = await httpHandler(new Request('https://fixture.invalid/functions/v1/hive-vintage-tasks', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  }));
  return { status: res.status, json: await res.json() };
}

// 1. Legacy Otter consent + speaker verification gate before assigning.
const noConsentFixture = { ...rehearsal.LEGACY_OTTER_REHEARSAL_FIXTURE, consentRecorded: false };
const noConsent = rehearsal.buildReviewedActionFromTranscript({
  fixture: noConsentFixture,
  candidateSourceId: rehearsal.LEGACY_OTTER_REHEARSAL_FIXTURE.candidateActions[0].sourceId,
  speakerMappings: [{ speakerLabel: 'Speaker 2', memberId: U_LEGACY, memberDisplayName: 'Maya', verified: true }],
  activeMemberIds: [U_LEGACY, U_DUAL],
});
assert.equal(noConsent.ok, false, 'Missing recording consent must block review');

const unverifiedSpeaker = rehearsal.buildReviewedActionFromTranscript({
  fixture: rehearsal.LEGACY_OTTER_REHEARSAL_FIXTURE,
  candidateSourceId: rehearsal.LEGACY_OTTER_REHEARSAL_FIXTURE.candidateActions[0].sourceId,
  speakerMappings: [{ speakerLabel: 'Speaker 2', memberId: U_LEGACY, memberDisplayName: 'Maya', verified: false }],
  activeMemberIds: [U_LEGACY, U_DUAL],
});
assert.equal(unverifiedSpeaker.ok, false, 'Unverified speaker must block assignment');

const legacyReviewed = rehearsal.buildReviewedActionFromTranscript({
  fixture: rehearsal.LEGACY_OTTER_REHEARSAL_FIXTURE,
  candidateSourceId: rehearsal.LEGACY_OTTER_REHEARSAL_FIXTURE.candidateActions[0].sourceId,
  speakerMappings: [{ speakerLabel: 'Speaker 2', memberId: U_LEGACY, memberDisplayName: 'Maya', verified: true }],
  activeMemberIds: [U_LEGACY, U_DUAL],
});
assert.equal(legacyReviewed.ok, true);
assert.equal(legacyReviewed.action.notificationsSent, 0);

// 2. Tech authorized Google Meet artifact -> speaker verification -> reviewed action.
const techReviewed = rehearsal.buildReviewedActionFromTranscript({
  fixture: rehearsal.TECH_MEET_ARTIFACT_FIXTURE,
  candidateSourceId: rehearsal.TECH_MEET_ARTIFACT_FIXTURE.candidateActions[0].sourceId,
  speakerMappings: [{ speakerLabel: 'Meet: Jordan', memberId: U_DUAL, memberDisplayName: 'Jordan', verified: true }],
  activeMemberIds: [U_TECH, U_DUAL],
});
assert.equal(techReviewed.ok, true);
assert.equal(techReviewed.action.notificationsSent, 0);

// 3. Transfer both reviewed actions via transferReviewedMeetingAction -> synthetic canonical DNA adapter.
function makeRepo(action) {
  let state = 'queued';
  let activeOp = null;
  let confirmedTaskId = null;
  return {
    async candidate(id) {
      if (id !== action.sourceId) return { result: 'missing' };
      return state === 'confirmed' ? { ...action, result: 'confirmed' } : { ...action, result: 'queued' };
    },
    async begin(_id, opId) {
      if (state === 'confirmed') return activeOp === opId ? 'confirmed' : 'conflict';
      activeOp = opId;
      state = 'in_progress';
      return 'started';
    },
    async hold(_id, _opId, nextState) {
      state = nextState;
      return nextState;
    },
    async finish(_id, opId, taskId, evidence) {
      assert.equal(opId, activeOp);
      assert.ok(evidence.startsWith('synthetic-dna-receipt:'));
      state = 'confirmed';
      confirmedTaskId = taskId;
      return 'confirmed';
    },
    getConfirmedTaskId: () => confirmedTaskId,
  };
}

const legacyRepo = makeRepo(legacyReviewed.action);
const legacyTransfer = await transferReviewedMeetingAction({
  sourceId: legacyReviewed.action.sourceId,
  operationId: crypto.randomUUID(),
  repository: legacyRepo,
  writer: syntheticProvider,
});
assert.equal(legacyTransfer.status, 'confirmed');

const techRepo = makeRepo(techReviewed.action);
const techTransfer = await transferReviewedMeetingAction({
  sourceId: techReviewed.action.sourceId,
  operationId: crypto.randomUUID(),
  repository: techRepo,
  writer: syntheticProvider,
});
assert.equal(techTransfer.status, 'confirmed');

// 4. Ordinary member (Legacy) sees ONLY Legacy task on Dashboard (Team + Mine), denied Tech.
const legList = await postTask(tok(U_LEGACY), { operation: 'list', communityId: LEGACY_ID, vintage: 2027 });
assert.equal(legList.status, 200);
assert.equal(legList.json.tasks.length, 1);
assert.equal(legList.json.tasks[0].title, 'Draft February Love Week kickoff note and share checklist');
assert.equal(taskView.visibleHiveTasks(legList.json.tasks, 'mine', U_LEGACY).length, 1);
assert.equal(taskView.visibleHiveTasks(legList.json.tasks, 'mine', U_DUAL).length, 0);

const legCross = await postTask(tok(U_LEGACY), { operation: 'list', communityId: TECH_ID, vintage: 2027 });
assert.equal(legCross.status, 403, 'Legacy member must be forbidden from Tech tasks');

// 5. Dual member sees Legacy task in Legacy and Tech task in Tech, zero cross-bleed.
const dualLeg = await postTask(tok(U_DUAL), { operation: 'list', communityId: LEGACY_ID, vintage: 2027 });
const dualTech = await postTask(tok(U_DUAL), { operation: 'list', communityId: TECH_ID, vintage: 2027 });
assert.equal(dualLeg.status, 200);
assert.equal(dualLeg.json.tasks.length, 1);
assert.equal(dualTech.status, 200);
assert.equal(dualTech.json.tasks.length, 1);
assert.equal(dualTech.json.tasks[0].title, 'Publish Tech HIVE January tool links to Things We Know');
assert.equal(taskView.visibleHiveTasks(dualTech.json.tasks, 'mine', U_DUAL).length, 1);

// 6. Retry & same-task concurrent edits (conflict detection + recovery).
const targetTask = legList.json.tasks[0];
const opId1 = crypto.randomUUID();
const edit1 = await postTask(tok(U_LEGACY), {
  operation: 'change',
  communityId: LEGACY_ID,
  vintage: 2027,
  id: targetTask.taskId,
  command: { kind: 'status', value: 'in_progress', revision: targetTask.revision, operationId: opId1 },
});
assert.equal(edit1.status, 200);
assert.equal(edit1.json.ok, true);

// Exact idempotent retry of opId1 returns 200 verified without double-mutating.
const edit1Retry = await postTask(tok(U_LEGACY), {
  operation: 'change',
  communityId: LEGACY_ID,
  vintage: 2027,
  id: targetTask.taskId,
  command: { kind: 'status', value: 'in_progress', revision: targetTask.revision, operationId: opId1 },
});
assert.equal(edit1Retry.status, 200);
assert.equal(edit1Retry.json.ok, true);

// Second editor (dual member) using stale revision receives 409 conflict!
const staleEdit = await postTask(tok(U_DUAL), {
  operation: 'change',
  communityId: LEGACY_ID,
  vintage: 2027,
  id: targetTask.taskId,
  command: { kind: 'status', value: 'done', revision: targetTask.revision, operationId: crypto.randomUUID() },
});
assert.equal(staleEdit.status, 409);
assert.equal(staleEdit.json.error, 'conflict');

// After refreshing canonical revision, second editor succeeds cleanly!
const refreshed = await postTask(tok(U_DUAL), { operation: 'list', communityId: LEGACY_ID, vintage: 2027 });
const latestRevision = refreshed.json.tasks[0].revision;
assert.notEqual(latestRevision, targetTask.revision);
assert.equal(refreshed.json.tasks[0].status, 'in_progress');
const freshEdit = await postTask(tok(U_DUAL), {
  operation: 'change',
  communityId: LEGACY_ID,
  vintage: 2027,
  id: targetTask.taskId,
  command: { kind: 'status', value: 'done', revision: latestRevision, operationId: crypto.randomUUID() },
});
assert.equal(freshEdit.status, 200);
assert.equal(freshEdit.json.ok, true);

// 7. Expired / revoked access immediately receives 403 on list and write.
const expiredRes = await postTask(tok(U_EXPIRED), { operation: 'list', communityId: LEGACY_ID, vintage: 2027 });
assert.equal(expiredRes.status, 403);
activeAccess.delete(`${tok(U_LEGACY)}:${LEGACY_ID}:2027`);
const revokedWrite = await postTask(tok(U_LEGACY), {
  operation: 'change',
  communityId: LEGACY_ID,
  vintage: 2027,
  id: targetTask.taskId,
  command: { kind: 'status', value: 'waiting', revision: latestRevision, operationId: crypto.randomUUID() },
});
assert.equal(revokedWrite.status, 403);

console.log('PASS: Legacy Otter & Tech Meet rehearsal -> speaker verification -> reviewed action -> synthetic canonical DNA -> HIVE Dashboard verified across ordinary, dual, expired/revoked, retry, and same-task conflict scenarios (0 real notifications).');
