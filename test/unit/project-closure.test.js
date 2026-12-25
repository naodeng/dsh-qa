import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEvidenceBundle, makeProject, makeTestCase, makeTestRun } from '../helpers/quality-fixtures.js';
import { evaluateProjectClosure, projectClosureSummary } from '../../server/quality/closure.js';
import { buildGateFacts } from '../../server/quality/gate-facts.js';

function task(id, title) {
  return { id, projectId: 'prj_closure', title, version: 1, sources: [], risks: [] };
}

function passingProject() {
  const primary = task('qt_closure_pass', '支付验收');
  const testcase = makeTestCase({ id: 'tc_closure_pass', target: 'test/fixtures/runner/pass.fixture.mjs' });
  const project = makeProject({
    id: 'prj_closure',
    qualityTasks: [primary],
    testcases: [testcase],
    testPlans: [{ id: 'plan_closure_pass', qualityTaskId: primary.id, version: 1, status: 'reviewed', testcaseIds: [testcase.id] }],
    executionProfiles: [{ id: 'profile_closure', version: 1, currentVersion: 1, versions: [{ version: 1 }] }],
  });
  return { project, primary, testcase };
}

function addPassingRun(project, qualityTaskId, runId) {
  const run = makeTestRun({ id: runId, projectId: project.id, status: 'passed', resultTrust: 'controlled-local', provenance: {} });
  project.testruns.push(run);
  const taskRecord = project.qualityTasks.find((item) => item.id === qualityTaskId);
  const facts = buildGateFacts(project, taskRecord);
  run.provenance = structuredClone(facts.provenance);
  project.evidenceBundles.push(makeEvidenceBundle({
    id: `ev_${runId}`,
    testRunId: run.id,
    state: 'ready',
    integrity: 'verified',
    provenance: structuredClone(facts.provenance),
  }));
  return run;
}

test('release requires passing current task facts; no-run and rerun paths are explicit', () => {
  const noRun = passingProject();
  const blocked = evaluateProjectClosure(noRun.project);
  assert.equal(blocked.mode, 'release');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.verified, false);
  assert.equal(blocked.outcome, 'release-blocked');
  assert.equal(blocked.noRunPolicy, 'release-requires-controlled-run');
  assert.ok(blocked.blockers.some((message) => /受控且通过的关键测试运行/.test(message)));

  addPassingRun(noRun.project, noRun.primary.id, 'run_closure_failed');
  noRun.project.testruns[0].status = 'failed';
  const unresolved = evaluateProjectClosure(noRun.project);
  assert.equal(unresolved.allowed, false);
  assert.ok(unresolved.blockers.length > 0);

  addPassingRun(noRun.project, noRun.primary.id, 'run_closure_rerun');
  const recovered = evaluateProjectClosure(noRun.project);
  assert.equal(recovered.allowed, true);
  assert.equal(recovered.verified, true);
  assert.equal(recovered.outcome, 'release-verified');
  assert.equal(recovered.taskResults[0].verdict, 'PASS');
  assert.deepEqual(recovered.blockers, []);
});

test('archive is allowed without quality verification and is never marked verified', () => {
  const noRun = passingProject();
  const archive = evaluateProjectClosure(noRun.project, { mode: 'archive' });
  assert.equal(archive.allowed, true);
  assert.equal(archive.verified, false);
  assert.equal(archive.mode, 'archive');
  assert.equal(archive.outcome, 'archive-unverified');
  assert.deepEqual(archive.blockers, []);
  assert.ok(archive.qualityBlockers.length > 0);
  assert.equal(archive.noRunPolicy, 'archive-allowed-unverified');

  const empty = makeProject({ status: 'closed' });
  assert.deepEqual(projectClosureSummary(empty), { mode: null, outcome: 'legacy-unverified', verified: false });
  empty.closure = { mode: 'release', verified: false, outcome: 'release-blocked' };
  assert.equal(projectClosureSummary(empty).verified, false);
});

test('release scope can exclude another quality task and records task-level verdicts', () => {
  const project = passingProject();
  addPassingRun(project.project, project.primary.id, 'run_scope_pass');
  project.project.qualityTasks.push(task('qt_closure_other', '待定范围'));
  const all = evaluateProjectClosure(project.project);
  assert.equal(all.allowed, false);
  assert.equal(all.taskResults.length, 2);
  assert.equal(all.taskResults.find((item) => item.qualityTaskId === 'qt_closure_other').verdict, 'BLOCK');

  const scoped = evaluateProjectClosure(project.project, { qualityTaskIds: [project.primary.id] });
  assert.equal(scoped.allowed, true);
  assert.deepEqual(scoped.qualityTaskIds, [project.primary.id]);
  assert.equal(scoped.scope.kind, 'explicit');
  assert.equal(scoped.taskResults.length, 1);
});

test('closure rejects invalid mode and unknown scope without treating empty scope as all tasks', () => {
  const project = passingProject();
  addPassingRun(project.project, project.primary.id, 'run_invalid_scope');
  assert.throws(() => evaluateProjectClosure(project.project, { mode: 'publish' }), (error) => error.code === 'QUALITY_PROJECT_CLOSURE_INVALID');
  assert.throws(() => evaluateProjectClosure(project.project, { qualityTaskIds: [] }), (error) => error.code === 'QUALITY_PROJECT_CLOSURE_INVALID');
  assert.throws(() => evaluateProjectClosure(project.project, { qualityTaskIds: ['missing'] }), (error) => error.code === 'QUALITY_PROJECT_CLOSURE_INVALID');
});
