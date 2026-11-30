import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-qa-gate-decision-'));
process.env.QA_DATA_DIR = dataDir;

const store = await import('../../server/store.js');
const { startQaBench, closeQaBench } = await import('../../server/index.js');

const started = await startQaBench({ port: 0, openBrowser: false, log: () => {} });
const base = `http://127.0.0.1:${started.server.address().port}`;

test.after(async () => {
  await closeQaBench(started.server);
  fs.rmSync(dataDir, { recursive: true, force: true });
});

function pendingProject() {
  const project = store.createProject({ title: `门禁审批-${Date.now()}-${Math.random()}`, owner: '张测试' });
  project.gates.push({
    id: 'gate_pending',
    kind: 'approval',
    type: 'case_review',
    status: 'pending',
    title: '用例评审',
    summary: '4 条 P0/P1 用例待评审',
    checks: [],
  });
  project.gates.push({
    id: 'gate_reject',
    kind: 'approval',
    type: 'release',
    status: 'pending',
    title: '发布前检查',
    summary: '1 项证据待确认',
    checks: [],
  });
  store.touch(project);
  store.persist();
  return project;
}

async function decide(projectId, gateId, body) {
  const response = await fetch(`${base}/api/projects/${projectId}/gates/${gateId}/decide`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, payload: await response.json() };
}

test('approving a gate records the owner note, author, and timestamp', async () => {
  const project = pendingProject();
  const { status, payload } = await decide(project.id, 'gate_pending', {
    decision: 'approve',
    note: 'P0 用例已覆盖幂等与并发，同意进入执行。',
    decidedBy: '冒充审批人',
  });
  assert.equal(status, 200);
  assert.equal(payload.gate.status, 'approved');
  assert.equal(payload.gate.decisionNote, 'P0 用例已覆盖幂等与并发，同意进入执行。');
  assert.equal(payload.gate.decidedBy, '张测试', 'server must use the project owner, not the request body');
  assert.ok(payload.gate.decidedAt);

  const stored = store.getProject(project.id).gates.find((gate) => gate.id === 'gate_pending');
  assert.equal(stored.decisionNote, 'P0 用例已覆盖幂等与并发，同意进入执行。');
  assert.equal(stored.decidedBy, '张测试');
});

test('rejecting a gate requires a note and keeps the workflow at the current stage', async () => {
  const project = pendingProject();
  const withoutNote = await decide(project.id, 'gate_reject', { decision: 'reject', decidedBy: '张测试' });
  assert.equal(withoutNote.status, 400);
  assert.match(withoutNote.payload.error, /审批意见/);

  const withNote = await decide(project.id, 'gate_reject', {
    decision: 'reject',
    note: '缺少退款并发压测证据。',
    decidedBy: '张测试',
  });
  assert.equal(withNote.status, 200);
  assert.equal(withNote.payload.gate.status, 'rejected');
  assert.equal(withNote.payload.gate.decisionNote, '缺少退款并发压测证据。');
});

test('a decided gate cannot be decided twice', async () => {
  const project = pendingProject();
  await decide(project.id, 'gate_pending', { decision: 'approve', note: '', decidedBy: '张测试' });
  const second = await decide(project.id, 'gate_pending', { decision: 'reject', note: '改主意了' });
  assert.equal(second.status, 400);
  assert.match(second.payload.error, /已处理/);
});
