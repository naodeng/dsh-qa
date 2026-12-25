import test from 'node:test';
import assert from 'node:assert/strict';
import { makeProject, makeQualityTaskPair, makeTestCase, makeTestRun, makeEvidenceBundle } from '../helpers/quality-fixtures.js';
import { buildGateFacts } from '../../server/quality/gate-facts.js';
import { createTestPlan, createTestPlanVersion } from '../../server/quality/test-plan.js';
import { createRegressionSet } from '../../server/quality/regression.js';
import { evaluateGate } from '../../server/quality/gate.js';
import { testcaseDefinitionDigest, updateTestCaseDefinition } from '../../server/quality/testcase.js';

const RULES = { version: 'gate-rules-v1', requireVerifiedEvidence: true, blockCriticalOpenRisk: true };

function makeGateFixture() {
  const project = makeProject({ id: 'prj_gate_facts', workspacePath: '' });
  const [taskA, taskB] = makeQualityTaskPair(project.id);
  const testcase = makeTestCase({ id: 'tc_gate_facts', target: 'test/fixtures/runner/pass.fixture.mjs' });
  project.qualityTasks.push(taskA, taskB);
  project.testcases.push(testcase);
  const planA = createTestPlan(project, taskA.id, [testcase.id]);
  const planB = createTestPlan(project, taskB.id, [testcase.id]);
  project.executionProfiles.push({
    id: 'profile_facts',
    version: 1,
    currentVersion: 1,
    versions: [{ version: 1 }],
  });
  return { project, taskA, taskB, planA, planB };
}

function provenanceFor(fixture, task, plan, overrides = {}) {
  return {
    projectId: fixture.project.id,
    qualityTaskId: task.id,
    planId: plan.id,
    testPlanVersion: plan.version,
    profileId: 'profile_facts',
    profileVersion: 1,
    sourceDigests: [],
    commit: null,
    regressionSetVersion: null,
    ...overrides,
  };
}

function addRun(fixture, task, plan, { status = 'passed', provenance = {}, evidence = true } = {}) {
  const run = makeTestRun({
    projectId: fixture.project.id,
    status,
    resultTrust: 'controlled-local',
    provenance: provenanceFor(fixture, task, plan, provenance),
  });
  fixture.project.testruns.push(run);
  if (evidence) {
    fixture.project.evidenceBundles.push(makeEvidenceBundle({
      testRunId: run.id,
      state: 'ready',
      integrity: 'verified',
      provenance: structuredClone(run.provenance),
    }));
  }
  return run;
}

test('selects the latest run for the same quality task and keeps foreign runs out', () => {
  const fixture = makeGateFixture();
  const runA = addRun(fixture, fixture.taskA, fixture.planA);

  assert.equal(buildGateFacts(fixture.project, fixture.taskB).latestRun, null);
  assert.equal(buildGateFacts(fixture.project, fixture.taskB).evidence.length, 0);
  assert.equal(buildGateFacts(fixture.project, fixture.taskA).latestRun.id, runA.id);

  const runB = addRun(fixture, fixture.taskB, fixture.planB, { status: 'failed', evidence: false });
  assert.equal(buildGateFacts(fixture.project, fixture.taskA).latestRun.id, runA.id);
  assert.equal(buildGateFacts(fixture.project, fixture.taskB).latestRun.id, runB.id);
  assert.equal(buildGateFacts(fixture.project, fixture.taskB).evidence.length, 0);
  assert.equal(evaluateGate(buildGateFacts(fixture.project, fixture.taskA), RULES).verdict, 'PASS');
  assert.equal(evaluateGate(buildGateFacts(fixture.project, fixture.taskB), RULES).verdict, 'BLOCK');
});

