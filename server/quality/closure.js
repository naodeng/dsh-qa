import { CURRENT_GATE_RULESET, evaluateGate, evaluateQualityGate, getGateRules, presentGate } from './gate.js';
import { buildGateFacts } from './gate-facts.js';

const POLICY_VERSION = 'project-closure-v1';
const MODES = new Set(['release', 'archive']);

function closureError(message) {
  const error = new Error(message);
  error.code = 'QUALITY_PROJECT_CLOSURE_INVALID';
  return error;
}

export function evaluateProjectClosure(project, options = {}) {
  const mode = options.mode ?? 'release';
  if (!MODES.has(mode)) throw closureError('结项模式必须是 release 或 archive');
  const rules = getGateRules(options.rulesetVersion || CURRENT_GATE_RULESET);
  const tasks = project?.qualityTasks || [];
  let scopedTasks;
  let scope;
  if (options.qualityTaskIds !== undefined) {
    if (!Array.isArray(options.qualityTaskIds) || !options.qualityTaskIds.length || options.qualityTaskIds.some((id) => typeof id !== 'string' || !id.trim())) {
      throw closureError('qualityTaskIds 必须是非空字符串数组');
    }
    const ids = [...new Set(options.qualityTaskIds.map((id) => id.trim()))];
    scopedTasks = ids.map((id) => tasks.find((task) => task.id === id));
    if (scopedTasks.some((task) => !task)) throw closureError('发布范围包含不存在的质量任务');
    scope = { kind: 'explicit', qualityTaskIds: ids };
  } else if (tasks.length) {
    scopedTasks = tasks;
    scope = { kind: 'all', qualityTaskIds: tasks.map((task) => task.id) };
  } else {
    scopedTasks = [];
    scope = { kind: 'legacy-project', qualityTaskIds: [] };
  }

  const taskResults = [];
  const warnings = [];
  const qualityBlockers = [];
  for (const task of scopedTasks) {
    const latestGate = (project.gates || []).filter((gate) => gate.kind === 'computed' && gate.qualityTaskId === task.id).at(-1);
    const base = evaluateGate(buildGateFacts(project, task), rules);
    const effective = latestGate?.exceptions?.length
      ? presentGate({ ...base, exceptions: structuredClone(latestGate.exceptions) })
      : base;
    const failedChecks = effective.checks.filter((item) => item.status === 'failed');
    taskResults.push({
      qualityTaskId: task.id,
      title: task.title || task.id,
      verdict: effective.verdict,
      rulesetVersion: effective.rulesetVersion,
      checks: structuredClone(effective.checks),
      blockers: failedChecks.map((item) => item.explanation),
      warnings: failedChecks.filter((item) => item.severity === 'warn').map((item) => item.explanation),
    });
    if (effective.verdict !== 'PASS') {
      qualityBlockers.push(`${task.title || task.id}：${failedChecks.map((item) => item.explanation).join('、') || `门禁结论为 ${effective.verdict}`}`);
    }
    warnings.push(...failedChecks.filter((item) => item.severity === 'warn').map((item) => item.explanation));
  }
  let legacyGate = null;
  if (!scopedTasks.length) {
    legacyGate = evaluateQualityGate(project);
    if (legacyGate.status === 'not-evaluated') qualityBlockers.push('无测试运行，不能质量放行');
    else if (legacyGate.status === 'blocked') qualityBlockers.push(...legacyGate.blockers);
  }

  const allowed = mode === 'archive' ? true : qualityBlockers.length === 0;
  return {
    policyVersion: POLICY_VERSION,
    mode,
    outcome: mode === 'archive' ? 'archive-unverified' : allowed ? 'release-verified' : 'release-blocked',
    status: mode === 'archive' ? 'archived' : allowed ? 'released' : 'blocked',
    allowed,
    verified: mode === 'release' && allowed,
    blockers: mode === 'archive' ? [] : qualityBlockers,
    qualityBlockers,
    warnings: [...new Set(warnings)],
    taskResults,
    legacyGate,
    qualityTaskIds: scope.qualityTaskIds,
    scope,
    rulesetVersion: rules.version,
    noRunPolicy: mode === 'archive' ? 'archive-allowed-unverified' : 'release-requires-controlled-run',
    evaluatedAt: new Date().toISOString(),
  };
}

export function projectClosureSummary(project) {
  if (project?.status !== 'closed') return null;
  if (!project.closure) return { mode: null, outcome: 'legacy-unverified', verified: false };
  return {
    mode: project.closure.mode || 'archive',
    outcome: project.closure.outcome || (project.closure.verified ? 'release-verified' : 'archive-unverified'),
    verified: project.closure.verified === true,
  };
}
