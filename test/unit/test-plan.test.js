import test from 'node:test';
import assert from 'node:assert/strict';
import { makeProject, makeQualityTask, makeTestCase } from '../helpers/quality-fixtures.js';
import { createPlannedTestCase, createTestPlan, createTestPlanVersion, reviewTestPlan } from '../../server/quality/test-plan.js';

test('links planned cases to one quality task and versions reviewed plans', () => {
  const project = makeProject();
  const task = makeQualityTask({ projectId: project.id });
  task.risks.push({ id: 'risk_1', severity: 'high', assessmentStatus: 'confirmed', dispositionStatus: 'open' });
  const existing = makeTestCase();
  project.qualityTasks.push(task);
  project.testcases.push(existing);
  const generated = createPlannedTestCase(project, task.id, { title: '支付失败重试', sourceRiskIds: ['risk_1'], automationRef: 'candidate' });
  assert.equal(project.testcases.at(-1).id, generated.id);
  assert.throws(() => createTestPlan(project, 'missing', []), /质量任务不存在/);
  assert.throws(() => createTestPlan(project, task.id, ['foreign-case']), /用例不存在/);
  const plan = createTestPlan(project, task.id, [existing.id]);
  assert.deepEqual(plan.testcaseIds, [existing.id]);
  assert.equal(plan.status, 'draft');
  assert.throws(() => reviewTestPlan(project, plan.id, ''), /确认人/);
  assert.equal(reviewTestPlan(project, plan.id, '张测试').status, 'reviewed');
  const next = createTestPlanVersion(project, plan.id, { testcaseIds: [existing.id, generated.id] });
  assert.equal(plan.status, 'superseded');
  assert.equal(next.status, 'draft');
  assert.throws(() => reviewTestPlan(project, plan.id, '再次评审'), /superseded|当前版本|已废弃/);
});

test('allows one initial plan per quality task', () => {
  const project = makeProject();
  const task = makeQualityTask({ projectId: project.id });
  const testcase = makeTestCase();
  project.qualityTasks.push(task);
  project.testcases.push(testcase);

  const plan = createTestPlan(project, task.id, [testcase.id]);
  assert.equal(plan.version, 1);
  assert.throws(
    () => createTestPlan(project, task.id, [testcase.id]),
    (error) => error.code === 'QUALITY_TEST_PLAN_EXISTS' && /已有测试计划/.test(error.message),
  );
  assert.equal(project.testPlans.length, 1);
  assert.deepEqual(testcase.planIds, [plan.id]);
});

test('derives a new plan version only from the single active version', () => {
  const project = makeProject();
  const task = makeQualityTask({ projectId: project.id });
  const testcase = makeTestCase();
  project.qualityTasks.push(task);
  project.testcases.push(testcase);
  const first = createTestPlan(project, task.id, [testcase.id]);
  const second = createTestPlanVersion(project, first.id, { testcaseIds: [testcase.id] });

  assert.equal(second.version, 2);
  assert.equal(second.status, 'draft');
  assert.equal(first.supersededBy, second.id);
  assert.throws(
    () => createTestPlanVersion(project, first.id, { testcaseIds: [testcase.id] }),
    (error) => error.code === 'QUALITY_TEST_PLAN_SUPERSEDED' && /当前版本/.test(error.message),
  );
  assert.deepEqual(project.testPlans.map((plan) => plan.version), [1, 2]);
});

test('reports duplicate active plan versions instead of deriving another version', () => {
  const project = makeProject();
  const task = makeQualityTask({ projectId: project.id });
  const testcase = makeTestCase();
  project.qualityTasks.push(task);
  project.testcases.push(testcase);
  const first = createTestPlan(project, task.id, [testcase.id]);
  const second = createTestPlanVersion(project, first.id, { testcaseIds: [testcase.id] });
  project.testPlans.push({ ...structuredClone(second), id: 'plan_duplicate_v2' });

  assert.throws(
    () => createTestPlanVersion(project, second.id, { testcaseIds: [testcase.id] }),
    (error) => error.code === 'QUALITY_TEST_PLAN_CONFLICT' && /重复|冲突/.test(error.message),
  );
  assert.equal(project.testPlans.some((plan) => plan.version === 3), false);
});
