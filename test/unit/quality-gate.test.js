import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEvidenceBundle, makeProject, makeTestRun } from '../helpers/quality-fixtures.js';
import { applyGateExceptions, evaluateGate, evaluateQualityGate, normalizeGate, presentGate } from '../../server/quality/gate.js';

test('normalizes legacy approval gates without rewriting their historical fields', () => {
  const legacy = { id: 'gate_legacy', status: 'approved', decision: 'approve', requestedAt: '2026-08-25T10:00:00.000Z', decidedAt: '2026-08-25T11:00:00.000Z' };
  const normalized = normalizeGate(legacy);
  assert.equal(normalized.kind, 'approval');
  assert.equal(normalized.status, 'approved');
  assert.equal(normalized.decision, 'approve');
  assert.equal(normalized.requestedAt, legacy.requestedAt);
  assert.equal(normalized.decidedAt, legacy.decidedAt);
});

test('quality gate blocks failed runs, unready evidence, and open high risks', () => {
  const project = makeProject({ risks: [{ id: 'risk-1', severity: 'high', status: 'open' }] });
  project.qualityTasks.push({ id: 'task-risk', risks: [{ id: 'task-risk-1', severity: 'high', assessmentStatus: 'confirmed', dispositionStatus: 'open' }] });
  project.testruns.push(makeTestRun({ projectId: project.id, status: 'failed' }));
  project.evidenceBundles.push({ id: 'ev-1', testRunId: project.testruns[0].id, state: 'finalizing' });
  const result = evaluateQualityGate(project);
  assert.equal(result.status, 'blocked');
  assert.deepEqual(result.blockers, ['存在失败测试运行', '存在未就绪证据包', '存在未关闭高风险']);
});

test('quality gate does not pass cancelled, timed-out, or environment-error runs', () => {
  for (const status of ['cancelled', 'timed-out', 'environment-error']) {
    const project = makeProject();
    project.testruns.push(makeTestRun({ status }));

    const result = evaluateQualityGate(project);

    assert.equal(result.status, 'blocked', status);
    assert.deepEqual(result.blockers, ['存在非通过测试运行'], status);
  }
});

test('quality gate blocks passed runs without a controlled result source', () => {
  const project = makeProject();
  project.testruns.push(makeTestRun({ status: 'passed', resultTrust: 'imported-summary' }));

  const result = evaluateQualityGate(project);

  assert.equal(result.status, 'blocked');
  assert.deepEqual(result.blockers, ['存在来源未受控的测试运行']);
});

test('quality gate passes only when terminal runs and evidence are clean', () => {
  const project = makeProject();
  const run = makeTestRun({ projectId: project.id, status: 'passed' });
  project.testruns.push(run);
  project.evidenceBundles.push({ id: 'ev-1', testRunId: run.id, state: 'ready', integrity: 'verified' });
  const result = evaluateQualityGate(project);
  assert.equal(result.status, 'passed');
  assert.deepEqual(result.blockers, []);
});

test('quality gate does not report a pass before any test run exists', () => {
  const result = evaluateQualityGate(makeProject());
  assert.equal(result.status, 'not-evaluated');
  assert.deepEqual(result.blockers, []);
});

test('quality gate blocks ready evidence whose integrity is not verified', () => {
  const project = makeProject();
  const run = makeTestRun({ projectId: project.id, status: 'passed' });
  project.testruns.push(run);
  project.evidenceBundles.push({ id: 'ev-1', testRunId: run.id, state: 'ready', integrity: 'failed' });

  const result = evaluateQualityGate(project);

  assert.equal(result.status, 'blocked');
  assert.deepEqual(result.blockers, ['存在未就绪证据包']);
});