test('resolves a legacy run through its plan and ignores unattributed history', () => {
  const fixture = makeGateFixture();
  const legacy = makeTestRun({
    projectId: fixture.project.id,
    status: 'passed',
    resultTrust: 'controlled-local',
    provenance: {
      planId: fixture.planA.id,
      testPlanVersion: 1,
      profileId: 'profile_facts',
      profileVersion: 1,
      sourceDigests: [],
      commit: null,
    },
  });
  fixture.project.testruns.push(legacy);
  fixture.project.evidenceBundles.push(makeEvidenceBundle({
    testRunId: legacy.id,
    state: 'ready',
    integrity: 'verified',
    provenance: structuredClone(legacy.provenance),
  }));
  const facts = buildGateFacts(fixture.project, fixture.taskA);
  assert.equal(facts.latestRun.id, legacy.id);
  assert.equal(evaluateGate(facts, RULES).verdict, 'PASS');
  assert.equal(buildGateFacts(fixture.project, fixture.taskB).latestRun, null);

  const unattributed = makeTestRun({ projectId: fixture.project.id, status: 'failed', provenance: {} });
  fixture.project.testruns.push(unattributed);
  assert.equal(buildGateFacts(fixture.project, fixture.taskA).latestRun.id, legacy.id);
  assert.equal(buildGateFacts(fixture.project, fixture.taskB).latestRun, null);
});

test('reads current plan, profile, regression, and evidence without falling back to historical versions', () => {
  const fixture = makeGateFixture();
  addRun(fixture, fixture.taskA, fixture.planA);
  fixture.project.regressionSets.push({ id: 'regression_facts', qualityTaskId: fixture.taskA.id, version: 1 });

  const first = buildGateFacts(fixture.project, fixture.taskA);
  assert.deepEqual(first, buildGateFacts(fixture.project, fixture.taskA));
  assert.deepEqual(
    { planId: first.provenance.planId, planVersion: first.provenance.testPlanVersion, profileVersion: first.provenance.profileVersion, regressionVersion: first.provenance.regressionSetVersion },
    { planId: fixture.planA.id, planVersion: 1, profileVersion: 1, regressionVersion: 1 },
  );

  const activePlan = createTestPlanVersion(fixture.project, fixture.planA.id, { testcaseIds: [fixture.planA.testcaseIds[0]] });
  fixture.project.executionProfiles[0].currentVersion = 2;
  fixture.project.executionProfiles[0].versions.push({ version: 2 });
  fixture.project.regressionSets[0].version = 2;
  const changed = buildGateFacts(fixture.project, fixture.taskA);
  assert.deepEqual(
    { planId: changed.provenance.planId, planVersion: changed.provenance.testPlanVersion, profileVersion: changed.provenance.profileVersion, regressionVersion: changed.provenance.regressionSetVersion },
    { planId: activePlan.id, planVersion: 2, profileVersion: 2, regressionVersion: 2 },
  );
  assert.equal(evaluateGate(changed, RULES).checks.find((check) => check.key === 'stale-evidence').status, 'failed');

  fixture.project.executionProfiles.length = 0;
  fixture.project.regressionSets.length = 0;
  const removed = buildGateFacts(fixture.project, fixture.taskA);
  assert.equal(removed.provenance.profileVersion, null);
  assert.equal(removed.provenance.regressionSetVersion, null);
  assert.equal(removed.provenance.planId, activePlan.id);
});

test('the latest result for the active scope decides gate recovery, not an older pass', () => {
  const fixture = makeGateFixture();
  addRun(fixture, fixture.taskA, fixture.planA, { status: 'failed', evidence: false });
  assert.equal(evaluateGate(buildGateFacts(fixture.project, fixture.taskA), RULES).verdict, 'BLOCK');

  addRun(fixture, fixture.taskA, fixture.planA, { status: 'passed' });
  assert.equal(evaluateGate(buildGateFacts(fixture.project, fixture.taskA), RULES).verdict, 'PASS');

  addRun(fixture, fixture.taskA, fixture.planA, { status: 'failed', evidence: false });
  assert.equal(evaluateGate(buildGateFacts(fixture.project, fixture.taskA), RULES).verdict, 'BLOCK');
});

