import test from 'node:test';
import assert from 'node:assert/strict';
import { makeProject } from '../helpers/quality-fixtures.js';
import {
  createTestCase,
  normalizeTestcaseProject,
  testcaseDefinitionDigest,
  updateTestCaseDefinition,
} from '../../server/quality/testcase.js';

test('normalizes legacy and newly created test cases to the same definition model', () => {
  const project = makeProject({ testcases: [{ id: 'tc_legacy', title: '旧用例' }] });
  normalizeTestcaseProject(project);

  const legacy = project.testcases[0];
  assert.equal(legacy.definitionRevision, 1);
  assert.deepEqual(legacy.definitionHistory, []);
  assert.deepEqual(
    { priority: legacy.priority, status: legacy.status, preconditions: legacy.preconditions, steps: legacy.steps, expected: legacy.expected },
    { priority: 'P2', status: 'draft', preconditions: '', steps: '', expected: '' },
  );
  assert.deepEqual(legacy.planIds, []);

  const created = createTestCase({ id: 'tc_new', title: '新用例', priority: 'P1', target: 'test/payment.test.js' });
  assert.equal(created.definitionRevision, 1);
  assert.deepEqual(created.definitionHistory, []);
  assert.equal(created.priority, 'P1');
  assert.equal(created.target, 'test/payment.test.js');
  assert.deepEqual(created.planIds, []);
});

test('updates only allowed definition fields and appends a before/after history entry', () => {
  const project = makeProject({ testcases: [{ id: 'tc_update', title: '旧标题' }] });
  normalizeTestcaseProject(project);

  const updated = updateTestCaseDefinition(project, 'tc_update', {
    expectedRevision: 1,
    actorLabel: 'QA Agent',
    title: '支付失败后重试',
    steps: '提交订单\n模拟支付失败\n重新发起支付',
    expected: '订单只创建一次，支付最终成功',
  });

  assert.equal(updated.definitionRevision, 2);
  assert.equal(updated.title, '支付失败后重试');
  assert.equal(updated.preconditions, '');
  assert.equal(updated.priority, 'P2');
  assert.equal(updated.definitionHistory.length, 1);
  const entry = updated.definitionHistory[0];
  assert.deepEqual(
    { fromRevision: entry.fromRevision, toRevision: entry.toRevision, source: entry.source, actorLabel: entry.actorLabel },
    { fromRevision: 1, toRevision: 2, source: 'http', actorLabel: 'QA Agent' },
  );
  assert.match(entry.at, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(entry.changedFields, {
    title: { from: '旧标题', to: '支付失败后重试' },
    steps: { from: '', to: '提交订单\n模拟支付失败\n重新发起支付' },
    expected: { from: '', to: '订单只创建一次，支付最终成功' },
  });

  const updatedAt = updated.updatedAt;
  const unchanged = updateTestCaseDefinition(project, 'tc_update', {
    expectedRevision: 2,
    title: '支付失败后重试',
    steps: '提交订单\n模拟支付失败\n重新发起支付',
    expected: '订单只创建一次，支付最终成功',
  });
  assert.equal(unchanged.definitionRevision, 2);
  assert.equal(unchanged.definitionHistory.length, 1);
  assert.equal(unchanged.updatedAt, updatedAt);
});

test('rejects stale revisions and invalid definition payloads without mutating history', () => {
  const project = makeProject({ testcases: [{ id: 'tc_invalid', title: '原用例' }] });
  normalizeTestcaseProject(project);
  const before = structuredClone(project.testcases[0]);

  const invalidPayloads = [
    { expectedRevision: 1 },
    { expectedRevision: 1, title: '' },
    { expectedRevision: 1, title: '   ' },
    { expectedRevision: 1, priority: 'P9' },
    { expectedRevision: 1, steps: 42 },
    { expectedRevision: 1, actorLabel: 7, title: '新标题' },
    { expectedRevision: 1, title: '新标题', unknown: true },
    { expectedRevision: 0, title: '新标题' },
  ];
  for (const payload of invalidPayloads) {
    assert.throws(
      () => updateTestCaseDefinition(project, 'tc_invalid', payload),
      (error) => error.code === 'QUALITY_TESTCASE_INVALID',
      `payload should be rejected: ${JSON.stringify(payload)}`,
    );
  }
  assert.throws(
    () => updateTestCaseDefinition(project, 'tc_invalid', { expectedRevision: 2, title: '新标题' }),
    (error) => error.code === 'QUALITY_REVISION_CONFLICT',
  );
  assert.throws(
    () => updateTestCaseDefinition(project, 'missing', { expectedRevision: 1, title: '新标题' }),
    (error) => error.code === 'QUALITY_TESTCASE_NOT_FOUND',
  );
  assert.deepEqual(project.testcases[0], before);
});

test('definition digest is stable across ordering and changes with every relevant definition field', () => {
  const first = createTestCase({ id: 'tc_digest_a', title: 'A', target: 'a.test.mjs' });
  const second = createTestCase({ id: 'tc_digest_b', title: 'B', target: 'b.test.mjs' });
  const baseline = testcaseDefinitionDigest([first, second]);

  assert.match(baseline, /^[a-f0-9]{64}$/);
  assert.equal(testcaseDefinitionDigest([{ ...second }, { ...first }]), baseline);
  assert.equal(testcaseDefinitionDigest([{ ...first, planIds: ['another-plan'] }, second]), baseline);

  for (const change of [
    { definitionRevision: 2 },
    { title: '标题变化' },
    { priority: 'P0' },
    { preconditions: '新前置' },
    { steps: '新步骤' },
    { expected: '新预期' },
    { target: 'other.test.mjs' },
  ]) {
    assert.notEqual(
      testcaseDefinitionDigest([{ ...first, ...change }, second]),
      baseline,
      `${Object.keys(change)[0]} should change the digest`,
    );
  }
});
