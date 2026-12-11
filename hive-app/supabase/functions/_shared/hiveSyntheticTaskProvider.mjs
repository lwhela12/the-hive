import crypto from 'node:crypto';

const VALID_STATUSES = ['planned', 'open', 'in_progress', 'waiting', 'blocked', 'done'];

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function makeTaskId(seed) {
  return sha256(`hive-synthetic-task:${seed}`).slice(0, 48);
}

function computeRevision(task, version) {
  return sha256(JSON.stringify({
    taskId: task.taskId,
    project: task.project,
    title: task.title,
    status: task.status,
    ownerId: task.ownerId,
    dueDay: task.dueDay,
    version,
  }));
}

/**
 * Local synthetic canonical task adapter for isolated tests and local review.
 *
 * Implements BOTH:
 * - the gateway provider contract (`list`, `read`, `change`) consumed by `createHiveTaskGateway`
 * - the pilot transfer writer contract (`create`, `read`) consumed by `transferReviewedMeetingAction`
 *
 * Never contacts Galaxy or any live database; never acts as a production task store.
 */
export function createHiveSyntheticTaskProvider({ projectForCommunity, initialTasks = [] } = {}) {
  if (typeof projectForCommunity !== 'function') {
    throw new Error('projectForCommunity(communityId, vintage) mapper is required');
  }
  const tasks = new Map();
  const versions = new Map();
  const transferMeta = new Map();
  const completedOps = new Map();

  for (const seed of initialTasks) {
    const taskId = seed.taskId || makeTaskId(`${seed.project}:${seed.title}:${tasks.size}`);
    const version = 1;
    const record = {
      taskId,
      project: seed.project,
      title: seed.title,
      status: seed.status ?? 'open',
      ownerId: seed.ownerId ?? null,
      dueDay: seed.dueDay ?? null,
      revision: '',
    };
    record.revision = computeRevision(record, version);
    tasks.set(taskId, record);
    versions.set(taskId, version);
  }

  return {
    synthetic: true,

    async list({ project }) {
      return [...tasks.values()]
        .filter((t) => t.project === project)
        .map((t) => ({ ...t }));
    },

    async read(taskId, scope) {
      const record = tasks.get(taskId);
      if (!record) return null;
      // When called from gateway (`scope` has `project`), enforce project isolation.
      if (scope && typeof scope.project === 'string') {
        if (record.project !== scope.project) return null;
        return { ...record };
      }
      // When called from transferReviewedMeetingAction (`writer.read(taskId)`), return transfer readback.
      const meta = transferMeta.get(taskId);
      if (!meta) return null;
      return {
        taskId: record.taskId,
        sourceId: meta.sourceId,
        operationId: meta.operationId,
        action: { ...meta.action },
        evidence: meta.evidence,
      };
    },

    async create({ sourceId, operationId, action, authorizeWrite }) {
      if (typeof authorizeWrite !== 'function') {
        throw new Error('authorizeWrite callback is required');
      }
      const allowed = await authorizeWrite();
      if (!allowed) {
        return { taskId: null };
      }
      const existingByOp = [...transferMeta.entries()].find(([, m]) => m.operationId === operationId);
      if (existingByOp) {
        return { taskId: existingByOp[0] };
      }
      const project = projectForCommunity(action.community_id, 2027);
      if (!project) throw new Error('Unmapped community project');
      const taskId = makeTaskId(`${sourceId}:${operationId}`);
      const version = 1;
      const record = {
        taskId,
        project,
        title: action.description.trim().slice(0, 240),
        status: action.completed ? 'done' : 'open',
        ownerId: action.assigned_to,
        dueDay: action.due_date ?? null,
        revision: '',
      };
      record.revision = computeRevision(record, version);
      tasks.set(taskId, record);
      versions.set(taskId, version);
      transferMeta.set(taskId, {
        sourceId,
        operationId,
        action: { ...action },
        evidence: `synthetic-dna-receipt:${project}:${taskId}:v${version}`,
      });
      return { taskId };
    },

    async change({ subject, project, taskId, command, authorizeWrite }) {
      if (!VALID_STATUSES.includes(command.value)) return { status: 400 };
      const opKey = `${taskId}:${command.operationId}`;
      const prior = completedOps.get(opKey);
      if (prior) {
        if (
          prior.subject === subject
          && prior.project === project
          && prior.revision === command.revision
          && prior.value === command.value
        ) {
          return { status: 200, code: 'verified' };
        }
        return { status: 409, code: 'operation_mismatch' };
      }

      const record = tasks.get(taskId);
      if (!record || record.project !== project) return { status: 404 };
      if (record.revision !== command.revision) {
        return { status: 409, code: 'revision_conflict' };
      }
      if (typeof authorizeWrite !== 'function' || !(await authorizeWrite())) {
        return { status: 403 };
      }

      const nextVersion = (versions.get(taskId) ?? 1) + 1;
      const updated = { ...record, status: command.value };
      updated.revision = computeRevision(updated, nextVersion);
      tasks.set(taskId, updated);
      versions.set(taskId, nextVersion);
      completedOps.set(opKey, {
        subject,
        project,
        revision: command.revision,
        value: command.value,
      });
      return { status: 200, code: 'verified' };
    },
  };
}
