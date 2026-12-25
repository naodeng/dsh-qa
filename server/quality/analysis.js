import { broadcast } from '../sse.js';
import { now, persist, touch, uid } from '../store.js';
import { mergeCandidateRisks } from './risk-merge.js';

const ANALYSIS_RESULT_FIELDS = new Set([
  'analysisRequestId',
  'expectedRevision',
  'sourceDigests',
  'acceptanceCriteria',
  'risks',
  'testScope',
  'analysisVersion',
  'origin',
]);

function taskFor(project, taskId) {
  return project?.qualityTasks?.find((task) => task.id === taskId && task.projectId === project.id) || null;
}

export function createAnalysisRequest(project, taskId) {
  const task = taskFor(project, taskId);
  if (!task) return null;
  project.analysisRequests ||= [];
  const request = {
    id: uid('analysis'),
    taskId,
    expectedRevision: task.version,
    sourceDigests: [...(task.sources || []).map((source) => source.digest)].sort(),
    createdAt: now(),
    status: 'pending',
  };
  project.analysisRequests.push(request);
  return request;
}

export function appendDeniedAudit(project, task, reason, metadata = {}) {
  project.qualityAudit ||= [];
  const createdAt = now();
  project.qualityAudit.push({
    id: uid('audit'),
    entityType: 'quality-task',
    entityId: task.id,
    taskId: task.id,
    action: 'mutation-denied',
    source: metadata.source || 'dsh-tool',
    actorLabel: metadata.actorLabel || '',
    dshSessionId: '',
    fromRevision: task.version,
    toRevision: task.version,
    result: 'denied',
    errorCode: reason,
    reason,
    ...(metadata.analysisRequestId ? { analysisRequestId: metadata.analysisRequestId } : {}),
    createdAt,
    at: createdAt,
  });
  return project.qualityAudit.at(-1);
}

export function commitQualityMutation(project, taskId, expectedRevision, mutation, metadata = {}) {
  const task = taskFor(project, taskId);
  if (!task || task.version !== expectedRevision) return null;
  const fromRevision = task.version;
  mutation(task);
  task.version += 1;
  task.updatedAt = now();
  project.qualityAudit ||= [];
  const createdAt = now();
  project.qualityAudit.push({ id: uid('audit'), entityType: 'quality-task', entityId: taskId, taskId, action: metadata.action || 'update', source: metadata.source || 'dsh-tool', actorLabel: metadata.actorLabel || '', dshSessionId: '', fromRevision, toRevision: task.version, result: 'success', errorCode: '', createdAt, at: createdAt });
  touch(project);
  persist();
  broadcast('quality.task.updated', { projectId: project.id, entityId: taskId, revision: task.version, updatedAt: task.updatedAt });
  return task;
}

export async function saveAnalysis(result, project) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return { ok: false, code: 'QUALITY_ANALYSIS_INVALID' };
  const request = typeof result.analysisRequestId === 'string'
    ? project?.analysisRequests?.find((item) => item.id === result.analysisRequestId)
    : null;
  const task = request && taskFor(project, request.taskId);
  if (!request || !task) return { ok: false, code: 'QUALITY_ANALYSIS_NOT_FOUND' };
  const deny = (code) => {
    appendDeniedAudit(project, task, code, { source: 'dsh-tool', analysisRequestId: request.id });
    touch(project);
    persist();
    return { ok: false, code };
  };
  if (request.status !== 'pending') return deny('QUALITY_ANALYSIS_REQUEST_CONSUMED');
  if (Object.keys(result).some((key) => !ANALYSIS_RESULT_FIELDS.has(key))) return deny('QUALITY_ANALYSIS_INVALID');
  if (!Number.isInteger(result.expectedRevision) || result.expectedRevision <= 0) return deny('QUALITY_ANALYSIS_INVALID');
  if (!Array.isArray(result.sourceDigests) || result.sourceDigests.some((digest) => typeof digest !== 'string')) return deny('QUALITY_ANALYSIS_INVALID');
  for (const field of ['acceptanceCriteria', 'testScope']) {
    if (result[field] !== undefined && (!Array.isArray(result[field]) || result[field].some((item) => !item || typeof item !== 'object' || Array.isArray(item)))) {
      return deny('QUALITY_ANALYSIS_INVALID');
    }
  }
  if (result.risks !== undefined && (!Array.isArray(result.risks) || result.risks.some((item) => !item || typeof item !== 'object' || Array.isArray(item)))) {
    return deny('QUALITY_ANALYSIS_INVALID');
  }
  if (result.origin !== undefined && !['agent', 'manual'].includes(result.origin)) return deny('QUALITY_ANALYSIS_INVALID');

  const expected = [...request.sourceDigests].sort();
  const received = Array.isArray(result.sourceDigests) ? [...result.sourceDigests].sort() : [];
  const current = [...(task.sources || []).map((source) => source.digest)].sort();
  if (result.expectedRevision !== request.expectedRevision || task.version !== request.expectedRevision) return deny('QUALITY_REVISION_CONFLICT');
  if (expected.join('|') !== received.join('|') || expected.join('|') !== current.join('|')) return deny('QUALITY_SOURCE_CHANGED');
  const saved = commitQualityMutation(project, task.id, result.expectedRevision, (target) => {
    target.risks = mergeCandidateRisks(target.risks || [], Array.isArray(result.risks) ? result.risks : undefined);
    if (Array.isArray(result.acceptanceCriteria)) target.acceptanceCriteria = result.acceptanceCriteria;
    if (Array.isArray(result.testScope)) target.testScope = result.testScope;
    target.analysisOrigin = result.origin === 'agent' ? 'agent' : 'manual';
    target.analysisRuns ||= [];
    target.analysisRuns.push({ at: now(), origin: target.analysisOrigin, dshSessionId: '' });
  });
  if (!saved) return deny('QUALITY_REVISION_CONFLICT');
  request.status = 'committed';
  request.committedAt = now();
  request.resultTaskVersion = saved.version;
  persist();
  return { ok: true, task: saved };
}
