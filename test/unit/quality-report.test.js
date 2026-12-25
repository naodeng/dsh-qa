import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEvidenceBundle, makeGate, makeProject, makeTestRun } from '../helpers/quality-fixtures.js';
import { buildDeliveryReport } from '../../server/quality/report.js';
import { evaluateGate } from '../../server/quality/gate.js';

test('builds a traceable report from the saved gate without recalculating it', () => {
  const gate = makeGate({ id: 'gate_report', verdict: 'BLOCK', checks: [{ key: 'critical-risk', evidenceRefs: ['evidence_report'] }] });
  const project = makeProject({ gates: [gate], evidenceBundles: [makeEvidenceBundle({ id: 'evidence_report', state: 'ready', integrity: 'verified' })] });
  const report = buildDeliveryReport(project, gate.id);
  assert.equal(report.verdict, 'BLOCK');
  assert.deepEqual(report.evidenceRefs, ['evidence_report']);
  assert.equal(report.warnings.length, 0);
});

test('reports missing saved evidence references instead of hiding them', () => {
  const gate = makeGate({ id: 'gate_missing', verdict: 'WARN', checks: [{ key: 'coverage', evidenceRefs: ['missing_evidence'] }] });
  const report = buildDeliveryReport(makeProject({ gates: [gate] }), gate.id);
  assert.match(report.warnings[0], /引用不存在/);
});

test('reports saved evidence references that later fail integrity verification', () => {
  const gate = makeGate({ id: 'gate_failed_evidence', verdict: 'PASS', checks: [{ key: 'verified-evidence', evidenceRefs: ['evidence_failed'] }] });
  const project = makeProject({ gates: [gate], evidenceBundles: [makeEvidenceBundle({ id: 'evidence_failed', state: 'integrity-failed', integrity: 'failed' })] });

  const report = buildDeliveryReport(project, gate.id);

  assert.match(report.warnings[0], /完整性/);
});

test('distinguishes run, evidence, risk, requirement, and defect references in a real gate', () => {
  const provenance = { sourceDigests: [], commit: null };
  const run = makeTestRun({ id: 'run_report_real', status: 'passed', resultTrust: 'controlled-local', provenance });
  const evidence = makeEvidenceBundle({ id: 'ev_report_real', testRunId: run.id, state: 'ready', integrity: 'verified', provenance });
  const risk = { id: 'risk_report_real', severity: 'low', assessmentStatus: 'candidate', dispositionStatus: 'open' };
  const project = makeProject({
    testruns: [run],
    evidenceBundles: [evidence],
    requirements: [{ id: 'req_report_real' }],
    defects: [{ id: 'def_report_real' }],
    qualityTasks: [{ id: 'task_report_real', risks: [risk] }],
  });
  const evaluated = evaluateGate({
    latestRun: run,
    evidence: [evidence],
    provenance,
    risks: [risk],
    requirementRefs: ['req_report_real'],
    defectRefs: ['def_report_real'],
  }, { version: 'gate-rules-v1', requireVerifiedEvidence: true, blockCriticalOpenRisk: true });
  assert.equal(evaluated.verdict, 'PASS');
  const gate = { id: 'gate_report_trace', qualityTaskId: 'task_report_real', kind: 'computed', revision: 1, ...evaluated, exceptions: [], calculatedAt: '2026-12-25T00:00:00.000Z' };
  project.gates.push(gate);

  const report = buildDeliveryReport(project, gate.id);
  assert.equal(report.verdict, 'PASS');
  assert.deepEqual(report.warnings, []);
  assert.deepEqual(report.evidenceRefs, ['ev_report_real']);
  assert.deepEqual(report.references, {
    runs: ['run_report_real'],
    evidence: ['ev_report_real'],
    risks: ['risk_report_real'],
    requirements: ['req_report_real'],
    defects: ['def_report_real'],
  });
});

