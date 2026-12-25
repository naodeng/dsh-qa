import { uid } from '../store.js';

const HUMAN_FIELDS = new Set([
  'assessmentStatus',
  'dispositionStatus',
  'decisions',
  'decision',
  'owner',
  'ownerLabel',
  'decidedBy',
  'decidedAt',
  'reviewedBy',
  'reviewedAt',
]);
const ASSESSMENT_STATUSES = new Set(['candidate', 'confirmed', 'dismissed']);
const DISPOSITION_STATUSES = new Set(['open', 'mitigated', 'accepted', 'closed']);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function candidateFields(risk) {
  return Object.fromEntries(Object.entries(risk || {}).filter(([key]) => !HUMAN_FIELDS.has(key)));
}

function isDecided(risk) {
  const assessment = risk.assessmentStatus || 'candidate';
  const disposition = risk.dispositionStatus || 'open';
  return assessment !== 'candidate' || disposition !== 'open';
}

/**
 * Merge model-proposed risks into the task's existing risk register.
 * A candidate can describe risk, but cannot create, change, or clear a human decision.
 */
export function mergeCandidateRisks(existing = [], candidates = [], options = {}) {
  const result = (Array.isArray(existing) ? existing : []).map((risk) => structuredClone(risk));
  const byId = new Map(result.filter((risk) => isPlainObject(risk) && typeof risk.id === 'string').map((risk) => [risk.id, risk]));

  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    if (!isPlainObject(candidate)) continue;
    const existingRisk = candidate.id ? byId.get(candidate.id) : undefined;
    if (existingRisk) {
      if (isDecided(existingRisk)) continue;
      const merged = {
        ...existingRisk,
        ...candidateFields(candidate),
        id: existingRisk.id,
        assessmentStatus: options.allowDecisions && ASSESSMENT_STATUSES.has(candidate.assessmentStatus)
          ? candidate.assessmentStatus
          : existingRisk.assessmentStatus || 'candidate',
        dispositionStatus: options.allowDecisions && DISPOSITION_STATUSES.has(candidate.dispositionStatus)
          ? candidate.dispositionStatus
          : existingRisk.dispositionStatus || 'open',
      };
      Object.assign(existingRisk, merged);
      continue;
    }
    const id = typeof candidate.id === 'string' && candidate.id ? candidate.id : uid('risk');
    if (byId.has(id)) continue;
    const added = {
      ...candidateFields(candidate),
      id,
      assessmentStatus: options.allowDecisions && ASSESSMENT_STATUSES.has(candidate.assessmentStatus)
        ? candidate.assessmentStatus
        : 'candidate',
      dispositionStatus: options.allowDecisions && DISPOSITION_STATUSES.has(candidate.dispositionStatus)
        ? candidate.dispositionStatus
        : 'open',
    };
    result.push(added);
    byId.set(id, added);
  }

  return result;
}
