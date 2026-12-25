import { presentGate } from './gate.js';

const REF_FIELDS = [
  ['runRefs', 'runs'],
  ['evidenceRefs', 'evidence'],
  ['riskRefs', 'risks'],
  ['requirementRefs', 'requirements'],
  ['defectRefs', 'defects'],
];
const TYPES = ['evidence', 'runs', 'risks', 'requirements', 'defects'];

function addRefs(target, type, values = []) {
  for (const value of values || []) if (value !== undefined && value !== null && value !== '') target[type].add(String(value));
}

function fallbackType(checkKey = '') {
  if (checkKey === 'critical-test-result') return 'runs';
  if (checkKey === 'critical-risk' || checkKey === 'medium-coverage') return 'risks';
  if (checkKey.includes('requirement')) return 'requirements';
  if (checkKey.includes('defect')) return 'defects';
  return 'evidence';
}

function collectReferences(project, gate) {
  const refs = Object.fromEntries(TYPES.map((type) => [type, new Set()]));
  const projectSets = {
    runs: new Set((project.testruns || []).map((run) => run.id)),
    evidence: new Set((project.evidenceBundles || []).map((bundle) => bundle.id)),
    risks: new Set([
      ...(project.risks || []),
      ...(project.qualityTasks || []).flatMap((task) => task.risks || []),
    ].map((risk) => risk?.id).filter(Boolean)),
    requirements: new Set((project.requirements || []).map((requirement) => requirement?.id).filter(Boolean)),
    defects: new Set((project.defects || []).map((defect) => defect?.id).filter(Boolean)),
  };

  for (const [field, type] of REF_FIELDS) addRefs(refs, type, gate.references?.[type] || (Array.isArray(gate.references?.[field]) ? gate.references[field] : []));

  for (const check of gate.checks || []) {
    for (const [field, type] of REF_FIELDS.filter(([field]) => field !== 'evidenceRefs')) addRefs(refs, type, check[field]);
    for (const id of check.evidenceRefs || []) {
      const existingType = TYPES.find((type) => projectSets[type].has(id));
      addRefs(refs, existingType || fallbackType(check.key), [id]);
    }
  }

  return {
    projectSets,
    references: Object.fromEntries(TYPES.map((type) => [type, [...refs[type]].sort()])),
  };
}

function buildWarnings(project, references, projectSets) {
  const warnings = [];
  const bundles = new Map((project.evidenceBundles || []).map((bundle) => [bundle.id, bundle]));
  for (const id of references.evidence) {
    const bundle = bundles.get(id);
    if (!bundle) warnings.push(`证据引用不存在：${id}`);
    else if (bundle.state !== 'ready' || bundle.integrity !== 'verified') warnings.push(`证据完整性未验证：${id}`);
  }
  for (const id of references.runs) if (!projectSets.runs.has(id)) warnings.push(`测试运行引用不存在：${id}`);
  for (const id of references.risks) if (!projectSets.risks.has(id)) warnings.push(`风险引用不存在：${id}`);
  for (const id of references.requirements) if (!projectSets.requirements.has(id)) warnings.push(`需求引用不存在：${id}`);
  for (const id of references.defects) if (!projectSets.defects.has(id)) warnings.push(`缺陷引用不存在：${id}`);
  return warnings;
}

function manualExecutionsForTask(project, qualityTaskId) {
  const plans = (project.testPlans || []).filter((plan) => plan.qualityTaskId === qualityTaskId);
  const planIds = new Set(plans.map((plan) => plan.id));
  const planTestcaseIds = new Set(plans.flatMap((plan) => plan.testcaseIds || []));
  return (project.manualExecutions || [])
    .filter((record) => record.qualityTaskId === qualityTaskId
      || (record.planId && planIds.has(record.planId))
      || (!record.qualityTaskId && !record.planId && planTestcaseIds.has(record.testcaseId)))
    .map((record) => {
      const testcase = (project.testcases || []).find((item) => item.id === record.testcaseId);
      const currentDefinitionRevision = testcase?.definitionRevision ?? null;
      return {
        ...structuredClone(record),
        stale: !testcase || record.definitionRevision !== currentDefinitionRevision,
        currentDefinitionRevision,
      };
    })
    .sort((left, right) => String(right.executedAt || '').localeCompare(String(left.executedAt || ''))
      || String(left.id).localeCompare(String(right.id)));
}

function summarizeManualExecutions(records) {
  const summary = { total: records.length, current: 0, stale: 0, passed: 0, failed: 0, blocked: 0, skipped: 0 };
  for (const record of records) {
    if (record.stale) summary.stale += 1;
    else summary.current += 1;
    if (record.result in summary) summary[record.result] += 1;
  }
  return summary;
}

export function buildDeliveryReport(project, gateId) {
  const rawGate = (project.gates || []).find((item) => item.id === gateId && item.kind === 'computed');
  if (!rawGate) throw new Error('计算门禁不存在');
  const gate = presentGate(rawGate);
  const { references, projectSets } = collectReferences(project, gate);
  const warnings = buildWarnings(project, references, projectSets);
  const manualExecutions = manualExecutionsForTask(project, gate.qualityTaskId);
  return {
    gateId: gate.id,
    qualityTaskId: gate.qualityTaskId,
    verdict: gate.verdict,
    originalVerdict: gate.originalVerdict || gate.verdict,
    rulesetVersion: gate.rulesetVersion,
    calculatedAt: gate.calculatedAt,
    checks: structuredClone(gate.checks || []),
    originalChecks: structuredClone(gate.originalChecks || gate.checks || []),
    exceptions: structuredClone(gate.exceptions || []),
    ...(gate.effectiveAt ? { effectiveAt: gate.effectiveAt } : {}),
    evidenceRefs: references.evidence,
    references,
    manualExecutions,
    manualExecutionSummary: summarizeManualExecutions(manualExecutions),
    warnings,
  };
}
