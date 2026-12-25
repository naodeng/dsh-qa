import { uid, now } from '../store.js';
import crypto from 'node:crypto';

export function createRegressionSet(project, { name = '', testCaseIds = [] } = {}) {
  project.regressionSets ||= [];
  const valid = new Set((project.testcases || []).map((item) => item.id));
  const requested = [...new Set(Array.isArray(testCaseIds) ? testCaseIds : [])];
  const invalid = requested.filter((id) => !valid.has(id));
  if (invalid.length) throw new Error(`回归用例不存在：${invalid.join('、')}`);
  const sorted = requested.sort();
  const set = { id: uid('regression'), projectId: project.id, version: 1, name: String(name), status: 'manual', qualityTaskId: '', reasonRefs: [], testCaseIds: sorted, cases: sorted.map((testCaseId) => ({ testCaseId, included: true })), exclusions: [], createdAt: now(), updatedAt: now() };
  project.regressionSets.push(set);
  return set;
}

export function excludeRegressionCase(set, testCaseId, { actor = '', reason = '' } = {}) {
  if (!String(actor).trim() || !String(reason).trim()) throw new Error('排除必须记录操作者和理由');
  if (!set.testCaseIds.includes(testCaseId)) throw new Error('回归用例不存在');
  set.exclusions = (set.exclusions || []).filter((item) => item.testCaseId !== testCaseId);
  set.exclusions.push({ testCaseId, actor: String(actor).trim(), reason: String(reason).trim() });
  set.cases = (set.cases || set.testCaseIds.map((id) => ({ testCaseId: id, included: true }))).map((item) => item.testCaseId === testCaseId ? { ...item, included: false } : item);
  set.version = (set.version || 1) + 1;
  set.updatedAt = now();
  return set;
}

export function calculateRegressionSet(project, qualityTaskId, inputDigest = '') {
  const task = (project.qualityTasks || []).find((item) => item.id === qualityTaskId);
  if (!task) throw new Error('质量任务不存在');
  const requirementIds = (project.requirements || []).map((item) => item.id).sort();
  const riskIds = (task?.risks || []).map((item) => item.id || item).map(String).sort();
  const defectIds = (project.defects || []).filter((item) => item.status !== 'closed').map((item) => item.id).sort();
  const allTestcaseIds = (project.testcases || []).map((item) => item.id).sort();
  const { reasons: reasonMap, failedRuns } = regressionCaseReasonMap(project, task);
  const failedRunIds = failedRuns.map((run) => run.id).sort();
  let testCaseIds = allTestcaseIds.filter((id) => (reasonMap.get(id)?.size || 0) > 0);
  let selection;
  if (!allTestcaseIds.length) {
    selection = { mode: 'empty', fallbackReason: 'no-testcases', candidateCount: 0, selectedCount: 0, unselectedTestcaseIds: [], basis: { requirementIds, riskIds, defectIds, failedRunIds } };
  } else if (!testCaseIds.length) {
    testCaseIds = allTestcaseIds;
    for (const id of testCaseIds) reasonMap.get(id)?.add('fallback:insufficient-basis');
    selection = { mode: 'full-fallback', fallbackReason: 'insufficient-basis', candidateCount: allTestcaseIds.length, selectedCount: testCaseIds.length, unselectedTestcaseIds: [], basis: { requirementIds, riskIds, defectIds, failedRunIds } };
  } else {
    const selected = new Set(testCaseIds);
    selection = { mode: 'targeted', fallbackReason: null, candidateCount: allTestcaseIds.length, selectedCount: testCaseIds.length, unselectedTestcaseIds: allTestcaseIds.filter((id) => !selected.has(id)), basis: { requirementIds, riskIds, defectIds, failedRunIds } };
  }
  const reasonRefs = [
    ...(inputDigest ? [`change:${inputDigest}`] : []),
    ...defectIds.map((id) => `defect:${id}`),
    ...requirementIds.map((id) => `requirement:${id}`),
    ...riskIds.map((id) => `risk:${id}`),
  ].sort();
  const cases = testCaseIds.map((testCaseId) => ({ testCaseId, included: true, reasons: [...(reasonMap.get(testCaseId) || [])].sort() }));
  const canonical = JSON.stringify({ qualityTaskId, inputDigest, requirementIds, riskIds, defectIds, failedRunIds, testCaseIds, cases, selection });
  return {
    id: `regression_${crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 16)}`,
    projectId: project.id, qualityTaskId, inputDigest, version: 1, status: 'calculated', reasonRefs,
    testCaseIds, cases, selection,
    references: { requirementIds, defectIds }, exclusions: [], createdAt: null, updatedAt: null,
  };
}

export function recalculateRegressionSet(project, regressionSetId, inputDigest = '') {
  const set = (project.regressionSets || []).find((item) => item.id === regressionSetId);
  if (!set) throw new Error('回归集不存在');
  const calculated = calculateRegressionSet(project, set.qualityTaskId, inputDigest);
  const exclusions = set.exclusions || [];
  Object.assign(set, calculated, { id: set.id, name: set.name, version: (set.version || 1) + 1, exclusions, createdAt: set.createdAt || now(), updatedAt: now() });
  const excluded = new Set(exclusions.map((item) => item.testCaseId));
  set.cases = set.cases.map((item) => ({ ...item, included: !excluded.has(item.testCaseId) }));
  return set;
}

