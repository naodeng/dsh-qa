import { now, uid } from '../store.js';
import { normalizeTestcaseProject } from './testcase.js';

const RESULT_VALUES = new Set(['passed', 'failed', 'blocked', 'skipped']);
const ALLOWED_FIELDS = new Set([
  'expectedRevision',
  'result',
  'resultTrust',
  'actorLabel',
  'executedAt',
  'note',
  'evidenceRefs',
  'defectRefs',
  'planId',
]);

function manualError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function invalid(message) {
  return manualError('QUALITY_MANUAL_EXECUTION_INVALID', message);
}

function normalizeReferences(project, value, field, collection, label) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !item.trim())) {
    throw invalid(`${field} 必须是非空字符串数组`);
  }
  const refs = [...new Set(value.map((item) => item.trim()))].sort();
  const available = new Set((project[collection] || []).map((item) => item?.id).filter(Boolean));
  for (const ref of refs) if (!available.has(ref)) throw invalid(`${label}引用不存在：${ref}`);
  return refs;
}

export function listManualExecutions(project, filters = {}) {
  return (project?.manualExecutions || []).filter((record) => {
    if (filters.testcaseId && record.testcaseId !== filters.testcaseId) return false;
    if (filters.qualityTaskId && record.qualityTaskId !== filters.qualityTaskId) return false;
    return true;
  });
}

export function recordManualExecution(project, testcaseId, input = {}) {
  normalizeTestcaseProject(project);
  const testcase = project?.testcases?.find((item) => item.id === testcaseId);
  if (!testcase) throw manualError('QUALITY_TESTCASE_NOT_FOUND', '用例不存在');
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('人工执行请求无效');
  if (Object.keys(input).some((field) => !ALLOWED_FIELDS.has(field))) throw invalid('人工执行包含不允许的字段');
  if (!Number.isInteger(input.expectedRevision) || input.expectedRevision <= 0) throw invalid('expectedRevision 必须是正整数');
  if (!RESULT_VALUES.has(input.result)) throw invalid('result 必须是 passed、failed、blocked 或 skipped');
  if (input.resultTrust !== 'manual-attested') throw invalid('必须确认人工执行可信等级 manual-attested');
  if (typeof input.actorLabel !== 'string' || !input.actorLabel.trim()) throw invalid('需要填写执行人标签');
  if (input.note !== undefined && typeof input.note !== 'string') throw invalid('note 必须是字符串');
  if (typeof input.note === 'string' && input.note.length > 4000) throw invalid('note 过长');
  let executedAt = now();
  if (input.executedAt !== undefined) {
    if (typeof input.executedAt !== 'string' || Number.isNaN(Date.parse(input.executedAt))) throw invalid('executedAt 不是有效时间');
    executedAt = new Date(input.executedAt).toISOString();
  }
  if (input.expectedRevision !== testcase.definitionRevision) {
    throw manualError('QUALITY_REVISION_CONFLICT', '用例正文版本已变化，请重新加载');
  }

  let plan = null;
  if (input.planId !== undefined) {
    if (typeof input.planId !== 'string' || !input.planId.trim()) throw invalid('planId 无效');
    plan = (project.testPlans || []).find((item) => item.id === input.planId);
    if (!plan || !(plan.testcaseIds || []).includes(testcaseId)) throw invalid('测试计划不存在或不包含该用例');
  }
  const evidenceRefs = normalizeReferences(project, input.evidenceRefs, 'evidenceRefs', 'evidenceBundles', '证据');
  const defectRefs = normalizeReferences(project, input.defectRefs, 'defectRefs', 'defects', '缺陷');
  project.manualExecutions ||= [];
  const record = {
    id: uid('manual'),
    projectId: project.id,
    qualityTaskId: plan?.qualityTaskId || testcase.qualityTaskId || null,
    planId: plan?.id || null,
    testcaseId,
    definitionRevision: testcase.definitionRevision,
    result: input.result,
    resultTrust: 'manual-attested',
    actorLabel: input.actorLabel.trim(),
    executedAt,
    createdAt: now(),
    note: input.note?.trim() || '',
    evidenceRefs,
    defectRefs,
    revision: 1,
  };
  project.manualExecutions.push(record);
  return record;
}