test('evaluates deterministic computed gates from provenance, evidence, risk, and run facts', () => {
  const provenance = { sourceDigests: ['source-v2'], commit: 'abc123', testPlanVersion: 2, regressionSetVersion: 3, profileId: 'profile_1', profileVersion: 4 };
  const run = makeTestRun({ id: 'run_passed', status: 'passed', resultTrust: 'controlled-local', provenance });
  const evidence = makeEvidenceBundle({ id: 'evidence_1', testRunId: run.id, provenance, state: 'ready', integrity: 'verified' });
  const rules = { version: 'gate-rules-v1', requireVerifiedEvidence: true, blockCriticalOpenRisk: true };
  const pass = evaluateGate({ latestRun: run, evidence: [evidence], provenance, risks: [] }, rules);
  assert.equal(pass.verdict, 'PASS');
  assert.equal(pass.rulesetVersion, 'gate-rules-v1');
  assert.ok(pass.inputDigest);

  const stale = evaluateGate({ latestRun: { ...run, provenance: { ...provenance, commit: 'old' } }, evidence: [evidence], provenance, risks: [] }, rules);
  assert.equal(stale.verdict, 'BLOCK');
  assert.equal(stale.checks.find((check) => check.key === 'stale-evidence').status, 'failed');

  const critical = evaluateGate({ latestRun: run, evidence: [evidence], provenance, risks: [{ severity: 'critical', assessmentStatus: 'confirmed', dispositionStatus: 'open' }] }, rules);
  assert.equal(critical.verdict, 'BLOCK');
  assert.equal(critical.checks.find((check) => check.key === 'critical-risk').waivable, false);

  const missingEvidence = evaluateGate({ latestRun: run, evidence: [], provenance, risks: [] }, rules);
  assert.equal(missingEvidence.verdict, 'BLOCK');
  assert.equal(missingEvidence.checks.find((check) => check.key === 'verified-evidence').waivable, false);

  const failedIntegrity = evaluateGate({ latestRun: run, evidence: [{ ...evidence, integrity: 'failed' }], provenance, risks: [] }, rules);
  assert.equal(failedIntegrity.verdict, 'BLOCK');
  assert.equal(failedIntegrity.checks.find((check) => check.key === 'verified-evidence').status, 'failed');
});

test('rule v2 records coverage and open-defect facts without rewriting v1 results', () => {
  const provenance = {
    projectId: 'project_rules',
    qualityTaskId: 'task_rules',
    planId: 'plan_rules',
    testPlanVersion: 1,
    profileId: 'profile_rules',
    profileVersion: 1,
    sourceDigests: [],
    commit: 'rules-commit',
    regressionSetVersion: null,
  };
  const run = makeTestRun({ id: 'run_rules', projectId: provenance.projectId, status: 'passed', resultTrust: 'controlled-local', provenance });
  const evidence = makeEvidenceBundle({ id: 'evidence_rules', testRunId: run.id, state: 'ready', integrity: 'verified', provenance });
  const facts = {
    provenance,
    latestRun: run,
    evidence: [evidence],
    risks: [],
    defects: [
      { id: 'defect-major', status: 'open', severity: 'major' },
      { id: 'defect-minor', status: 'open', severity: 'minor' },
      { id: 'defect-closed', status: 'closed', severity: 'critical' },
    ],
    coverage: {
      requirementIds: ['req-1', 'req-2'],
      coveredRequirementRefs: ['req-1'],
      uncoveredRequirementRefs: ['req-2'],
    },
    requirementRefs: ['req-1'],
    defectRefs: ['defect-major'],
  };
  const v1 = evaluateGate(facts, { version: 'gate-rules-v1', requireVerifiedEvidence: true, blockCriticalOpenRisk: true });
  assert.equal(v1.rulesetVersion, 'gate-rules-v1');
  assert.equal(v1.verdict, 'PASS');
  assert.equal(v1.checks.some((item) => item.key === 'open-defects'), false);
  assert.equal(v1.checks.some((item) => item.key === 'requirement-coverage'), false);
  const v2 = evaluateGate(facts, { version: 'gate-rules-v2', requireVerifiedEvidence: true, blockCriticalOpenRisk: true });
  assert.equal(v2.rulesetVersion, 'gate-rules-v2');
  assert.equal(v2.verdict, 'BLOCK');
  const defects = v2.checks.find((item) => item.key === 'open-defects');
  assert.equal(defects.status, 'failed');
  assert.equal(defects.severity, 'block');
  assert.deepEqual(defects.defectRefs, ['defect-major', 'defect-minor']);
  const coverage = v2.checks.find((item) => item.key === 'requirement-coverage');
  assert.equal(coverage.status, 'failed');
  assert.equal(coverage.severity, 'warn');
  assert.equal(coverage.waivable, true);
  assert.deepEqual(coverage.requirementRefs, ['req-2']);
  assert.deepEqual(v2.factBasis.criticalTest, { runRefs: ['run_rules'], status: 'passed', resultTrust: 'controlled-local' });
  assert.deepEqual(v2.factBasis.defects, { openRefs: ['defect-major', 'defect-minor'], severeRefs: ['defect-major'] });
  assert.deepEqual(v2.factBasis.coverage.uncoveredRequirementRefs, ['req-2']);
  assert.deepEqual(v2.references.defects, ['defect-major', 'defect-minor']);
  assert.deepEqual(v2.references.requirements, ['req-1', 'req-2']);
  assert.notEqual(v2.inputDigest, v1.inputDigest);
});

