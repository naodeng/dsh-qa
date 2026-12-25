import test from 'node:test';
import assert from 'node:assert/strict';
import { makeProject } from '../helpers/quality-fixtures.js';
import { listManualExecutions, recordManualExecution } from '../../server/quality/manual-execution.js';

function fixture() {
  return makeProject({
    qualityTasks: [{ id: 'qt_manual', projectId: 'project_manual' }],
    testcases: [{ id: 'tc_manual', title: '手动验证支付失败重试', definitionRevision: 2 }],
    testPlans: [{ id: 'plan_manual', qualityTaskId: 'qt_manual', version: 1, testcaseIds: ['tc_manual'], status: 'reviewed' }],
    evidenceBundles: [{ id: 'ev_manual', state: 'ready', integrity: 'verified' }],
    defects: [{ id: 'def_manual', status: 'open' }],
  });
}

function payload(overrides = {}) {
  return {
    expectedRevision: 2,
    result: 'passed',
    resultTrust: 'manual-attested',
    actorLabel: '张测试',
    executedAt: '2026-12-25T10:00:00.000Z',
    note: '已在测试环境按步骤验证',
    evidenceRefs: ['ev_manual'],
    defectRefs: ['def_manual'],
    planId: 'plan_manual',
    ...overrides,
  };
}

test('records all manual results against the exact definition revision and references', () => {
  const project = fixture();
  for (const [index, result] of ['passed', 'failed', 'blocked', 'skipped'].entries()) {
    const record = recordManualExecution(project, 'tc_manual', payload({
      result,
      actorLabel: `测试员 ${index + 1}`,
      executedAt: `2026-12-25T10:0${index}:00.000Z`,
    }));
    assert.equal(record.projectId, project.id);
    assert.equal(record.qualityTaskId, 'qt_manual');
    assert.equal(record.planId, 'plan_manual');
    assert.equal(record.testcaseId, 'tc_manual');
    assert.equal(record.definitionRevision, 2);
    assert.equal(record.result, result);
    assert.equal(record.resultTrust, 'manual-attested');
    assert.equal(record.actorLabel, `测试员 ${index + 1}`);
    assert.equal(record.executedAt, `2026-12-25T10:0${index}:00.000Z`);
    assert.match(record.createdAt, /^\d{4}-\d{2}-\d{2}T/);
    assert.deepEqual(record.evidenceRefs, ['ev_manual']);
    assert.deepEqual(record.defectRefs, ['def_manual']);
  }
  assert.equal(project.manualExecutions.length, 4);
  assert.deepEqual(listManualExecutions(project, { testcaseId: 'tc_manual' }).map((item) => item.result), ['passed', 'failed', 'blocked', 'skipped']);
  assert.equal(listManualExecutions(project, { qualityTaskId: 'other' }).length, 0);
});

test('validates trust, result, actor, timestamps, references, and plan scope', () => {
  const project = fixture();
  const invalidPayloads = [
    payload({ unexpected: true }),
    payload({ resultTrust: undefined }),
    payload({ resultTrust: 'controlled-local' }),
    payload({ result: 'unknown' }),
    payload({ actorLabel: '   ' }),
    payload({ executedAt: 'not-a-timestamp' }),
    payload({ evidenceRefs: 'ev_manual' }),
    payload({ evidenceRefs: ['missing_evidence'] }),
    payload({ defectRefs: ['missing_defect'] }),
    payload({ planId: 'missing_plan' }),
  ];
  for (const input of invalidPayloads) {
    assert.throws(
      () => recordManualExecution(project, 'tc_manual', input),
      (error) => error.code === 'QUALITY_MANUAL_EXECUTION_INVALID',
      JSON.stringify(input),
    );
  }
  assert.throws(
    () => recordManualExecution(project, 'tc_manual', payload({ expectedRevision: 1 })),
    (error) => error.code === 'QUALITY_REVISION_CONFLICT',
  );
  assert.throws(
    () => recordManualExecution(project, 'missing_case', payload()),
    (error) => error.code === 'QUALITY_TESTCASE_NOT_FOUND',
  );
  assert.equal(project.manualExecutions.length, 0);

  const record = recordManualExecution(project, 'tc_manual', payload({ planId: undefined, evidenceRefs: [], defectRefs: [] }));
  assert.equal(record.planId, null);
  assert.equal(record.qualityTaskId, null);
  assert.deepEqual(record.evidenceRefs, []);
  assert.deepEqual(record.defectRefs, []);
});
