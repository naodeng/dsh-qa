import crypto from 'node:crypto';

const DEFINITION_FIELDS = ['title', 'priority', 'preconditions', 'steps', 'expected'];
const UPDATE_FIELDS = new Set(['expectedRevision', 'actorLabel', ...DEFINITION_FIELDS]);
const PRIORITIES = new Set(['P0', 'P1', 'P2', 'P3']);

const now = () => new Date().toISOString();
const uid = (prefix) => `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;

function testcaseError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export function normalizeTestCase(testcase) {
  if (!testcase || typeof testcase !== 'object' || Array.isArray(testcase)) return testcase;
  testcase.planIds = Array.isArray(testcase.planIds) ? testcase.planIds : [];
  testcase.definitionRevision = Number.isInteger(testcase.definitionRevision) && testcase.definitionRevision > 0
    ? testcase.definitionRevision
    : 1;
  testcase.definitionHistory = Array.isArray(testcase.definitionHistory) ? testcase.definitionHistory : [];
  if (typeof testcase.title !== 'string') testcase.title = String(testcase.title ?? '未命名测试用例');
  if (typeof testcase.priority !== 'string' || !testcase.priority) testcase.priority = 'P2';
  for (const field of ['preconditions', 'steps', 'expected']) {
    if (typeof testcase[field] !== 'string') testcase[field] = String(testcase[field] ?? '');
  }
  if (typeof testcase.status !== 'string' || !testcase.status) testcase.status = 'draft';
  return testcase;
}

export function normalizeTestcaseProject(project) {
  for (const testcase of project?.testcases || []) normalizeTestCase(testcase);
  return project;
}

export function createTestCase(fields = {}) {
  return normalizeTestCase({
    ...fields,
    id: fields.id || uid('tc'),
    planIds: Array.isArray(fields.planIds) ? [...fields.planIds] : [],
    definitionRevision: Number.isInteger(fields.definitionRevision) && fields.definitionRevision > 0 ? fields.definitionRevision : 1,
    definitionHistory: Array.isArray(fields.definitionHistory) ? structuredClone(fields.definitionHistory) : [],
  });
}

export function updateTestCaseDefinition(project, testcaseId, input = {}, metadata = {}) {
  normalizeTestcaseProject(project);
  const testcase = project?.testcases?.find((item) => item.id === testcaseId);
  if (!testcase) throw testcaseError('QUALITY_TESTCASE_NOT_FOUND', '用例不存在');
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw testcaseError('QUALITY_TESTCASE_INVALID', '用例正文请求无效');
  if (Object.keys(input).some((field) => !UPDATE_FIELDS.has(field))) throw testcaseError('QUALITY_TESTCASE_INVALID', '用例正文包含不允许的字段');
  const revision = input.expectedRevision;
  if (!Number.isInteger(revision) || revision <= 0) throw testcaseError('QUALITY_TESTCASE_INVALID', 'expectedRevision 必须是正整数');
  if (!DEFINITION_FIELDS.some((field) => Object.prototype.hasOwnProperty.call(input, field))) {
    throw testcaseError('QUALITY_TESTCASE_INVALID', '至少提供一个用例正文字段');
  }
  if (input.actorLabel !== undefined && typeof input.actorLabel !== 'string') throw testcaseError('QUALITY_TESTCASE_INVALID', 'actorLabel 必须是字符串');
  if (Object.prototype.hasOwnProperty.call(input, 'title') && (typeof input.title !== 'string' || !input.title.trim())) {
    throw testcaseError('QUALITY_TESTCASE_INVALID', '用例标题不能为空');
  }
  if (Object.prototype.hasOwnProperty.call(input, 'priority') && !PRIORITIES.has(input.priority)) {
    throw testcaseError('QUALITY_TESTCASE_INVALID', '用例优先级无效');
  }
  for (const field of ['preconditions', 'steps', 'expected']) {
    if (Object.prototype.hasOwnProperty.call(input, field) && typeof input[field] !== 'string') {
      throw testcaseError('QUALITY_TESTCASE_INVALID', `${field} 必须是字符串`);
    }
  }
  if (revision !== testcase.definitionRevision) {
    throw testcaseError('QUALITY_REVISION_CONFLICT', '用例正文版本已变化，请重新加载');
  }

  const changedFields = {};
  for (const field of DEFINITION_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    if (input[field] === testcase[field]) continue;
    changedFields[field] = { from: testcase[field], to: input[field] };
  }
  if (!Object.keys(changedFields).length) return testcase;

  const fromRevision = testcase.definitionRevision;
  testcase.definitionRevision = fromRevision + 1;
  testcase.updatedAt = now();
  const entry = {
    fromRevision,
    toRevision: testcase.definitionRevision,
    at: testcase.updatedAt,
    source: metadata.source || 'http',
    changedFields,
  };
  const actorLabel = typeof input.actorLabel === 'string' ? input.actorLabel.trim() : '';
  if (actorLabel) entry.actorLabel = actorLabel;
  testcase.definitionHistory.push(entry);
  for (const field of Object.keys(changedFields)) testcase[field] = input[field];
  return testcase;
}

export function testcaseDefinitionDigest(testcases = []) {
  const snapshots = (Array.isArray(testcases) ? testcases : []).map((item) => {
    const testcase = normalizeTestCase(structuredClone(item));
    return {
      id: testcase.id,
      definitionRevision: testcase.definitionRevision,
      title: testcase.title,
      priority: testcase.priority,
      preconditions: testcase.preconditions,
      steps: testcase.steps,
      expected: testcase.expected,
      target: typeof testcase.target === 'string' ? testcase.target : null,
    };
  }).sort((left, right) => {
    const a = String(left.id);
    const b = String(right.id);
    return a < b ? -1 : a > b ? 1 : 0;
  });
  return crypto.createHash('sha256').update(JSON.stringify(snapshots)).digest('hex');
}
