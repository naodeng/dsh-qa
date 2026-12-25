import { now, uid } from '../store.js';
import { createTestCase, normalizeTestcaseProject } from './testcase.js';

function planConflict(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function taskFor(project, id) {
  const task = project.qualityTasks?.find((item) => item.id === id && item.projectId === project.id);
  if (!task) throw new Error('质量任务不存在');
  return task;
}

function testcaseFor(project, id) {
  const testcase = project.testcases?.find((item) => item.id === id);
  if (!testcase) throw new Error('用例不存在');
  return testcase;
}

export function createPlannedTestCase(project, qualityTaskId, fields = {}) {
  const task = taskFor(project, qualityTaskId);
  normalizeTestcaseProject(project);
  const sourceRiskIds = Array.isArray(fields.sourceRiskIds) ? fields.sourceRiskIds : [];
  for (const riskId of sourceRiskIds) if (!(task.risks || []).some((risk) => risk.id === riskId)) throw new Error('风险不存在');
  const testcase = createTestCase({
    id: uid('tc'),
    title: String(fields.title || '未命名测试用例'),
    priority: fields.priority || 'P2',
    preconditions: fields.preconditions || '',
    steps: fields.steps || '',
    expected: fields.expected || '',
    ...(fields.target ? { target: String(fields.target) } : {}),
    planIds: [],
    qualityTaskId,
    sourceRiskIds,
    automationRef: String(fields.automationRef || ''),
    status: fields.status || 'draft',
    at: now(),
  });
  project.testcases.push(testcase);
  return testcase;
}

export function createTestPlan(project, qualityTaskId, testcaseIds = []) {
  taskFor(project, qualityTaskId);
  normalizeTestcaseProject(project);
  project.testPlans ||= [];
  if (project.testPlans.some((plan) => plan.qualityTaskId === qualityTaskId)) {
    throw planConflict('QUALITY_TEST_PLAN_EXISTS', '该质量任务已有测试计划，仅可创建后续版本');
  }
  return insertTestPlan(project, qualityTaskId, testcaseIds, 1);
}

function insertTestPlan(project, qualityTaskId, testcaseIds, version) {
  const ids = [...new Set(testcaseIds)];
  for (const id of ids) testcaseFor(project, id);
  project.testPlans ||= [];
  const plan = { id: uid('plan'), qualityTaskId, version, testcaseIds: ids, status: 'draft', createdAt: now(), updatedAt: now() };
  project.testPlans.push(plan);
  for (const id of ids) { const testcase = testcaseFor(project, id); testcase.planIds ||= []; if (!testcase.planIds.includes(plan.id)) testcase.planIds.push(plan.id); }
  return plan;
}

export function getTestPlan(project, id) { return project.testPlans?.find((plan) => plan.id === id) || null; }

export function getCurrentTestPlan(project, qualityTaskId) {
  if (!qualityTaskId) return null;
  const versions = (project.testPlans || []).filter((plan) => plan.qualityTaskId === qualityTaskId);
  if (!versions.length) return null;
  const currentVersion = Math.max(...versions.map((plan) => Number(plan.version || 0)));
  const current = versions.filter((plan) => Number(plan.version || 0) === currentVersion);
  return current.length === 1 && current[0].status !== 'superseded' ? current[0] : null;
}

export function isCurrentTestPlan(project, plan) {
  if (!plan) return false;
  if (!plan.qualityTaskId) return plan.status !== 'superseded';
  return getCurrentTestPlan(project, plan.qualityTaskId)?.id === plan.id;
}

export function reviewTestPlan(project, planId, actorLabel) {
  const plan = getTestPlan(project, planId);
  if (!plan) throw new Error('测试计划不存在');
  if (plan.status === 'superseded' || !isCurrentTestPlan(project, plan)) throw new Error('已废弃的测试计划不是当前版本，不能重新评审');
  if (!String(actorLabel || '').trim()) throw new Error('需要确认人');
  plan.status = 'reviewed'; plan.reviewedBy = String(actorLabel).trim(); plan.reviewedAt = now(); plan.updatedAt = now();
  return plan;
}

export function createTestPlanVersion(project, planId, fields = {}) {
  const previous = getTestPlan(project, planId);
  if (!previous) throw new Error('测试计划不存在');
  if (!previous.qualityTaskId) throw planConflict('QUALITY_TEST_PLAN_LEGACY', '历史测试计划缺少质量任务归属，不能直接派生新版本');
  const versions = (project.testPlans || []).filter((item) => item.qualityTaskId === previous.qualityTaskId);
  const seen = new Set();
  for (const plan of versions) {
    const version = Number(plan.version || 0);
    if (seen.has(version)) throw planConflict('QUALITY_TEST_PLAN_CONFLICT', '该质量任务存在重复的测试计划版本，请先核查历史数据');
    seen.add(version);
  }
  const currentVersion = Math.max(...versions.map((item) => Number(item.version || 0)));
  const current = versions.find((item) => Number(item.version || 0) === currentVersion);
  if (previous.status === 'superseded' || current?.id !== previous.id) {
    throw planConflict('QUALITY_TEST_PLAN_SUPERSEDED', '只有当前版本可以派生新测试计划');
  }
  const next = insertTestPlan(project, previous.qualityTaskId, fields.testcaseIds || previous.testcaseIds, currentVersion + 1);
  previous.status = 'superseded';
  previous.supersededBy = next.id;
  previous.updatedAt = now();
  return next;
}