test('current testcase definitions stale runs with a digest or legacy post-run edits', () => {
  const projectFixture = makeGateFixture();
  const testcase = projectFixture.project.testcases[0];
  const digest = testcaseDefinitionDigest([testcase]);
  addRun(projectFixture, projectFixture.taskA, projectFixture.planA, { provenance: { definitionDigest: digest } });
  assert.equal(evaluateGate(buildGateFacts(projectFixture.project, projectFixture.taskA), RULES).verdict, 'PASS');

  updateTestCaseDefinition(projectFixture.project, testcase.id, { expectedRevision: 1, expected: '当前定义已变化' });
  const current = buildGateFacts(projectFixture.project, projectFixture.taskA);
  assert.equal(current.provenance.definitionDigest, testcaseDefinitionDigest([testcase]));
  assert.notEqual(current.provenance.definitionDigest, digest);
  const stale = evaluateGate(current, RULES);
  assert.equal(stale.verdict, 'BLOCK');
  assert.ok(stale.checks.find((check) => check.key === 'stale-evidence').staleFields.includes('definitionDigest'));

  const legacyFixture = makeGateFixture();
  const legacyTestcase = legacyFixture.project.testcases[0];
  addRun(legacyFixture, legacyFixture.taskA, legacyFixture.planA);
  assert.equal(evaluateGate(buildGateFacts(legacyFixture.project, legacyFixture.taskA), RULES).verdict, 'PASS');
  updateTestCaseDefinition(legacyFixture.project, legacyTestcase.id, { expectedRevision: 1, steps: '运行后新增步骤' });
  const legacyAfterEdit = evaluateGate(buildGateFacts(legacyFixture.project, legacyFixture.taskA), RULES);
  assert.equal(legacyAfterEdit.verdict, 'BLOCK');
  assert.ok(legacyAfterEdit.checks.find((check) => check.key === 'stale-evidence').staleFields.includes('definitionDigest'));
});

test('a legacy run is stale when the definition changed during the run lifecycle', () => {
  const fixture = makeGateFixture();
  const testcase = fixture.project.testcases[0];
  const run = addRun(fixture, fixture.taskA, fixture.planA);
  run.createdAt = '2026-01-01T00:00:00.000Z';
  run.updatedAt = '2026-02-01T00:00:00.000Z';
  testcase.definitionRevision = 2;
  testcase.definitionHistory = [{
    fromRevision: 1,
    toRevision: 2,
    at: '2026-01-15T00:00:00.000Z',
    source: 'http',
    changedFields: { expected: { from: '', to: '运行期间发生变化' } },
  }];

  const result = evaluateGate(buildGateFacts(fixture.project, fixture.taskA), RULES);
  assert.equal(result.verdict, 'BLOCK');
  assert.ok(result.checks.find((check) => check.key === 'stale-evidence').staleFields.includes('definitionDigest'));
});

test('coverage uses the reviewed plan scope, not the regression-run subset', () => {
  const project = makeProject({ id: 'prj_gate_coverage', workspacePath: '' });
  const task = { id: 'task_coverage', projectId: project.id, version: 1, sources: [], risks: [] };
  const covered = makeTestCase({ id: 'tc_covered' });
  const other = makeTestCase({ id: 'tc_other' });
  project.qualityTasks.push(task);
  project.testcases.push(covered, other);
  project.requirements.push({ id: 'req_covered', links: [{ testcaseId: covered.id }] });
  const plan = createTestPlan(project, task.id, [covered.id, other.id]);
  const set = createRegressionSet(project, { name: '排除覆盖用例', testCaseIds: [other.id] });
  set.qualityTaskId = task.id;

  const facts = buildGateFacts(project, task);
  assert.equal(facts.provenance.planId, plan.id);
  assert.deepEqual(facts.coverage.requirementIds, ['req_covered']);
  assert.deepEqual(facts.coverage.coveredRequirementRefs, ['req_covered']);
  assert.deepEqual(facts.coverage.uncoveredRequirementRefs, []);
});
