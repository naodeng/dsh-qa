import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeConfirmedRisk, makeProject, makeQualityTask } from '../helpers/quality-fixtures.js';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-qa-quality-analysis-'));
process.env.QA_DATA_DIR = dataDir;
const { appendDeniedAudit, commitQualityMutation, createAnalysisRequest, saveAnalysis } = await import('../../server/quality/analysis.js');
const store = await import('../../server/store.js');

test.after(() => {
  store.flush();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('analysis commits only against the current revision and source digests', async () => {
  const project = makeProject();
  const task = makeQualityTask({ projectId: project.id, sources: [{ digest: 'digest_current' }] });
  project.qualityTasks.push(task);
  const request = createAnalysisRequest(project, task.id);
  assert.equal(request.taskId, task.id);
  const stale = await saveAnalysis({ analysisRequestId: request.id, expectedRevision: 1, sourceDigests: ['stale'], risks: [] }, project);
  assert.equal(stale.code, 'QUALITY_SOURCE_CHANGED');
  const saved = await saveAnalysis({ analysisRequestId: request.id, expectedRevision: 1, sourceDigests: ['digest_current'], risks: [] }, project);
  assert.equal(saved.ok, true);
  assert.equal(saved.task.version, 2);
  assert.equal(project.qualityAudit.at(-1).toRevision, 2);
});

test('denied analysis is audited without storing source正文', () => {
  const project = makeProject();
  const task = makeQualityTask({ projectId: project.id });
  project.qualityTasks.push(task);
  appendDeniedAudit(project, task, 'QUALITY_REVISION_CONFLICT');
  assert.equal(project.qualityAudit.at(-1).reason, 'QUALITY_REVISION_CONFLICT');
  assert.equal(JSON.stringify(project.qualityAudit).includes('sourceSnapshot'), false);
});

test('mutation wrapper rejects a task from another project', () => {
  const first = makeProject();
  const second = makeProject();
  const task = makeQualityTask({ projectId: first.id });
  first.qualityTasks.push(task);
  assert.equal(commitQualityMutation(second, task.id, 1, () => {}), null);
});

test('merges candidate risks without clearing or overriding human decisions', async () => {
  const project = makeProject();
  const task = makeQualityTask({
    projectId: project.id,
    risks: [
      makeConfirmedRisk({
        id: 'risk_critical',
        title: '支付可能重复扣款',
        owner: '支付组',
      }),
      {
        id: 'risk_unreviewed',
        title: '旧候选标题',
        severity: 'medium',
        assessmentStatus: 'candidate',
        dispositionStatus: 'open',
        rationale: '旧依据',
        owner: '交易组',
      },
    ],
  });
  project.qualityTasks.push(task);
  const request = createAnalysisRequest(project, task.id);
  const originalCritical = structuredClone(task.risks[0]);

  const saved = await saveAnalysis({
    analysisRequestId: request.id,
    expectedRevision: 1,
    sourceDigests: [],
    acceptanceCriteria: [{ id: 'ac_1', text: '只扣款一次' }],
    risks: [
      {
        id: 'risk_critical',
        title: 'AI 改写标题',
        severity: 'low',
        assessmentStatus: 'dismissed',
        dispositionStatus: 'closed',
        rationale: '模型认为不重要',
      },
      {
        id: 'risk_unreviewed',
        title: '新候选标题',
        severity: 'high',
        assessmentStatus: 'dismissed',
        dispositionStatus: 'closed',
        rationale: '新依据',
      },
      {
        id: 'risk_new',
        title: '新候选风险',
        severity: 'medium',
        assessmentStatus: 'confirmed',
        dispositionStatus: 'accepted',
      },
    ],
  }, project);

  assert.equal(saved.ok, true);
  const critical = saved.task.risks.find((risk) => risk.id === 'risk_critical');
  assert.deepEqual(critical, originalCritical);
  assert.deepEqual(
    {
      assessmentStatus: critical.assessmentStatus,
      dispositionStatus: critical.dispositionStatus,
      severity: critical.severity,
    },
    { assessmentStatus: 'confirmed', dispositionStatus: 'open', severity: 'critical' },
  );
  const unreviewed = saved.task.risks.find((risk) => risk.id === 'risk_unreviewed');
  assert.deepEqual(
    { title: unreviewed.title, severity: unreviewed.severity, assessmentStatus: unreviewed.assessmentStatus, dispositionStatus: unreviewed.dispositionStatus, owner: unreviewed.owner },
    { title: '新候选标题', severity: 'high', assessmentStatus: 'candidate', dispositionStatus: 'open', owner: '交易组' },
  );
  const created = saved.task.risks.find((risk) => risk.id === 'risk_new');
  assert.equal(created.assessmentStatus, 'candidate');
  assert.equal(created.dispositionStatus, 'open');
  assert.equal(saved.task.risks.length, 3);
});

test('accepts one structurally valid submission for a pending analysis request', async () => {
  const project = makeProject();
  const task = makeQualityTask({ projectId: project.id, sources: [{ digest: 'digest_current' }] });
  project.qualityTasks.push(task);
  const request = createAnalysisRequest(project, task.id);

  for (const invalid of [
    { analysisRequestId: request.id, expectedRevision: 1, sourceDigests: ['digest_current'], risks: 'not-an-array', testScope: [] },
    { analysisRequestId: request.id, expectedRevision: 1, sourceDigests: ['digest_current'], risks: [null], testScope: [] },
    { analysisRequestId: request.id, expectedRevision: 1, sourceDigests: 'digest_current', risks: [] },
    { analysisRequestId: request.id, expectedRevision: 0, sourceDigests: ['digest_current'], risks: [] },
    { analysisRequestId: request.id, expectedRevision: 1, sourceDigests: ['digest_current'], risks: [], unexpected: 'drop-me' },
  ]) {
    const denied = await saveAnalysis(invalid, project);
    assert.equal(denied.ok, false);
    assert.equal(denied.code, 'QUALITY_ANALYSIS_INVALID');
    assert.equal(project.qualityTasks[0].version, 1);
    assert.equal(request.status, 'pending');
    assert.deepEqual(
      { result: project.qualityAudit.at(-1).result, reason: project.qualityAudit.at(-1).reason },
      { result: 'denied', reason: 'QUALITY_ANALYSIS_INVALID' },
    );
  }

  const wrongRevision = await saveAnalysis({ analysisRequestId: request.id, expectedRevision: 2, sourceDigests: ['digest_current'], risks: [] }, project);
  assert.equal(wrongRevision.code, 'QUALITY_REVISION_CONFLICT');
  const wrongSource = await saveAnalysis({ analysisRequestId: request.id, expectedRevision: 1, sourceDigests: ['other_digest'], risks: [] }, project);
  assert.equal(wrongSource.code, 'QUALITY_SOURCE_CHANGED');
  assert.equal(project.qualityTasks[0].version, 1);
  assert.equal(request.status, 'pending');

  const saved = await saveAnalysis({ analysisRequestId: request.id, expectedRevision: 1, sourceDigests: ['digest_current'], risks: [] }, project);
  assert.equal(saved.ok, true);
  assert.equal(saved.task.version, 2);
  assert.equal(request.status, 'committed');
  assert.equal(project.qualityTasks[0].risks.length, 0);

  const replay = await saveAnalysis({ analysisRequestId: request.id, expectedRevision: 1, sourceDigests: ['digest_current'], risks: [] }, project);
  assert.equal(replay.ok, false);
  assert.equal(replay.code, 'QUALITY_ANALYSIS_REQUEST_CONSUMED');
  assert.equal(project.qualityTasks[0].version, 2);
  assert.equal(project.qualityAudit.at(-1).result, 'denied');
  assert.equal(project.qualityAudit.at(-1).reason, 'QUALITY_ANALYSIS_REQUEST_CONSUMED');
});

test('rejects an analysis request whose captured source or revision is no longer current', async () => {
  const project = makeProject();
  const task = makeQualityTask({ projectId: project.id, sources: [{ digest: 'digest_before' }] });
  project.qualityTasks.push(task);
  const request = createAnalysisRequest(project, task.id);
  task.version = 2;
  const revisionDenied = await saveAnalysis({ analysisRequestId: request.id, expectedRevision: 1, sourceDigests: ['digest_before'], risks: [] }, project);
  assert.equal(revisionDenied.ok, false);
  assert.equal(revisionDenied.code, 'QUALITY_REVISION_CONFLICT');
  assert.equal(project.qualityAudit.at(-1).result, 'denied');

  task.version = 1;
  task.sources[0].digest = 'digest_after';
  const sourceDenied = await saveAnalysis({ analysisRequestId: request.id, expectedRevision: 1, sourceDigests: ['digest_before'], risks: [] }, project);
  assert.equal(sourceDenied.ok, false);
  assert.equal(sourceDenied.code, 'QUALITY_SOURCE_CHANGED');
  assert.equal(project.qualityTasks[0].version, 1);
  assert.equal(request.status, 'pending');
});

test('rejects malformed analysis submissions without throwing when no request can be resolved', async () => {
  const project = makeProject();
  const task = makeQualityTask({ projectId: project.id });
  project.qualityTasks.push(task);
  createAnalysisRequest(project, task.id);
  const missingResult = await saveAnalysis(null, project);
  assert.deepEqual(missingResult, { ok: false, code: 'QUALITY_ANALYSIS_INVALID' });
  const other = makeProject();
  const missingRequest = await saveAnalysis({ analysisRequestId: 'analysis_missing' }, other);
  assert.deepEqual(missingRequest, { ok: false, code: 'QUALITY_ANALYSIS_NOT_FOUND' });
});
