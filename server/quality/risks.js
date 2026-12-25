import { commitQualityMutation } from './analysis.js';

const RISK_ACTIONS = new Set(['confirm', 'dismiss', 'mitigate', 'accept', 'close']);

function riskError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export function decideQualityRisk(project, taskId, input = {}, metadata = {}) {
  const task = project?.qualityTasks?.find((item) => item.id === taskId && item.projectId === project.id);
  if (!task) throw riskError('QUALITY_TASK_NOT_FOUND', '质量任务不存在');
  if (input.expectedRevision !== task.version) {
    throw riskError('QUALITY_REVISION_CONFLICT', '质量任务版本已变化，请重新加载');
  }
  const actorLabel = String(input.actorLabel || '').trim();
  if (!actorLabel || !RISK_ACTIONS.has(input.action)) {
    throw riskError('QUALITY_RISK_DECISION_INVALID', '风险决定参数无效');
  }
  const risk = (task.risks || []).find((item) => item.id === input.riskId);
  if (!risk) throw riskError('QUALITY_RISK_NOT_FOUND', '风险不存在');

  const updated = commitQualityMutation(project, task.id, input.expectedRevision, (target) => {
    const targetRisk = (target.risks || []).find((item) => item.id === input.riskId);
    if (input.action === 'confirm') targetRisk.assessmentStatus = 'confirmed';
    if (input.action === 'dismiss') targetRisk.assessmentStatus = 'dismissed';
    if (input.action === 'mitigate') targetRisk.dispositionStatus = 'mitigated';
    if (input.action === 'accept') targetRisk.dispositionStatus = 'accepted';
    if (input.action === 'close') targetRisk.dispositionStatus = 'closed';
    target.decisions ||= [];
    target.decisions.push({
      riskId: targetRisk.id,
      action: input.action,
      actorLabel,
      reason: String(input.reason || ''),
      createdAt: new Date().toISOString(),
    });
  }, { action: 'risk-decide', source: metadata.source || 'http', actorLabel });
  if (!updated) throw riskError('QUALITY_REVISION_CONFLICT', '质量任务版本已变化，请重新加载');
  return updated;
}