test('does not report legacy run references as missing evidence', () => {
  const run = makeTestRun({ id: 'run_report_legacy', status: 'passed', resultTrust: 'controlled-local' });
  const evidence = makeEvidenceBundle({ id: 'ev_report_legacy', testRunId: run.id, state: 'ready', integrity: 'verified' });
  const gate = makeGate({
    id: 'gate_report_legacy',
    kind: 'computed',
    verdict: 'PASS',
    checks: [
      { key: 'critical-test-result', status: 'passed', evidenceRefs: [run.id] },
      { key: 'verified-evidence', status: 'passed', evidenceRefs: [evidence.id] },
    ],
  });
  const report = buildDeliveryReport(makeProject({ testruns: [run], evidenceBundles: [evidence], gates: [gate] }), gate.id);

  assert.deepEqual(report.warnings, []);
  assert.deepEqual(report.references.runs, ['run_report_legacy']);
  assert.deepEqual(report.references.evidence, ['ev_report_legacy']);
  assert.deepEqual(report.evidenceRefs, ['ev_report_legacy']);
});

test('reports the effective exception state while preserving original checks', () => {
  const check = { key: 'scoped-block', status: 'failed', severity: 'block', waivable: true, explanation: '可豁免阻断', evidenceRefs: [] };
  const base = { id: 'gate_report_exception', kind: 'computed', verdict: 'BLOCK', revision: 2, checks: [check], calculatedAt: '2026-12-25T00:00:00.000Z' };
  const active = { ...base, exceptions: [{ checkKey: 'scoped-block', actorLabel: 'QA', reason: '负责人确认', expiresAt: '2999-01-01T00:00:00.000Z' }] };
  const report = buildDeliveryReport(makeProject({ gates: [active] }), active.id);
  assert.equal(report.verdict, 'WARN');
  assert.equal(report.checks[0].waived, true);
  assert.equal(report.originalVerdict, 'BLOCK');
  assert.equal(report.originalChecks[0].waived, undefined);

  const expired = { ...base, exceptions: [{ ...active.exceptions[0], expiresAt: '2000-01-01T00:00:00.000Z' }] };
  const expiredReport = buildDeliveryReport(makeProject({ gates: [expired] }), expired.id);
  assert.equal(expiredReport.verdict, 'BLOCK');
  assert.equal(expiredReport.checks[0].waived, false);
});

test('reports manual executions separately from controlled automation and marks stale definitions', () => {
  const base = {
    projectId: 'project_manual_report',
    qualityTaskId: 'task_manual_report',
    planId: 'plan_manual_report',
    testcaseId: 'tc_manual_report',
    resultTrust: 'manual-attested',
    actorLabel: '张测试',
    evidenceRefs: [],
    defectRefs: [],
  };
  const project = makeProject({
    testPlans: [{ id: 'plan_manual_report', qualityTaskId: 'task_manual_report', testcaseIds: ['tc_manual_report'] }],
    testcases: [{ id: 'tc_manual_report', definitionRevision: 2 }],
    manualExecutions: [
      { ...base, id: 'manual_current', definitionRevision: 2, result: 'passed', executedAt: '2026-12-25T11:00:00.000Z' },
      { ...base, id: 'manual_stale', definitionRevision: 1, result: 'failed', executedAt: '2026-12-25T10:00:00.000Z' },
      { ...base, id: 'manual_other_task', qualityTaskId: 'other_task', planId: 'other_plan', definitionRevision: 2, result: 'passed', executedAt: '2026-12-25T12:00:00.000Z' },
    ],
    gates: [makeGate({ id: 'gate_manual_report', qualityTaskId: 'task_manual_report', kind: 'computed', verdict: 'PASS', checks: [] })],
  });

  const report = buildDeliveryReport(project, 'gate_manual_report');
  assert.equal(report.verdict, 'PASS');
  assert.deepEqual(report.manualExecutions.map((item) => item.id), ['manual_current', 'manual_stale']);
  assert.equal(report.manualExecutions[0].stale, false);
  assert.equal(report.manualExecutions[1].stale, true);
  assert.equal(report.manualExecutions[1].currentDefinitionRevision, 2);
  assert.deepEqual(report.manualExecutionSummary, {
    total: 2,
    current: 1,
    stale: 1,
    passed: 1,
    failed: 1,
    blocked: 0,
    skipped: 0,
  });
  assert.deepEqual(report.warnings, []);
  assert.deepEqual(report.evidenceRefs, []);
});