test('gate exceptions only waive eligible warnings and never change the verdict to pass', () => {
  const result = { verdict: 'WARN', checks: [{ key: 'medium-coverage', status: 'failed', severity: 'warn', waivable: true, explanation: '范围覆盖不足' }] };
  const now = new Date('2026-08-25T00:00:00.000Z');
  const applied = applyGateExceptions(result, [{ checkKey: 'medium-coverage', actorLabel: 'QA', reason: '本次范围外', expiresAt: '2026-08-26T00:00:00.000Z' }], now);
  assert.equal(applied.verdict, 'WARN');
  assert.equal(applied.checks[0].waived, true);
  const blocked = applyGateExceptions({ verdict: 'BLOCK', checks: [{ key: 'critical-risk', status: 'failed', waivable: false }] }, [{ checkKey: 'critical-risk', actorLabel: 'QA', reason: '接受', expiresAt: '2026-08-26T00:00:00.000Z' }], now);
  assert.equal(blocked.verdict, 'BLOCK');
  assert.equal(blocked.checks[0].waived, false);
});

test('projects gate exceptions at read time without mutating the stored checks', () => {
  const checks = [{ key: 'medium-coverage', status: 'failed', severity: 'warn', waivable: true, explanation: '范围覆盖不足', evidenceRefs: [] }];
  const exception = {
    checkKey: 'medium-coverage',
    actorLabel: 'QA',
    reason: '本次范围外',
    expiresAt: '2026-08-26T00:00:00.000Z',
    createdAt: '2026-08-25T00:00:00.000Z',
  };
  const gate = {
    id: 'gate_projection',
    kind: 'computed',
    revision: 2,
    verdict: 'WARN',
    checks,
    exceptions: [exception],
    calculatedAt: '2026-08-25T00:00:00.000Z',
  };

  const active = presentGate(gate, new Date('2026-08-25T12:00:00.000Z'));
  assert.equal(active.verdict, 'WARN');
  assert.equal(active.checks[0].waived, true);
  assert.equal(active.checks[0].exception.reason, '本次范围外');
  assert.equal(active.originalChecks[0].waived, undefined);
  assert.equal(active.originalVerdict, 'WARN');
  assert.equal(active.exceptions[0].effectiveStatus, 'active');
  assert.equal(gate.checks[0].waived, undefined);

  const expired = presentGate(gate, new Date('2026-08-26T00:00:00.000Z'));
  assert.equal(expired.verdict, 'WARN');
  assert.equal(expired.checks[0].waived, false);
  assert.equal(expired.exceptions[0].effectiveStatus, 'expired');
  assert.equal(expired.originalChecks[0].waived, undefined);
});

test('an exception on a waivable block can lower BLOCK only to WARN', () => {
  const result = {
    verdict: 'BLOCK',
    checks: [{ key: 'scoped-block', status: 'failed', severity: 'block', waivable: true, explanation: '可豁免阻断' }],
  };
  const applied = applyGateExceptions(result, [{
    checkKey: 'scoped-block',
    actorLabel: 'QA',
    reason: '经负责人确认',
    expiresAt: '2026-08-26T00:00:00.000Z',
  }], new Date('2026-08-25T00:00:00.000Z'));
  assert.equal(applied.verdict, 'WARN');
  assert.equal(applied.checks[0].waived, true);
});

test('reconstructs original checks for legacy gates whose stored checks were already waived', () => {
  const exception = {
    checkKey: 'medium-coverage',
    actorLabel: 'QA',
    reason: '历史例外',
    expiresAt: '2026-08-26T00:00:00.000Z',
    createdAt: '2026-08-25T00:00:00.000Z',
  };
  const legacy = {
    id: 'gate_legacy_exception',
    kind: 'computed',
    verdict: 'WARN',
    revision: 2,
    checks: [{ key: 'medium-coverage', status: 'failed', severity: 'warn', waivable: true, explanation: '范围覆盖不足', waived: true, exception }],
    exceptions: [exception],
  };
  const active = presentGate(legacy, new Date('2026-08-25T12:00:00.000Z'));
  assert.equal(active.checks[0].waived, true);
  assert.equal(active.originalChecks[0].waived, undefined);
  assert.equal(legacy.checks[0].waived, true);

  const expired = presentGate(legacy, new Date('2026-08-26T00:00:00.000Z'));
  assert.equal(expired.checks[0].waived, false);
  assert.equal(expired.verdict, 'WARN');
});