export function currentRegressionSet(project, qualityTaskId) {
  if (!qualityTaskId) return null;
  return (project?.regressionSets || []).filter((item) => item.qualityTaskId === qualityTaskId).at(-1) || null;
}

function stringList(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim()) : [];
}

function taskIdForRun(project, run) {
  const explicit = run?.provenance?.qualityTaskId ?? run?.qualityTaskId;
  if (typeof explicit === 'string' && explicit) return explicit;
  const plan = (project.testPlans || []).find((item) => item.id === run?.provenance?.planId);
  return typeof plan?.qualityTaskId === 'string' && plan.qualityTaskId ? plan.qualityTaskId : null;
}

function planForRun(project, run) {
  return (project.testPlans || []).find((item) => item.id === run?.provenance?.planId) || null;
}

function regressionCaseReasonMap(project, task) {
  const reasons = new Map((project.testcases || []).map((testcase) => [testcase.id, new Set()]));
  const add = (testcaseId, reason) => {
    if (reasons.has(testcaseId)) reasons.get(testcaseId).add(reason);
  };
  const requirements = project.requirements || [];
  const requirementIds = new Set(requirements.map((item) => item.id));
  for (const requirement of requirements) {
    for (const link of requirement.links || []) add(link?.testcaseId, `requirement:${requirement.id}`);
  }
  const taskRisks = task.risks || [];
  for (const testcase of project.testcases || []) {
    for (const requirementId of [...stringList(testcase.requirementIds), ...stringList(testcase.requirements), ...stringList(testcase.requirementRefs)]) {
      if (requirementIds.has(requirementId)) add(testcase.id, `requirement:${requirementId}`);
    }
    const riskRefs = [...stringList(testcase.sourceRiskIds), ...stringList(testcase.riskIds), ...stringList(testcase.linkedRiskIds)];
    const riskLabels = [...riskRefs, ...stringList(testcase.risks)];
    for (const risk of taskRisks) {
      const names = [risk.id, risk.title, risk.description, risk.area, risk.scope].filter((value) => typeof value === 'string' && value.trim());
      if (names.some((name) => riskLabels.includes(name))) add(testcase.id, `risk:${risk.id}`);
    }
  }
  const failedRuns = (project.testruns || []).filter((run) => run.status === 'failed' && taskIdForRun(project, run) === task.id);
  for (const run of failedRuns) {
    const plan = planForRun(project, run);
    for (const testcaseId of plan?.testcaseIds || []) add(testcaseId, `history-failure:${run.id}`);
  }
  for (const defect of project.defects || []) {
    if (defect.status === 'closed') continue;
    const direct = [
      ...stringList(defect.testCaseIds),
      ...stringList(defect.testcaseIds),
      ...stringList(defect.relatedTestcaseIds),
      ...stringList(defect.regressionTestcaseIds),
      ...(typeof defect.testcaseId === 'string' ? [defect.testcaseId] : []),
      ...(typeof defect.testCaseId === 'string' ? [defect.testCaseId] : []),
      ...(typeof defect.sourceTestcaseId === 'string' ? [defect.sourceTestcaseId] : []),
    ];
    for (const testcaseId of direct) add(testcaseId, `defect:${defect.id}`);
    const runIds = [defect.testRunId, (project.failureAnalyses || []).find((item) => item.id === defect.failureAnalysisId)?.testRunId].filter(Boolean);
    for (const runId of runIds) {
      const run = (project.testruns || []).find((item) => item.id === runId);
      for (const testcaseId of planForRun(project, run)?.testcaseIds || []) add(testcaseId, `defect:${defect.id}`);
    }
    if (typeof defect.requirementId === 'string') {
      const requirement = requirements.find((item) => item.id === defect.requirementId);
      for (const link of requirement?.links || []) add(link?.testcaseId, `defect:${defect.id}`);
    }
  }
  return { reasons, failedRuns };
}

export function regressionExecutionScope(project, plan) {
  const planTestcaseIds = [...(plan?.testcaseIds || [])];
  const set = currentRegressionSet(project, plan?.qualityTaskId);
  if (!set) return { regressionSet: null, testcaseIds: planTestcaseIds };
  const known = new Set((project.testcases || []).map((item) => item.id));
  const cases = Array.isArray(set.cases) && set.cases.length
    ? set.cases.filter((item) => item.included !== false).map((item) => item.testCaseId)
    : (set.testCaseIds || []).filter((id) => !(set.exclusions || []).some((exclusion) => exclusion.testCaseId === id));
  const included = [...new Set(cases)].filter((id) => known.has(id)).sort();
  const includedSet = new Set(included);
  const planSet = new Set(planTestcaseIds);
  const testcaseIds = planTestcaseIds.filter((id) => includedSet.has(id));
  return {
    testcaseIds,
    regressionSet: {
      id: set.id,
      qualityTaskId: set.qualityTaskId,
      version: set.version,
      status: set.status,
      selectedMode: set.selection?.mode || set.status || 'manual',
      testcaseIds,
      includedTestcaseIds: included,
      excludedTestcaseIds: (set.exclusions || []).map((item) => item.testCaseId).sort(),
      outOfPlanTestcaseIds: included.filter((id) => !planSet.has(id)),
    },
  };
}
