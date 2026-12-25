import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGate, makeProject } from '../helpers/quality-fixtures.js';
import { buildGateTrend } from '../../server/quality/gate-trend.js';

test('builds a stable computed-gate trend without approval gates', () => {
  const project = makeProject({ gates: [
    makeGate({ id: 'gate_b', qualityTaskId: 'task_1', kind: 'computed', verdict: 'BLOCK', calculatedAt: '2026-08-25T10:00:00Z' }),
    makeGate({ id: 'approval_1', qualityTaskId: 'task_1', kind: 'approval', status: 'approved', calculatedAt: '2026-08-25T09:00:00Z' }),
    makeGate({ id: 'gate_a', qualityTaskId: 'task_1', kind: 'computed', verdict: 'WARN', calculatedAt: '2026-08-25T10:00:00Z' }),
  ] });
  const trend = buildGateTrend(project, 'task_1');
  assert.deepEqual(trend.series.map((item) => item.id), ['gate_a', 'gate_b']);
  assert.deepEqual(trend.counts, { PASS: 0, WARN: 1, BLOCK: 1 });
  assert.equal(trend.consecutiveBlock, 1);
});

test('trend points use the effective exception state at read time', () => {
  const gate = makeGate({
    id: 'gate_exception_trend',
    qualityTaskId: 'task_exception',
    kind: 'computed',
    verdict: 'BLOCK',
    calculatedAt: '2026-08-25T10:00:00Z',
    checks: [{ key: 'scoped-block', status: 'failed', severity: 'block', waivable: true, explanation: '可豁免阻断' }],
    exceptions: [{
      checkKey: 'scoped-block',
      actorLabel: 'QA',
      reason: '负责人确认',
      expiresAt: '2026-08-26T00:00:00Z',
    }],
  });
  const project = makeProject({ gates: [gate] });
  assert.equal(buildGateTrend(project, 'task_exception', new Date('2026-08-25T12:00:00Z')).series[0].verdict, 'WARN');
  const expired = buildGateTrend(project, 'task_exception', new Date('2026-08-26T00:00:00Z'));
  assert.equal(expired.series[0].verdict, 'BLOCK');
  assert.deepEqual(expired.counts, { PASS: 0, WARN: 0, BLOCK: 1 });
});

test('trend preserves the stored rule version for each historical gate', () => {
  const project = makeProject({ gates: [
    makeGate({ id: 'gate_v1', qualityTaskId: 'task_rules', verdict: 'PASS', rulesetVersion: 'gate-rules-v1', calculatedAt: '2026-08-25T10:00:00Z' }),
    makeGate({ id: 'gate_v2', qualityTaskId: 'task_rules', verdict: 'BLOCK', rulesetVersion: 'gate-rules-v2', calculatedAt: '2026-08-25T11:00:00Z' }),
  ] });
  const trend = buildGateTrend(project, 'task_rules');
  assert.deepEqual(trend.series.map((item) => item.rulesetVersion), ['gate-rules-v1', 'gate-rules-v2']);
  assert.equal(project.gates[0].rulesetVersion, 'gate-rules-v1');
  assert.equal(project.gates[0].verdict, 'PASS');
});
