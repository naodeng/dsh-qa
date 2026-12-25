import crypto from 'node:crypto';
import { provenanceDifferences } from './provenance.js';

const TERMINAL = new Set(['passed', 'failed', 'cancelled', 'timed-out', 'environment-error']);

export const GATE_RULESETS = Object.freeze({
  'gate-rules-v1': Object.freeze({ version: 'gate-rules-v1', requireVerifiedEvidence: true, blockCriticalOpenRisk: true }),
  'gate-rules-v2': Object.freeze({
    version: 'gate-rules-v2',
    requireVerifiedEvidence: true,
    blockCriticalOpenRisk: true,
    checkOpenDefects: true,
    checkRequirementCoverage: true,
  }),
});
export const CURRENT_GATE_RULESET = 'gate-rules-v2';

export function getGateRules(version = CURRENT_GATE_RULESET) {
  const rules = GATE_RULESETS[version];
  if (!rules) {
    const error = new Error(`未知门禁规则版本：${version}`);
    error.code = 'QUALITY_GATE_RULE_UNKNOWN';
    throw error;
  }
  return { ...rules };
}

function digest(value) {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function sortedRefs(values = []) {
  return [...new Set(values.filter((value) => value !== undefined && value !== null && value !== '').map(String))].sort();
}

function activeRisk(risk) {
  return risk?.severity && risk.assessmentStatus !== 'dismissed'
    && !['mitigated', 'accepted', 'closed'].includes(risk.dispositionStatus || risk.status);
}

function check(key, status, severity, explanation, options = {}) {
  const result = { key, status, severity, explanation, waivable: Boolean(options.waivable), evidenceRefs: options.evidenceRefs || [] };
  for (const field of ['runRefs', 'riskRefs', 'requirementRefs', 'defectRefs']) {
    if (Array.isArray(options[field])) result[field] = sortedRefs(options[field]);
  }
  return result;
}

export function normalizeGate(gate = {}) {
  if (gate.kind === 'computed') return gate;
  return { ...gate, kind: 'approval' };
}

export function evaluateGate(facts = {}, rules = {}) {
  const provenance = facts.provenance || {};
  const rulesetVersion = rules.version || 'gate-rules-v1';
  const checkOpenDefects = rules.checkOpenDefects === true || rulesetVersion === 'gate-rules-v2';
  const checkRequirementCoverage = rules.checkRequirementCoverage === true || rulesetVersion === 'gate-rules-v2';
  const run = facts.latestRun;
  const evidence = facts.evidence || [];
  const risks = facts.risks || [];
  const defects = facts.defects || [];
  const coverage = facts.coverage || { requirementIds: [], coveredRequirementRefs: [], uncoveredRequirementRefs: [] };
  const readyEvidence = evidence.filter((bundle) => bundle.state === 'ready');
  const checks = [];
  const legacyIdentity = ['projectId', 'qualityTaskId'];
  const staleFields = [...new Set([
    ...(run ? provenanceDifferences(run.provenance, provenance, { ignoreMissing: legacyIdentity }) : []),
    ...readyEvidence.flatMap((bundle) => provenanceDifferences(bundle.provenance, provenance, { ignoreMissing: legacyIdentity })),
  ])];
  const stale = !run || staleFields.length > 0;
  const staleCheck = check('stale-evidence', stale ? 'failed' : 'passed', 'block', stale ? (staleFields.length ? `测试运行或证据与当前输入不一致：${staleFields.join('、')}` : '测试运行或证据与当前输入不一致') : '执行来源与当前输入一致');
  if (staleFields.length) staleCheck.staleFields = staleFields;
  checks.push(staleCheck);
  const verified = readyEvidence.filter((bundle) => bundle.integrity === 'verified' && (!run || bundle.testRunId === run.id));
  const verifiedHostEvidence = run?.resultTrust === 'controlled-host'
    ? verified.filter((bundle) => bundle.provenance?.hostExecutionId === run.provenance?.hostExecutionId && bundle.provenance?.hostResultDigest === run.provenance?.hostResultDigest)
    : verified;
  const invalidEvidence = readyEvidence.some((bundle) => bundle.integrity !== 'verified') || evidence.some((bundle) => bundle.state !== 'ready');
  const missingEvidence = invalidEvidence || (Boolean(rules.requireVerifiedEvidence) && !(run?.resultTrust === 'controlled-host' ? verifiedHostEvidence.length : verified.length));
  const evidenceRefs = run?.resultTrust === 'controlled-host' ? verifiedHostEvidence.map((bundle) => bundle.id) : verified.map((bundle) => bundle.id);
  checks.push(check('verified-evidence', missingEvidence ? 'failed' : 'passed', 'block', missingEvidence ? (invalidEvidence ? '存在未验证或完整性失败的证据' : '缺少已验证的必需证据') : '必需证据已验证', { evidenceRefs }));
  const incompleteHostRun = run?.resultTrust === 'controlled-host' && (typeof run.provenance?.hostExecutionId !== 'string' || !run.provenance.hostExecutionId || typeof run.provenance?.hostResultDigest !== 'string' || !run.provenance.hostResultDigest || !Array.isArray(run.artifacts) || run.artifacts.length === 0);
  const failedRun = !run || !['controlled-local', 'controlled-host'].includes(run.resultTrust) || run.status !== 'passed' || (run.resultTrust === 'controlled-host' && (incompleteHostRun || !verifiedHostEvidence.length));
  checks.push(check('critical-test-result', failedRun ? 'failed' : 'passed', 'block', failedRun ? '缺少受控且通过的关键测试运行' : '关键测试运行已通过', { runRefs: run ? [run.id] : [] }));
  const criticalRiskRefs = risks.filter((risk) => risk.severity === 'critical' && activeRisk(risk)).map((risk) => risk.id);
  const criticalRisk = criticalRiskRefs.length > 0;
  checks.push(check('critical-risk', Boolean(rules.blockCriticalOpenRisk) && criticalRisk ? 'failed' : 'passed', 'block', criticalRisk ? '存在未处置的严重风险' : '严重风险已处置', { riskRefs: criticalRiskRefs }));
  const mediumHighRiskRefs = risks.filter((risk) => ['medium', 'high'].includes(risk.severity) && activeRisk(risk)).map((risk) => risk.id);
  const mediumHigh = mediumHighRiskRefs.length > 0;
  checks.push(check('medium-coverage', mediumHigh ? 'failed' : 'passed', 'warn', mediumHigh ? '存在未完全覆盖的中高风险范围' : '中高风险范围已覆盖', { waivable: true, riskRefs: mediumHighRiskRefs }));
  const openDefects = defects.filter((defect) => !['closed', 'verified'].includes(defect?.status));
  const severeDefects = openDefects.filter((defect) => ['critical', 'major', 'high'].includes(String(defect?.severity || '').toLowerCase()));
  const openDefectRefs = sortedRefs(openDefects.map((defect) => defect?.id));
  const severeDefectRefs = sortedRefs(severeDefects.map((defect) => defect?.id));
  const uncoveredRequirementRefs = sortedRefs(coverage.uncoveredRequirementRefs || []);
  const coverageRequirementRefs = sortedRefs(coverage.requirementIds || []);
  if (checkOpenDefects) {
    const failed = openDefects.length > 0;
    const blocking = severeDefects.length > 0;
    const explanation = blocking
      ? `存在 ${severeDefects.length} 个未关闭的严重缺陷`
      : failed ? `存在 ${openDefects.length} 个未关闭缺陷` : '没有未关闭缺陷';
    checks.push(check('open-defects', failed ? 'failed' : 'passed', blocking ? 'block' : 'warn', explanation, {
      waivable: failed && !blocking,
      defectRefs: openDefectRefs,
    }));
  }
  if (checkRequirementCoverage) {
    const failed = uncoveredRequirementRefs.length > 0;
    checks.push(check('requirement-coverage', failed ? 'failed' : 'passed', 'warn', failed
      ? `存在 ${uncoveredRequirementRefs.length} 项需求未覆盖`
      : '需求均已覆盖', {
      waivable: true,
      requirementRefs: failed ? uncoveredRequirementRefs : coverageRequirementRefs,
    }));
  }
  const verdict = checks.some((item) => item.status === 'failed' && item.severity === 'block') ? 'BLOCK' : checks.some((item) => item.status === 'failed') ? 'WARN' : 'PASS';
  const inputDigest = digest({
    provenance,
    run: run?.id || '',
    evidence: evidence.map((item) => item.id).sort(),
    risks,
    ...(checkOpenDefects ? { openDefectRefs } : {}),
    ...(checkRequirementCoverage ? { coverageRequirementRefs, uncoveredRequirementRefs } : {}),
  });
  return {
    verdict,
    checks,
    rulesetVersion,
    inputDigest,
    inputProvenance: structuredClone(provenance),
    factBasis: {
      criticalTest: { runRefs: sortedRefs([run?.id]), status: run?.status || null, resultTrust: run?.resultTrust || null },
      coverage: {
        requirementRefs: coverageRequirementRefs,
        coveredRequirementRefs: sortedRefs(coverage.coveredRequirementRefs || []),
        uncoveredRequirementRefs,
      },
      risks: { criticalRefs: sortedRefs(criticalRiskRefs), mediumHighRefs: sortedRefs(mediumHighRiskRefs) },
      defects: { openRefs: openDefectRefs, severeRefs: severeDefectRefs },
    },
    references: {
      runs: sortedRefs([run?.id]),
      evidence: sortedRefs(evidence.map((item) => item.id)),
      risks: sortedRefs(risks.map((risk) => risk.id)),
      requirements: sortedRefs([...(facts.requirementRefs || []), ...(checkRequirementCoverage ? coverageRequirementRefs : [])]),
      defects: sortedRefs([...(facts.defectRefs || []), ...(checkOpenDefects ? openDefectRefs : [])]),
    },
  };
}

function exceptionStatus(exception, baseCheck, atMs) {
  const expiresAt = Date.parse(exception?.expiresAt);
  if (!Number.isFinite(expiresAt)) return 'invalid';
  if (expiresAt <= atMs) return 'expired';
  if (!baseCheck || baseCheck.status !== 'failed' || !baseCheck.waivable) return 'invalid';
  if (!String(exception.actorLabel || '').trim() || !String(exception.reason || '').trim()) return 'invalid';
  return 'active';
}

function baseChecksForGate(gate) {
  if (Array.isArray(gate.originalChecks)) return structuredClone(gate.originalChecks);
  const exceptionKeys = new Set((gate.exceptions || []).map((exception) => exception.checkKey));
  return (gate.checks || []).map((item) => {
    if (!exceptionKeys.has(item.key) || (!Object.hasOwn(item, 'waived') && !Object.hasOwn(item, 'exception'))) return structuredClone(item);
    const { waived, exception, ...raw } = item;
    void waived;
    void exception;
    return structuredClone(raw);
  });
}

function baseVerdictForGate(gate, baseChecks) {
  if (typeof gate.originalVerdict === 'string') return gate.originalVerdict;
  if (baseChecks.some((item) => item.status === 'failed' && (item.severity === 'block' || !item.waivable))) return 'BLOCK';
  if (baseChecks.some((item) => item.status === 'failed')) return 'WARN';
  return gate.verdict || 'PASS';
}

export function applyGateExceptions(result, exceptions = [], at = new Date()) {
  const checks = (result.checks || []).map((item) => {
    const copy = { ...item, waived: false };
    delete copy.exception;
    return copy;
  });
  const now = new Date(at).getTime();
  for (const exception of exceptions) {
    const target = checks.find((item) => item.key === exception.checkKey && item.status === 'failed');
    if (!target || exceptionStatus(exception, target, now) !== 'active') continue;
    target.waived = true;
    target.exception = { checkKey: exception.checkKey, actorLabel: exception.actorLabel, reason: exception.reason, expiresAt: exception.expiresAt };
  }
  const hasBlock = checks.some((item) => item.status === 'failed' && !item.waived && (item.severity === 'block' || !item.waivable));
  const hasWarn = checks.some((item) => item.status === 'failed');
  const verdict = hasBlock ? 'BLOCK' : hasWarn ? 'WARN' : ['PASS', 'WARN', 'BLOCK'].includes(result.verdict) ? result.verdict : 'WARN';
  return { ...result, checks, verdict };
}

/**
 * Project a saved computed gate at read time. Exception validity is evaluated
 * against the caller's clock; the stored checks and verdict are never mutated.
 */
export function presentGate(gate, at = new Date()) {
  if (!gate || typeof gate !== 'object') return gate;
  const atDate = at instanceof Date ? at : new Date(at);
  const atMs = Number.isFinite(atDate.getTime()) ? atDate.getTime() : Date.now();
  const baseChecks = baseChecksForGate(gate);
  const baseVerdict = baseVerdictForGate(gate, baseChecks);
  const exceptions = (gate.exceptions || []).map((exception) => {
    const target = baseChecks.find((item) => item.key === exception.checkKey);
    return { ...structuredClone(exception), effectiveStatus: exceptionStatus(exception, target, atMs) };
  });
  const effective = exceptions.length
    ? applyGateExceptions({ ...gate, checks: baseChecks, verdict: baseVerdict }, gate.exceptions || [], atDate)
    : { ...gate, checks: structuredClone(baseChecks), verdict: baseVerdict };
  const view = {
    ...effective,
    exceptions,
    ...(exceptions.length ? {
      originalChecks: structuredClone(baseChecks),
      originalVerdict: baseVerdict,
      effectiveAt: new Date(atMs).toISOString(),
    } : {}),
  };
  return view;
}

export function evaluateQualityGate(project) {
  const blockers = [];
  const runs = project.testruns || [];
  const evidence = project.evidenceBundles || [];
  if (runs.some((run) => run.status === 'failed')) blockers.push('存在失败测试运行');
  if (runs.some((run) => TERMINAL.has(run.status) && !['passed', 'failed'].includes(run.status))) blockers.push('存在非通过测试运行');
  if (runs.some((run) => !TERMINAL.has(run.status))) blockers.push('存在未完成测试运行');
  if (runs.some((run) => !['controlled-local', 'controlled-host'].includes(run.resultTrust))) blockers.push('存在来源未受控的测试运行');
  for (const run of runs.filter((item) => item.resultTrust === 'controlled-host')) {
    const completeHostRun = run.status === 'passed' && typeof run.provenance?.hostExecutionId === 'string' && typeof run.provenance?.hostResultDigest === 'string' && Array.isArray(run.artifacts) && run.artifacts.length > 0;
    const matchingEvidence = (project.evidenceBundles || []).some((bundle) => bundle.testRunId === run.id && bundle.state === 'ready' && bundle.integrity === 'verified' && bundle.provenance?.hostExecutionId === run.provenance?.hostExecutionId && bundle.provenance?.hostResultDigest === run.provenance?.hostResultDigest);
    if (!completeHostRun || !matchingEvidence) blockers.push('Host 测试运行缺少已验证证据或未通过');
  }
  if (evidence.some((bundle) => bundle.state !== 'ready' || bundle.integrity !== 'verified')) blockers.push('存在未就绪证据包');
  const risks = [...(project.risks || []), ...(project.qualityTasks || []).flatMap((task) => task.risks || [])];
  if (risks.some((risk) => ['high', 'critical'].includes(risk.severity)
    && risk.assessmentStatus !== 'dismissed'
    && !['mitigated', 'accepted', 'closed'].includes(risk.dispositionStatus || risk.status))) blockers.push('存在未关闭高风险');
  const status = blockers.length ? 'blocked' : runs.length ? 'passed' : 'not-evaluated';
  return { status, blockers, evaluatedAt: new Date().toISOString() };
}
