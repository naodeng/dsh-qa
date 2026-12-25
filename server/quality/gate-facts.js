import { currentWorkspaceCommit } from './workspace.js';
import { normalizeProvenance } from './provenance.js';
import { getCurrentTestPlan } from './test-plan.js';
import { testcaseDefinitionDigest } from './testcase.js';
import { currentRegressionSet, regressionExecutionScope } from './regression.js';

export function runQualityTaskId(project, run) {
  const explicit = run?.provenance?.qualityTaskId ?? run?.qualityTaskId;
  if (typeof explicit === 'string' && explicit) return explicit;
  const planId = run?.provenance?.planId;
  const plan = planId ? (project.testPlans || []).find((item) => item.id === planId) : null;
  return typeof plan?.qualityTaskId === 'string' && plan.qualityTaskId ? plan.qualityTaskId : null;
}

export function runsForQualityTask(project, qualityTaskId) {
  return (project.testruns || []).filter((run) => runQualityTaskId(project, run) === qualityTaskId);
}

function regressionReferences(regressionSet) {
  const requirementRefs = new Set(regressionSet?.references?.requirementIds || []);
  const defectRefs = new Set(regressionSet?.references?.defectIds || []);
  for (const reasonRef of regressionSet?.reasonRefs || []) {
    if (typeof reasonRef !== 'string') continue;
    if (reasonRef.startsWith('requirement:')) requirementRefs.add(reasonRef.slice('requirement:'.length));
    if (reasonRef.startsWith('defect:')) defectRefs.add(reasonRef.slice('defect:'.length));
  }
  return {
    requirementRefs: [...requirementRefs].filter(Boolean).sort(),
    defectRefs: [...defectRefs].filter(Boolean).sort(),
  };
}

export function buildGateFacts(project, task, options = {}) {
  const latestRun = runsForQualityTask(project, task.id).at(-1) || null;
  const evidence = latestRun
    ? (project.evidenceBundles || []).filter((bundle) => bundle.testRunId === latestRun.id)
    : [];
  const plan = getCurrentTestPlan(project, task.id);
  const profileId = latestRun?.provenance?.profileId ?? null;
  const profile = profileId ? (project.executionProfiles || []).find((item) => item.id === profileId) : null;
  const regressionSet = currentRegressionSet(project, task.id);
  const hostExecutionId = latestRun?.provenance?.hostExecutionId ?? null;
  const hostExecution = hostExecutionId ? (project.hostExecutions || []).find((item) => item.id === hostExecutionId) : null;
  const commit = task.commit ?? options.commit ?? currentWorkspaceCommit(project);
  const currentScope = plan ? regressionExecutionScope(project, plan) : { testcaseIds: [], regressionSet: null };
  const currentTestcases = currentScope.testcaseIds
    .map((id) => (project.testcases || []).find((testcase) => testcase.id === id))
    .filter(Boolean);
  const currentDefinitionDigest = testcaseDefinitionDigest(currentTestcases);
  const runPlan = latestRun?.provenance?.planId
    ? (project.testPlans || []).find((item) => item.id === latestRun.provenance.planId)
    : null;
  const runTestcaseIds = runPlan?.testcaseIds || plan?.testcaseIds || [];
  const runTime = Date.parse(latestRun?.createdAt || latestRun?.updatedAt || '') || 0;
  const definitionChangedAfterRun = (runTestcaseIds || []).some((id) => {
    const testcase = (project.testcases || []).find((item) => item.id === id);
    return (testcase?.definitionHistory || []).some((entry) => {
      const changedAt = Date.parse(entry?.at || '');
      return Number.isNaN(changedAt) || changedAt >= runTime;
    });
  });
  const definitionDigest = latestRun?.provenance?.definitionDigest
    ? currentDefinitionDigest
    : latestRun && definitionChangedAfterRun ? currentDefinitionDigest : null;
  const provenance = normalizeProvenance({
    projectId: project.id,
    qualityTaskId: task.id,
    planId: plan?.id ?? null,
    testPlanVersion: plan?.version ?? null,
    profileId,
    profileVersion: profile ? (profile.currentVersion || profile.version || null) : null,
    provider: latestRun?.provenance?.provider ?? hostExecution?.provider ?? null,
    capability: latestRun?.provenance?.capability ?? hostExecution?.capability ?? null,
    sourceDigests: (task.sources || []).map((source) => source.digest).sort(),
    commit: commit ?? null,
    definitionDigest,
    ...(regressionSet ? { regressionSetId: regressionSet.id } : {}),
    regressionSetVersion: regressionSet?.version ?? null,
    hostExecutionId,
    hostResultDigest: latestRun?.provenance?.hostResultDigest ?? null,
  });
  const references = regressionReferences(regressionSet);
  const requirementIds = (project.requirements || []).map((item) => item.id).sort();
  // Coverage follows the reviewed plan, not the regression-run subset: exclusions narrow execution, not the plan's coverage intent.
  const selectedForCoverage = new Set(plan?.testcaseIds || []);
  const coveredRequirementRefs = (project.requirements || [])
    .filter((requirement) => (requirement.links || []).some((link) => selectedForCoverage.has(link.testcaseId)))
    .map((requirement) => requirement.id)
    .sort();
  const covered = new Set(coveredRequirementRefs);
  return {
    latestRun,
    evidence,
    risks: task.risks || [],
    defects: project.defects || [],
    coverage: {
      requirementIds,
      coveredRequirementRefs,
      uncoveredRequirementRefs: requirementIds.filter((id) => !covered.has(id)),
    },
    provenance,
    ...references,
  };
}
