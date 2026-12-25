import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-qa-api-'));
const skillsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-qa-skills-'));
process.env.QA_DATA_DIR = dataDir;
process.env.DSH_SKILLS_DIR = skillsDir;

const fixtureSkills = [
  ['type', 'requirements-analysis', '需求分析', '输入需求文档或用户故事，输出信息缺口、业务规则、风险和测试范围。', 'Requirements Analysis', 'Turn requirements into gaps, business rules, risks, and test scope.'],
  ['type', 'test-case-writing', '测试用例编写', '根据需求和风险生成结构清晰、可执行的测试用例。', 'Test Case Writing', 'Create clear, executable test cases from requirements and risks.'],
  ['type', 'api-test-bruno', 'Bruno API 测试', '用 Bruno 编写和维护可重复执行的 API 测试。', 'API Test Bruno', 'Write and maintain repeatable API tests with Bruno.'],
  ['workflow', 'daily-testing-workflow', '日常测试工作流程', '按一日 QA 节奏推进计划、执行、缺陷跟进和收口。', 'Daily Testing Workflow', 'Plan, execute, track defects, and wrap up a QA day.'],
  ['plus', 'skill-creator', '技能创建', '设计并构建符合仓库约定的 QA Skill。', 'Skill Creator', 'Design and build a QA Skill that follows repository conventions.'],
];
const skillCategories = [
  { id: 'type', zh: '测试类型', en: 'Testing types' },
  { id: 'workflow', zh: '工作流', en: 'Workflows' },
  { id: 'plus', zh: '加强版', en: 'Plus' },
];
const skillsService = {
  async list(lang) {
    const installed = fs.readdirSync(skillsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(skillsDir, entry.name, 'SKILL.md')))
      .map((entry) => entry.name);
    const skills = fixtureSkills.map(([categoryId, name, titleZh, descriptionZh, titleEn, descriptionEn]) => ({
      name,
      title: lang === 'zh' ? titleZh : titleEn,
      description: lang === 'zh' ? descriptionZh : descriptionEn,
      lang, categoryId,
      category: skillCategories.find((item) => item.id === categoryId)[lang],
      siteUrl: `https://inaodeng.com/${lang === 'zh' ? 'zh-cn' : 'en'}/qaskills/${name}/`,
      installed: installed.includes(name), installedOnly: false,
      availableInRepository: true,
    }));
    const localOnly = installed.filter((name) => !fixtureSkills.some(([, skillName]) => skillName === name));
    return {
      categories: localOnly.length ? [...skillCategories, { id: 'dsh-installed', zh: 'DSH 已安装', en: 'Installed in DSH' }] : skillCategories,
      skills: [...skills, ...localOnly.map((name) => ({ name, title: name, description: '', lang, categoryId: 'dsh-installed', category: lang === 'zh' ? 'DSH 已安装' : 'Installed in DSH', siteUrl: 'https://github.com/naodeng/awesome-qa-skills', installed: true, installedOnly: true }))],
      catalogUnavailable: false,
    };
  },
  async install(lang, name) {
    if (!fixtureSkills.some(([, skillName]) => skillName === name)) return null;
    const target = path.join(skillsDir, name, 'SKILL.md');
    if (fs.existsSync(target)) return { name, installed: true, alreadyInstalled: true };
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, `---\nname: ${name}\n---\n`);
    return { name, lang, installed: true, alreadyInstalled: false };
  },
  uninstall(name) {
    const target = path.join(skillsDir, name, 'SKILL.md');
    if (!fs.existsSync(target)) return false;
    fs.rmSync(path.dirname(target), { recursive: true, force: true });
    return true;
  },
};
const { startQaBench, closeQaBench } = await import('../../server/index.js');
const store = await import('../../server/store.js');
const { ActionQueueSourceError } = await import('../../server/action-queue.js');
const { buildGateFacts } = await import('../../server/quality/gate-facts.js');
let actionQueueUnavailable = false;
const events = [];
const hostAdapters = new Map([['browser-use:navigate', {
  id: 'test-only-http-browser-use-navigate',
  provider: 'browser-use',
  capabilities: ['navigate'],
  start: async (_request, context) => {
    const written = context.writeArtifact('http-run.log', 'embedded host pass');
    return { status: 'passed', artifacts: [{ type: 'log', mimeType: 'text/plain', ...written }] };
  },
}]]);
const started = await startQaBench({
  port: 0,
  openBrowser: false,
  hostAdapters,
  skillsService,
  actionQueueSource: () => {
    if (actionQueueUnavailable) throw new ActionQueueSourceError('test source unavailable');
    return store.listProjects();
  },
  onBroadcast: (type, payload) => events.push({ type, payload }),
  log: () => {},
});
const base = `http://127.0.0.1:${started.server.address().port}`;

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  await closeQaBench(started.server);
  for (const dir of [dataDir, skillsDir]) fs.rmSync(dir, { recursive: true, force: true });
});

test('app info exposes the installed version, compatibility, links, and descending release history', async () => {
  const response = await fetch(`${base}/api/app-info`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.ok, true);
  assert.match(payload.currentVersion, /^\d+\.\d+\.\d+$/);
  assert.match(payload.latestVersion, /^\d+\.\d+\.\d+$/);
  assert.equal(payload.dshVersion, 'dsh-v0.3.0-rc.1');
  assert.equal(payload.repositoryUrl, 'https://github.com/naodeng/dsh-qa');
  assert.equal(payload.websiteZhUrl, 'https://inaodeng.com/zh-cn/dsh-qa/');
  assert.equal(payload.websiteEnUrl, 'https://inaodeng.com/en/dsh-qa/');
  assert.ok(Array.isArray(payload.releases));
  assert.ok(payload.releases.length >= 3);
  const release = payload.releases.find((item) => item.version === '0.8.1');
  assert.ok(release, 'release history should include the v0.8.1 changelog entry');
  assert.match(release.date, /^2026-12-13$/);
  assert.match(release.publishedAt, /^2026-12-13T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.equal(typeof release.summaryZh, 'string');
  assert.equal(typeof release.summaryEn, 'string');
  assert.match(release.summaryZh, /将 DSH 模型目录/);
  assert.match(release.summaryEn, /Move DSH model-catalog/i);
  assert.match(release.detailUrl, /github\.com\/naodeng\/dsh-qa\/releases\/tag\/v0\.8\.1$/);
  for (let index = 1; index < payload.releases.length; index += 1) {
    assert.ok(
      Date.parse(payload.releases[index - 1].publishedAt) >= Date.parse(payload.releases[index].publishedAt),
      'releases should be sorted by publication time newest first',
    );
  }
});

test('project API creates projects and rejects invalid input', async () => {
  const empty = await fetch(`${base}/api/projects`);
  assert.equal(empty.status, 200);
  const invalid = await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).error, /标题不能为空/);
  const created = await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'API 项目', createWorkspace: false }) });
  assert.equal(created.status, 200);
  assert.equal((await created.json()).project.title, 'API 项目');
});

test('embedded server uses injected Host adapters and finalizes passed evidence', async () => {
  const projectResponse = await fetch(`${base}/api/projects`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'Injected Host API project', createWorkspace: false }),
  });
  const { project } = await projectResponse.json();
  const task = (await (await fetch(`${base}/api/projects/${project.id}/quality-tasks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'Injected Host task' }),
  })).json()).task;
  const profile = (await (await fetch(`${base}/api/projects/${project.id}/execution-profiles`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'injected browser host',
      kind: 'host',
      provider: 'browser-use',
      capabilities: ['navigate'],
      targetPolicy: { origins: ['https://example.test'] },
      artifactPolicy: { logs: true, screenshots: false, trace: false },
      timeoutMs: 10_000,
    }),
  })).json()).profile;
  const response = await fetch(`${base}/api/projects/${project.id}/quality-tasks/${task.id}/host-executions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      profileId: profile.id,
      provider: 'browser-use',
      capability: 'navigate',
      target: 'https://example.test/checkout',
      timeoutMs: 10_000,
      artifactPolicy: { logs: true, screenshots: false, trace: false },
      expectedRevision: task.version,
    }),
  });
  assert.equal(response.status, 202);
  const startedPayload = await response.json();
  assert.ok(['queued', 'running'].includes(startedPayload.execution.status));

  let detail;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    detail = await (await fetch(`${base}/api/projects/${project.id}`)).json();
    const execution = detail.project.hostExecutions.find((item) => item.id === startedPayload.execution.id);
    const run = detail.project.testruns.find((item) => item.id === execution?.testRunId);
    const evidence = detail.project.evidenceBundles.find((item) => item.testRunId === run?.id);
    if (execution?.status === 'passed' && evidence?.state === 'ready') break;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  const execution = detail.project.hostExecutions.find((item) => item.id === startedPayload.execution.id);
  const run = detail.project.testruns.find((item) => item.id === execution.testRunId);
  const evidence = detail.project.evidenceBundles.find((item) => item.testRunId === run.id);
  assert.equal(execution.status, 'passed');
  assert.equal(run.status, 'passed');
  assert.equal(evidence.state, 'ready');
  assert.equal(evidence.integrity, 'verified');
});

test('board API exposes created project and rejects invalid transition', async () => {
  const board = await (await fetch(`${base}/api/board`)).json();
  assert.equal(board.projects.some((project) => project.title === 'API 项目'), true);
  const id = board.projects.find((project) => project.title === 'API 项目').id;
  const detail = await (await fetch(`${base}/api/projects/${id}`)).json();
  assert.equal('artifactRoot' in detail.project, false);
  const invalid = await fetch(`${base}/api/projects/${id}/transition`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: 'unknown' }) });
  assert.equal(invalid.status, 400);
});

test('action queue API returns bounded read-only canonical items', async () => {
  const project = store.createProject({ title: 'Action Queue API 项目' });
  project.milestones.push({ id: 'milestone_action_api', title: 'UAT', dueDate: '2030-04-20', done: false });
  project.gates.push({ id: 'gate_action_api', title: '发布门禁', status: 'pending', requestedAt: '2030-04-19T00:00:00.000Z' });
  const foreign = store.createProject({ title: 'Action Queue 外部项目' });
  foreign.gates.push({ id: 'gate_foreign_block', title: '外部阻塞门禁', verdict: 'BLOCK', status: 'evaluated', requestedAt: '2030-04-18T00:00:00.000Z' });
  store.flush();
  const dataPath = path.join(dataDir, 'data.json');
  const before = fs.statSync(dataPath).mtimeMs;

  const response = await fetch(`${base}/api/action-queue`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.ok, true);
  assert.ok(Array.isArray(payload.items));
  assert.ok(payload.items.some((item) => item.id === 'gate_approval:' + project.id + ':gate_action_api'));
  assert.match(payload.generatedAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(fs.statSync(dataPath).mtimeMs, before);

  const limited = await fetch(`${base}/api/action-queue?limit=1`);
  assert.equal(limited.status, 200);
  assert.equal((await limited.json()).items.length, 1);

  const scoped = await fetch(`${base}/api/action-queue?projectId=${encodeURIComponent(project.id)}&limit=1`);
  assert.equal(scoped.status, 200);
  const scopedPayload = await scoped.json();
  assert.deepEqual(scopedPayload.items.map((item) => item.id), [`gate_approval:${project.id}:gate_action_api`]);
  assert.equal(scopedPayload.items.every((item) => item.projectId === project.id), true);

  const unknown = await fetch(`${base}/api/action-queue?projectId=project_missing`);
  assert.equal(unknown.status, 200);
  assert.deepEqual((await unknown.json()).items, []);

  for (const limit of ['0', '51', '1.5', 'abc']) {
    const invalid = await fetch(`${base}/api/action-queue?limit=${limit}`);
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).ok, false);
  }
  for (const projectId of ['', 'x'.repeat(129)]) {
    const invalid = await fetch(`${base}/api/action-queue?projectId=${encodeURIComponent(projectId)}`);
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).ok, false);
  }
});

test('action queue API exposes typed source failures as 503', async () => {
  actionQueueUnavailable = true;
  try {
    const response = await fetch(`${base}/api/action-queue`);
    assert.equal(response.status, 503);
    const payload = await response.json();
    assert.equal(payload.ok, false);
    assert.equal(payload.code, 'ACTION_QUEUE_SOURCE_UNAVAILABLE');
    assert.equal(payload.error, 'test source unavailable');
  } finally {
    actionQueueUnavailable = false;
  }
});

test('project API transitions stages and manages scheduled items', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '排期 API 项目', createWorkspace: false }),
  })).json();
  const id = created.project.id;

  const transitioned = await fetch(`${base}/api/projects/${id}/transition`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ to: 'design' }),
  });
  assert.equal(transitioned.status, 200);
  assert.equal((await transitioned.json()).project.status, 'design');

  const scheduled = await fetch(`${base}/api/projects/${id}/schedule`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '用例评审会', date: '2030-04-15', type: 'event' }),
  });
  assert.equal(scheduled.status, 200);
  const item = (await scheduled.json()).item;
  assert.equal(item.title, '用例评审会');

  const removed = await fetch(`${base}/api/projects/${id}/schedule/${item.id}`, { method: 'DELETE' });
  assert.equal(removed.status, 200);
  assert.equal((await removed.json()).removedId, item.id);
});

test('project closure separates unverified archive from task-backed release and recovers after a rerun', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '项目结项 API 项目', createWorkspace: false }),
  })).json();
  const projectId = created.project.id;
  const transition = (body) => fetch(`${base}/api/projects/${projectId}/transition`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });

  const noRun = await transition({ to: 'closed' });
  assert.equal(noRun.status, 409);
  const noRunBody = await noRun.json();
  assert.equal(noRunBody.code, 'QUALITY_PROJECT_CLOSURE_BLOCKED');
  assert.match(noRunBody.error, /质量门禁阻断/);

  const archived = await transition({ to: 'closed', mode: 'archive', reason: '项目迁移，无需质量放行' });
  assert.equal(archived.status, 200);
  const archivedProject = (await archived.json()).project;
  assert.equal(archivedProject.status, 'closed');
  assert.equal(archivedProject.closureMode, 'archive');
  assert.equal(archivedProject.closureOutcome, 'archive-unverified');
  assert.equal(archivedProject.closureVerified, false);
  let detail = await (await fetch(`${base}/api/projects/${projectId}`)).json();
  assert.equal(detail.project.closure.mode, 'archive');
  assert.equal(detail.project.closure.verified, false);
  assert.equal(detail.project.closure.reason, '项目迁移，无需质量放行');
  assert.deepEqual(detail.project.closure.blockers, []);
  assert.ok(detail.project.closure.qualityBlockers.length > 0);
  const archiveCard = (await (await fetch(`${base}/api/board`)).json()).projects.find((item) => item.id === projectId);
  assert.equal(archiveCard.closureMode, 'archive');
  assert.equal(archiveCard.closureVerified, false);

  const reopened = await transition({ to: 'design' });
  assert.equal(reopened.status, 200);
  detail = await (await fetch(`${base}/api/projects/${projectId}`)).json();
  assert.equal(detail.project.closure, undefined);
  assert.equal(detail.project.closureHistory.length, 1);
  assert.equal(detail.project.closureHistory[0].mode, 'archive');

  const task = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '结项任务' }),
  })).json()).task;
  const project = store.getProject(projectId);
  project.testcases.push({ id: 'tc_closure_api', title: '结项用例', definitionRevision: 1, target: 'test/fixtures/runner/pass.fixture.mjs' });
  project.testPlans.push({ id: 'plan_closure_api', qualityTaskId: task.id, version: 1, status: 'reviewed', testcaseIds: ['tc_closure_api'] });
  project.executionProfiles.push({ id: 'profile_closure_api', version: 1, currentVersion: 1, versions: [{ version: 1 }] });
  project.testruns.push({ id: 'run_closure_failed', projectId, revision: 1, status: 'failed', mode: 'local', executor: 'node-test', resultTrust: 'controlled-local', provenance: {} });

  const unresolved = await transition({ to: 'closed' });
  assert.equal(unresolved.status, 409);
  assert.equal((await unresolved.json()).code, 'QUALITY_PROJECT_CLOSURE_BLOCKED');

  const staging = path.join(dataDir, 'artifacts', projectId, 'run_closure_pass.staging');
  fs.mkdirSync(staging, { recursive: true });
  fs.writeFileSync(path.join(staging, 'process.log'), 'passed');
  const passingRun = {
    id: 'run_closure_pass',
    projectId,
    revision: 1,
    status: 'passed',
    mode: 'local',
    executor: 'node-test',
    resultTrust: 'controlled-local',
    provenance: {},
    artifactDir: staging,
  };
  project.testruns.push(passingRun);
  const facts = buildGateFacts(project, project.qualityTasks.find((item) => item.id === task.id));
  passingRun.provenance = structuredClone(facts.provenance);
  const finalized = await fetch(`${base}/api/projects/${projectId}/test-runs/${passingRun.id}/evidence/finalize`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRunRevision: 1 }),
  });
  assert.equal(finalized.status, 201);

  const released = await transition({ to: 'closed' });
  assert.equal(released.status, 200);
  const releasedProject = (await released.json()).project;
  assert.equal(releasedProject.closureMode, 'release');
  assert.equal(releasedProject.closureOutcome, 'release-verified');
  assert.equal(releasedProject.closureVerified, true);
  detail = await (await fetch(`${base}/api/projects/${projectId}`)).json();
  assert.equal(detail.project.closure.mode, 'release');
  assert.equal(detail.project.closure.verified, true);
  assert.equal(detail.project.closure.rulesetVersion, 'gate-rules-v2');
  assert.deepEqual(detail.project.closure.qualityTaskIds, [task.id]);
  assert.equal(detail.project.closure.taskResults[0].verdict, 'PASS');

  const legacy = store.createProject({ title: '历史关闭项目', createWorkspace: false });
  legacy.status = 'closed';
  const legacyCard = (await (await fetch(`${base}/api/board`)).json()).projects.find((item) => item.id === legacy.id);
  assert.equal(legacyCard.closureMode, null);
  assert.equal(legacyCard.closureOutcome, 'legacy-unverified');
  assert.equal(legacyCard.closureVerified, false);
});

test('project API validates schedule payloads and missing resources', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '排期校验项目', createWorkspace: false }),
  })).json();
  const id = created.project.id;

  const invalidDate = await fetch(`${base}/api/projects/${id}/schedule`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '缺少日期', date: '2030/04/15' }),
  });
  assert.equal(invalidDate.status, 400);
  assert.match((await invalidDate.json()).error, /日期格式无效/);

  const missing = await fetch(`${base}/api/projects/${id}/schedule/evt-missing`, { method: 'DELETE' });
  assert.equal(missing.status, 404);
});

test('quality task API creates, lists, and enforces revision conflicts', async () => {
  const project = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '质量任务 API 项目', createWorkspace: false }),
  })).json();
  const projectId = project.project.id;
  const created = await fetch(`${base}/api/projects/${projectId}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '支付回调风险' }),
  });
  assert.equal(created.status, 201);
  const task = (await created.json()).task;
  assert.equal(task.title, '支付回调风险');
  const listed = await fetch(`${base}/api/projects/${projectId}/quality-tasks`);
  assert.equal(listed.status, 200);
  assert.equal((await listed.json()).tasks[0].id, task.id);
  const detail = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}`);
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).task.id, task.id);
  const analysisRequest = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/analysis-requests`, { method: 'POST' });
  assert.equal(analysisRequest.status, 202);
  const conflict = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/decisions`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 0, action: 'confirm' }),
  });
  assert.equal(conflict.status, 409);
  const conflictPayload = await conflict.json();
  assert.match(conflictPayload.error, /版本|revision/i);
  assert.equal(conflictPayload.code, 'QUALITY_REVISION_CONFLICT');
});

test('project details never expose execution paths or argv', async () => {
  const project = store.createProject({ title: '脱敏项目' });
  project.testruns.push({ id: 'run_secret', artifactDir: '/private/secret/run', command: ['node', '--test', 'secret.test.js'], status: 'passed' });
  const response = await fetch(`${base}/api/projects/${project.id}`);
  const payload = await response.json();
  assert.equal('artifactDir' in payload.project.testruns[0], false);
  assert.equal('command' in payload.project.testruns[0], false);
});

test('retired standalone chat endpoints return 410 and preserve legacy conversation files', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '旧会话兼容项目', createWorkspace: false }),
  })).json();
  const projectId = created.project.id;
  const legacyPath = path.join(dataDir, 'conv', `${projectId}.json`);
  fs.mkdirSync(path.dirname(legacyPath), { recursive: true });
  const legacyContent = JSON.stringify({ messages: [{ role: 'user', content: 'legacy history' }] });
  fs.writeFileSync(legacyPath, legacyContent);

  for (const [method, pathname] of [
    ['POST', `/api/projects/${projectId}/chat`],
    ['POST', `/api/projects/${projectId}/chat/stop`],
    ['DELETE', `/api/projects/${projectId}/conv`],
    ['GET', '/api/settings'],
  ]) {
    const response = await fetch(`${base}${pathname}`, {
      method,
      ...(method === 'POST' ? { headers: { 'content-type': 'application/json' }, body: '{}' } : {}),
    });
    assert.equal(response.status, 410, `${method} ${pathname}`);
    assert.equal((await response.json()).ok, false);
  }
  assert.equal(fs.readFileSync(legacyPath, 'utf8'), legacyContent);
});

test('computed gate API persists evaluations, protects revisions, and projects reports and trends', async () => {
  const created = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '计算门禁 API 项目', createWorkspace: false }) })).json();
  const projectId = created.project.id;
  const task = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '门禁任务' }) })).json()).task;
  const project = store.getProject(projectId);
  const staging = path.join(dataDir, 'artifacts', projectId, 'run_gate_api.staging');
  fs.mkdirSync(staging, { recursive: true });
  fs.writeFileSync(path.join(staging, 'process.log'), 'passed');
  project.testruns.push({
    id: 'run_gate_api',
    projectId,
    revision: 1,
    status: 'passed',
    resultTrust: 'controlled-local',
    provenance: { projectId, qualityTaskId: task.id, sourceDigests: [], commit: null },
    artifactDir: staging,
  });
  const evidenceResponse = await fetch(`${base}/api/projects/${projectId}/test-runs/run_gate_api/evidence/finalize`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRunRevision: 1 }) });
  assert.equal(evidenceResponse.status, 201);
  const evaluated = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/gates/evaluate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(evaluated.status, 201);
  const gate = (await evaluated.json()).gate;
  assert.equal(gate.kind, 'computed');
  assert.equal(gate.verdict, 'PASS');
  assert.equal(gate.rulesetVersion, 'gate-rules-v2');
  assert.ok(gate.factBasis && Array.isArray(gate.factBasis.coverage.uncoveredRequirementRefs));
  const detail = await fetch(`${base}/api/projects/${projectId}/gates/${gate.id}`);
  assert.equal(detail.status, 200);
  const legacyEvaluated = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/gates/evaluate`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rulesetVersion: 'gate-rules-v1' }),
  });
  assert.equal(legacyEvaluated.status, 201);
  const legacyGate = (await legacyEvaluated.json()).gate;
  assert.equal(legacyGate.rulesetVersion, 'gate-rules-v1');
  assert.equal(legacyGate.checks.length, 5);
  assert.equal(store.getProject(projectId).gates.find((item) => item.id === gate.id).rulesetVersion, 'gate-rules-v2');
  assert.equal(store.getProject(projectId).gates.find((item) => item.id === gate.id).checks.length, 7);
  const unknownRules = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/gates/evaluate`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rulesetVersion: 'gate-rules-v99' }),
  });
  assert.equal(unknownRules.status, 400);
  assert.equal((await unknownRules.json()).code, 'QUALITY_GATE_RULE_UNKNOWN');
  const rejected = await fetch(`${base}/api/projects/${projectId}/gates/${gate.id}/exceptions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 0, actorLabel: 'QA', reason: '范围外', expiresAt: '2026-08-26T00:00:00.000Z', checkKey: 'medium-coverage' }) });
  assert.equal(rejected.status, 409);
  assert.equal((await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/reports`)).status, 200);
  const trendResponse = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/gate-trends`);
  assert.equal(trendResponse.status, 200);
  const versions = (await trendResponse.json()).trend.series.map((item) => item.rulesetVersion).sort();
  assert.deepEqual(versions, ['gate-rules-v1', 'gate-rules-v2']);
});

test('computed gate blocks a tampered evidence bundle and records its failed integrity state', async () => {
  const created = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '篡改证据门禁项目', createWorkspace: false }) })).json();
  const projectId = created.project.id;
  const task = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '篡改证据任务' }) })).json()).task;
  const project = store.getProject(projectId);
  const staging = path.join(dataDir, 'artifacts', projectId, 'run_tampered.staging');
  fs.mkdirSync(staging, { recursive: true });
  fs.writeFileSync(path.join(staging, 'process.log'), 'passed');
  project.testruns.push({ id: 'run_tampered', projectId, revision: 1, status: 'passed', resultTrust: 'controlled-local', provenance: {}, artifactDir: staging });
  const finalized = await fetch(`${base}/api/projects/${projectId}/test-runs/run_tampered/evidence/finalize`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRunRevision: 1 }) });
  assert.equal(finalized.status, 201);
  const evidence = (await finalized.json()).evidence;
  fs.appendFileSync(path.join(dataDir, 'artifacts', projectId, 'evidence', evidence.id, 'process.log'), 'changed');

  const evaluated = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/gates/evaluate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(evaluated.status, 201);
  assert.equal((await evaluated.json()).gate.verdict, 'BLOCK');
  const listed = await (await fetch(`${base}/api/projects/${projectId}/evidence`)).json();
  assert.equal(listed.evidence[0].state, 'integrity-failed');
  assert.equal(listed.evidence[0].integrity, 'failed');
});

test('computed gate isolates task runs and ignores foreign or unattributed results', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '双任务门禁隔离 API 项目', createWorkspace: false }),
  })).json();
  const projectId = created.project.id;
  const taskA = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '任务 A' }),
  })).json()).task;
  const taskB = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '任务 B' }),
  })).json()).task;
  const project = store.getProject(projectId);
  const planB = { id: 'plan_gate_isolation_b', qualityTaskId: taskB.id, version: 1, testcaseIds: [], status: 'reviewed' };
  project.testPlans.push(planB);
  const staging = path.join(dataDir, 'artifacts', projectId, 'run_gate_isolation_b.staging');
  fs.mkdirSync(staging, { recursive: true });
  fs.writeFileSync(path.join(staging, 'process.log'), 'passed');
  project.testruns.push({
    id: 'run_gate_isolation_b',
    projectId,
    revision: 1,
    status: 'passed',
    resultTrust: 'controlled-local',
    provenance: {
      projectId,
      qualityTaskId: taskB.id,
      planId: planB.id,
      testPlanVersion: 1,
      sourceDigests: [],
      commit: null,
    },
    artifactDir: staging,
  });
  const finalized = await fetch(`${base}/api/projects/${projectId}/test-runs/run_gate_isolation_b/evidence/finalize`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRunRevision: 1 }),
  });
  assert.equal(finalized.status, 201);

  const gateFor = async (task) => {
    const response = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/gates/evaluate`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
    });
    assert.equal(response.status, 201);
    return (await response.json()).gate;
  };

  assert.equal((await gateFor(taskA)).verdict, 'BLOCK');
  assert.equal((await gateFor(taskB)).verdict, 'PASS');

  project.testruns.push({
    id: 'run_gate_isolation_a_failed',
    projectId,
    revision: 1,
    status: 'failed',
    resultTrust: 'controlled-local',
    provenance: { projectId, qualityTaskId: taskA.id, sourceDigests: [], commit: null },
  });
  assert.equal((await gateFor(taskB)).verdict, 'PASS');
  assert.equal((await gateFor(taskA)).verdict, 'BLOCK');

  project.testruns.push({
    id: 'run_gate_isolation_unattributed',
    projectId,
    revision: 1,
    status: 'passed',
    resultTrust: 'controlled-local',
    provenance: {},
  });
  assert.equal((await gateFor(taskA)).verdict, 'BLOCK');
  assert.equal((await gateFor(taskB)).verdict, 'PASS');
});

test('computed gate exceptions expire on read and preserve original checks in storage', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '门禁例外读取投影项目', createWorkspace: false }),
  })).json();
  const projectId = created.project.id;
  const task = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '例外投影任务' }),
  })).json()).task;
  const project = store.getProject(projectId);
  project.gates.push({
    id: 'gate_exception_projection',
    kind: 'computed',
    revision: 1,
    qualityTaskId: task.id,
    verdict: 'WARN',
    rulesetVersion: 'gate-rules-v1',
    checks: [{ key: 'medium-coverage', status: 'failed', severity: 'warn', waivable: true, explanation: '范围覆盖不足', evidenceRefs: [] }],
    exceptions: [],
    calculatedAt: '2026-12-25T00:00:00.000Z',
  });
  const gatePath = `${base}/api/projects/${projectId}/gates/gate_exception_projection`;
  const addException = (body) => fetch(`${gatePath}/exceptions`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });

  const accepted = await addException({
    expectedRevision: 1,
    checkKey: 'medium-coverage',
    actorLabel: 'QA',
    reason: '仅本次范围',
    expiresAt: '2999-01-01T00:00:00.000Z',
  });
  assert.equal(accepted.status, 201);
  const acceptedGate = (await accepted.json()).gate;
  assert.equal(acceptedGate.verdict, 'WARN');
  assert.equal(acceptedGate.checks[0].waived, true);
  assert.equal(acceptedGate.originalChecks[0].waived, undefined);
  assert.equal(acceptedGate.exceptions[0].effectiveStatus, 'active');
  assert.equal(project.gates[0].checks[0].waived, undefined, 'stored raw check must stay unwaived');
  assert.equal(project.gates[0].revision, 2);

  const readActive = (await (await fetch(gatePath)).json()).gate;
  assert.equal(readActive.checks[0].waived, true);
  assert.equal(readActive.originalChecks[0].waived, undefined);
  const projectView = (await (await fetch(`${base}/api/projects/${projectId}`)).json()).project;
  const projectGate = projectView.gates.find((item) => item.id === 'gate_exception_projection');
  assert.equal(projectGate.checks[0].waived, true);
  assert.equal(projectGate.originalChecks[0].waived, undefined);

  project.gates[0].exceptions[0].expiresAt = '2000-01-01T00:00:00.000Z';
  const readExpired = (await (await fetch(gatePath)).json()).gate;
  assert.equal(readExpired.verdict, 'WARN');
  assert.equal(readExpired.checks[0].waived, false);
  assert.equal(readExpired.exceptions[0].effectiveStatus, 'expired');
  assert.equal(readExpired.originalChecks[0].waived, undefined);

  project.gates[0].checks = [{ key: 'critical-risk', status: 'failed', severity: 'block', waivable: false, explanation: '严重风险未关闭', evidenceRefs: [] }];
  const rejected = await addException({
    expectedRevision: 2,
    checkKey: 'critical-risk',
    actorLabel: 'QA',
    reason: '尝试豁免阻断项',
    expiresAt: '2999-01-01T00:00:00.000Z',
  });
  assert.equal(rejected.status, 400);
  assert.equal(project.gates[0].exceptions.length, 1);
});

test('quality task API rejects six 1 MiB sources above the project capture limit', async () => {
  const project = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '来源总量 API 项目' }),
  })).json();
  const current = store.getProject(project.project.id);
  const sources = Array.from({ length: 6 }, (_, index) => {
    const ref = `source-${index}.md`;
    fs.writeFileSync(path.join(current.workspacePath, ref), Buffer.alloc(1024 * 1024, 0x61));
    return { type: 'workspace-file', ref };
  });

  const response = await fetch(`${base}/api/projects/${current.id}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '超限来源', sources }),
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /5 MiB/);
  assert.equal(current.qualityTasks.length, 0);
});

test('quality task API replaces client supplied source metadata with server capture', async () => {
  const project = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '来源采集 API 项目' }),
  })).json();
  const current = store.getProject(project.project.id);
  const ref = 'trusted-source.md';
  const snapshot = '# 服务端采集的来源';
  fs.writeFileSync(path.join(current.workspacePath, ref), snapshot);

  const response = await fetch(`${base}/api/projects/${current.id}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: '来源采集',
      sources: [{ type: 'workspace-file', ref, digest: 'forged-digest', snapshot: 'forged snapshot', byteSize: 1 }],
    }),
  });

  assert.equal(response.status, 201);
  const source = (await response.json()).task.sources[0];
  assert.deepEqual(source, {
    type: 'workspace-file',
    ref,
    digest: crypto.createHash('sha256').update(snapshot).digest('hex'),
    byteSize: Buffer.byteLength(snapshot),
    snapshot,
    capturedAt: source.capturedAt,
  });
  assert.match(source.capturedAt, /^\d{4}-\d{2}-\d{2}T/);
});

test('manual analysis rejects host fields and records manual origin', async () => {
  const project = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '手工分析 API 项目', createWorkspace: false }),
  })).json();
  const projectId = project.project.id;
  const task = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '手工任务' }),
  })).json()).task;
  const forged = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/manual-analyses`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 1, origin: 'agent', dshSessionId: 'forged', risks: [] }),
  });
  assert.equal(forged.status, 400);
  const manual = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/manual-analyses`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 1, actorLabel: '张测试', sourceDigests: [], acceptanceCriteria: [], risks: [], testScope: [] }),
  });
  assert.equal(manual.status, 201);
  const saved = (await manual.json()).task;
  assert.equal(saved.analysisOrigin, 'manual');
  assert.equal(saved.analysisRuns.at(-1).dshSessionId, '');
  const audit = store.getProject(projectId).qualityAudit.at(-1);
  assert.deepEqual({ action: audit.action, source: audit.source, actorLabel: audit.actorLabel, result: audit.result }, { action: 'manual-analysis-save', source: 'http', actorLabel: '张测试', result: 'success' });

  const missingConfirmation = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/manual-analyses`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: saved.version, sourceDigests: [], risks: [] }),
  });
  assert.equal(missingConfirmation.status, 400);
  const unknownField = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/manual-analyses`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: saved.version, actorLabel: '张测试', sourceDigests: [], risks: [], ignored: true }),
  });
  assert.equal(unknownField.status, 400);
});

test('reanalysis cannot overwrite a confirmed critical risk through HTTP', async () => {
  const project = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '人工风险保护 API 项目', createWorkspace: false }),
  })).json();
  const projectId = project.project.id;
  const task = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '支付扣款风险' }),
  })).json()).task;
  const originalRisk = {
    id: 'risk_manual_critical',
    title: '重复请求可能重复扣款',
    severity: 'critical',
    assessmentStatus: 'candidate',
    dispositionStatus: 'open',
    owner: '支付组',
  };
  store.getProject(projectId).qualityTasks[0].risks.push(structuredClone(originalRisk));

  const decided = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/decisions`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 1, riskId: originalRisk.id, action: 'confirm', actorLabel: '张测试' }),
  });
  assert.equal(decided.status, 200);
  assert.equal((await decided.json()).task.risks[0].assessmentStatus, 'confirmed');

  const reanalysis = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/manual-analyses`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      expectedRevision: 2,
      actorLabel: '张测试',
      sourceDigests: [],
      risks: [{ ...originalRisk, title: 'AI 降级标题', severity: 'low', assessmentStatus: 'dismissed', dispositionStatus: 'closed' }],
    }),
  });
  assert.equal(reanalysis.status, 201);
  const updated = (await reanalysis.json()).task;
  assert.deepEqual(updated.risks[0], { ...originalRisk, assessmentStatus: 'confirmed' });
  assert.equal(updated.version, 3);
});

test('execution API creates profiles and returns a run preview', async () => {
  const project = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '执行 API 项目', createWorkspace: false }),
  })).json();
  const projectId = project.project.id;
  const profileResponse = await fetch(`${base}/api/projects/${projectId}/execution-profiles`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'unit', executor: 'node-test', cwdRelative: '.', targetFiles: ['test/fixtures/runner/pass.fixture.mjs'], networkIntent: 'none' }),
  });
  assert.equal(profileResponse.status, 201);
  const profile = (await profileResponse.json()).profile;
  const current = store.getProject(projectId);
  current.testcases.push({ id: 'tc_api_run', target: 'test/fixtures/runner/pass.fixture.mjs', planIds: [] });
  current.testPlans.push({ id: 'plan_api_run', version: 1, testcaseIds: ['tc_api_run'], status: 'reviewed' });
  const previewResponse = await fetch(`${base}/api/projects/${projectId}/test-plans/plan_api_run/run-preview`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ profileId: profile.id }),
  });
  assert.equal(previewResponse.status, 200);
  const preview = (await previewResponse.json()).preview;
  const runResponse = await fetch(`${base}/api/projects/${projectId}/test-plans/plan_api_run/runs`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ previewToken: preview.previewToken }),
  });
  assert.equal(runResponse.status, 202);
  assert.deepEqual((await runResponse.json()).run, {
    id: current.testruns[0].id, status: 'queued', revision: 1, mode: 'local', resultTrust: 'controlled-local',
  });
});

test('run API rejects stale previews and tokens issued for a different URL plan', async () => {
  const project = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '运行预览失效 API 项目', createWorkspace: false }),
  })).json();
  const projectId = project.project.id;
  const current = store.getProject(projectId);
  current.testPlans.push(
    { id: 'plan_preview_a', version: 1, testcaseIds: [], status: 'reviewed' },
    { id: 'plan_preview_b', version: 1, testcaseIds: [], status: 'reviewed' },
  );
  const profile = (await (await fetch(`${base}/api/projects/${projectId}/execution-profiles`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'unit', executor: 'node-test', cwdRelative: '.', targetFiles: ['test/fixtures/runner/pass.fixture.mjs'], networkIntent: 'none' }),
  })).json()).profile;
  const preview = (await (await fetch(`${base}/api/projects/${projectId}/test-plans/plan_preview_a/run-preview`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ profileId: profile.id }),
  })).json()).preview;

  const wrongPlan = await fetch(`${base}/api/projects/${projectId}/test-plans/plan_preview_b/runs`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ previewToken: preview.previewToken }),
  });
  assert.equal(wrongPlan.status, 409);
  assert.equal((await wrongPlan.json()).code, 'QUALITY_RUN_PREVIEW_STALE');
  assert.equal(current.testruns.length, 0);

  const stalePreview = (await (await fetch(`${base}/api/projects/${projectId}/test-plans/plan_preview_a/run-preview`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ profileId: profile.id }),
  })).json()).preview;
  await fetch(`${base}/api/projects/${projectId}/execution-profiles/${profile.id}/versions`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1, timeoutMs: 60_000 }),
  });
  const stale = await fetch(`${base}/api/projects/${projectId}/test-plans/plan_preview_a/runs`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ previewToken: stalePreview.previewToken }),
  });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).code, 'QUALITY_RUN_PREVIEW_STALE');
  assert.equal(current.testruns.length, 0);
});

test('execution API versions and disables profiles with revision checks', async () => {
  const project = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '配置版本 API 项目', createWorkspace: false }) })).json();
  const projectId = project.project.id;
  const created = await (await fetch(`${base}/api/projects/${projectId}/execution-profiles`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'unit', executor: 'node-test', cwdRelative: '.', targetFiles: ['test/fixtures/runner/pass.fixture.mjs'], networkIntent: 'none' }) })).json();
  const profile = created.profile;
  const version = await fetch(`${base}/api/projects/${projectId}/execution-profiles/${profile.id}/versions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1, timeoutMs: 60000 }) });
  assert.equal(version.status, 201);
  assert.equal((await version.json()).profile.version, 2);
  const stale = await fetch(`${base}/api/projects/${projectId}/execution-profiles/${profile.id}/disable`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1 }) });
  assert.equal(stale.status, 409);
});

test('plan API reviews versions and cancels a queued run', async () => {
  const project = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '计划 API 项目', createWorkspace: false }) })).json();
  const projectId = project.project.id;
  const current = store.getProject(projectId);
  current.qualityTasks.push({ id: 'qt_api_plan', projectId, risks: [] });
  current.testcases.push({ id: 'tc_plan_api', target: 'test/fixtures/runner/pass.fixture.mjs', planIds: [] });
  current.testPlans.push({ id: 'plan_api_review', qualityTaskId: 'qt_api_plan', version: 1, testcaseIds: ['tc_plan_api'], status: 'draft' });
  const reviewed = await fetch(`${base}/api/projects/${projectId}/test-plans/plan_api_review/review`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1, actorLabel: '张测试' }) });
  assert.equal(reviewed.status, 200);
  assert.equal((await reviewed.json()).plan.status, 'reviewed');
  const next = await fetch(`${base}/api/projects/${projectId}/test-plans/plan_api_review/versions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1, testcaseIds: ['tc_plan_api'] }) });
  assert.equal(next.status, 201);
  assert.equal((await next.json()).plan.version, 2);
  const staleSource = await fetch(`${base}/api/projects/${projectId}/test-plans/plan_api_review/versions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1, testcaseIds: ['tc_plan_api'] }) });
  assert.equal(staleSource.status, 409);
  assert.equal((await staleSource.json()).code, 'QUALITY_TEST_PLAN_SUPERSEDED');
  assert.equal(current.testPlans.filter((plan) => plan.version === 2).length, 1);
});

test('testcase PATCH updates only definition fields with optimistic concurrency', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '用例正文 API 项目', createWorkspace: false }),
  })).json();
  const projectId = created.project.id;
  const project = store.getProject(projectId);
  project.testcases.push({ id: 'tc_patch_api', title: '旧标题', priority: 'P2', preconditions: '已登录', steps: '旧步骤', expected: '旧预期', planIds: [] });
  const endpoint = `${base}/api/projects/${projectId}/testcases/tc_patch_api`;
  const patch = (payload) => fetch(endpoint, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });

  const updatedResponse = await patch({ expectedRevision: 1, actorLabel: 'QA Agent', title: '支付失败后重试', expected: '最终成功' });
  assert.equal(updatedResponse.status, 200);
  const updated = (await updatedResponse.json()).testcase;
  assert.equal(updated.definitionRevision, 2);
  assert.equal(updated.title, '支付失败后重试');
  assert.equal(updated.preconditions, '已登录');
  assert.equal(updated.steps, '旧步骤');
  assert.equal(updated.definitionHistory.length, 1);
  assert.deepEqual(updated.definitionHistory[0].changedFields, {
    title: { from: '旧标题', to: '支付失败后重试' },
    expected: { from: '旧预期', to: '最终成功' },
  });
  assert.deepEqual(updated.definitionHistory[0].actorLabel, 'QA Agent');
  assert.deepEqual(updated.definitionHistory[0].source, 'http');

  const unchangedResponse = await patch({ expectedRevision: 2, title: '支付失败后重试', expected: '最终成功' });
  assert.equal(unchangedResponse.status, 200);
  const unchanged = (await unchangedResponse.json()).testcase;
  assert.equal(unchanged.definitionRevision, 2);
  assert.equal(unchanged.definitionHistory.length, 1);

  for (const payload of [
    { expectedRevision: 2 },
    { expectedRevision: 2, title: '' },
    { expectedRevision: 2, priority: 'P9' },
    { expectedRevision: 2, steps: 3 },
    { expectedRevision: 2, title: '新标题', unknown: true },
  ]) {
    assert.equal((await patch(payload)).status, 400);
  }
  const staleResponse = await patch({ expectedRevision: 1, title: '过期覆盖' });
  assert.equal(staleResponse.status, 409);
  assert.equal((await staleResponse.json()).code, 'QUALITY_REVISION_CONFLICT');
  assert.equal(project.testcases[0].definitionRevision, 2);
  assert.equal(project.testcases[0].definitionHistory.length, 1);
  assert.equal((await fetch(`${base}/api/projects/${projectId}/testcases/missing`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1, title: 'x' }),
  })).status, 404);
});

test('manual execution API records attested results and validates references', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '人工执行 API 项目', createWorkspace: false }),
  })).json();
  const projectId = created.project.id;
  const task = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '人工执行任务' }),
  })).json()).task;
  const project = store.getProject(projectId);
  project.testcases.push({ id: 'tc_manual_api', title: '手动验证支付失败重试', definitionRevision: 1 });
  project.testPlans.push({ id: 'plan_manual_api', qualityTaskId: task.id, version: 1, testcaseIds: ['tc_manual_api'], status: 'reviewed' });
  project.evidenceBundles.push({ id: 'ev_manual_api', state: 'ready', integrity: 'verified' });
  project.defects.push({ id: 'def_manual_api', status: 'open' });
  const endpoint = `${base}/api/projects/${projectId}/testcases/tc_manual_api/manual-executions`;
  const record = (body) => fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const valid = {
    expectedRevision: 1,
    result: 'failed',
    resultTrust: 'manual-attested',
    actorLabel: '张测试',
    executedAt: '2026-12-25T10:00:00.000Z',
    note: '支付失败后再次支付会出现重复订单',
    evidenceRefs: ['ev_manual_api'],
    defectRefs: ['def_manual_api'],
    planId: 'plan_manual_api',
  };

  const savedResponse = await record(valid);
  assert.equal(savedResponse.status, 201);
  const saved = (await savedResponse.json()).manualExecution;
  assert.equal(saved.projectId, projectId);
  assert.equal(saved.qualityTaskId, task.id);
  assert.equal(saved.planId, 'plan_manual_api');
  assert.equal(saved.testcaseId, 'tc_manual_api');
  assert.equal(saved.definitionRevision, 1);
  assert.equal(saved.result, 'failed');
  assert.equal(saved.resultTrust, 'manual-attested');
  assert.equal(saved.actorLabel, '张测试');
  assert.equal(saved.executedAt, '2026-12-25T10:00:00.000Z');
  assert.deepEqual(saved.evidenceRefs, ['ev_manual_api']);
  assert.deepEqual(saved.defectRefs, ['def_manual_api']);
  assert.equal(project.manualExecutions.length, 1);
  assert.ok(events.some((event) => event.type === 'quality.manual-execution.updated' && event.payload.entityId === saved.id));

  for (const invalid of [
    { ...valid, resultTrust: undefined },
    { ...valid, result: 'unknown' },
    { ...valid, actorLabel: ' ' },
    { ...valid, evidenceRefs: ['missing_evidence'] },
    { ...valid, unexpected: true },
  ]) {
    const response = await record(Object.fromEntries(Object.entries(invalid).filter(([, value]) => value !== undefined)));
    assert.equal(response.status, 400, JSON.stringify(invalid));
  }
  const stale = await record({ ...valid, expectedRevision: 2 });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).code, 'QUALITY_REVISION_CONFLICT');
  assert.equal((await fetch(`${base}/api/projects/${projectId}/testcases/missing/manual-executions`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(valid),
  })).status, 404);

  const listed = await (await fetch(`${base}/api/projects/${projectId}/manual-executions?testcaseId=tc_manual_api`)).json();
  assert.deepEqual(listed.manualExecutions.map((item) => item.id), [saved.id]);
  const unrelated = await (await fetch(`${base}/api/projects/${projectId}/manual-executions?qualityTaskId=other`)).json();
  assert.deepEqual(unrelated.manualExecutions, []);
});

test('testcase creation API creates a versioned definition for the plan workbench', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '计划工作台新建用例项目', createWorkspace: false }),
  })).json();
  const projectId = created.project.id;
  const endpoint = `${base}/api/projects/${projectId}/testcases`;
  const create = (body) => fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

  const valid = {
    title: '支付失败后重试',
    priority: 'P1',
    preconditions: '账户已登录',
    steps: '提交订单\n模拟支付失败\n重新发起支付',
    expected: '订单只创建一次，支付最终成功',
    target: 'test/fixtures/runner/pass.fixture.mjs',
  };
  const response = await create(valid);
  assert.equal(response.status, 201);
  const testcase = (await response.json()).testcase;
  assert.equal(testcase.title, valid.title);
  assert.equal(testcase.definitionRevision, 1);
  assert.deepEqual(testcase.definitionHistory, []);
  assert.equal(testcase.priority, 'P1');
  assert.equal(testcase.target, valid.target);
  assert.deepEqual(testcase.planIds, []);
  assert.ok(events.some((event) => event.type === 'quality.testcase.updated' && event.payload.entityId === testcase.id));
  assert.ok(store.getProject(projectId).testcases.some((item) => item.id === testcase.id));

  for (const invalid of [
    { ...valid, title: ' ' },
    { ...valid, priority: 'P9' },
    { ...valid, steps: 2 },
    { ...valid, target: 3 },
    { ...valid, unexpected: true },
  ]) {
    assert.equal((await create(invalid)).status, 400, JSON.stringify(invalid));
  }
  assert.equal((await fetch(`${base}/api/projects/missing/testcases`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(valid),
  })).status, 404);
});

test('test plan API creates one initial draft for a quality task', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '初始计划 API 项目', createWorkspace: false }),
  })).json();
  const projectId = created.project.id;
  const task = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '初始计划任务' }),
  })).json()).task;
  const project = store.getProject(projectId);
  project.testcases.push(
    { id: 'tc_plan_initial_1', title: '用例一', target: 'test/fixtures/runner/pass.fixture.mjs', planIds: [] },
    { id: 'tc_plan_initial_2', title: '用例二', target: 'test/fixtures/runner/pass.fixture.mjs', planIds: [] },
  );
  const endpoint = `${base}/api/projects/${projectId}/test-plans`;
  const createPlan = (payload) => fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });

  for (const payload of [
    { qualityTaskId: task.id, testcaseIds: [] },
    { qualityTaskId: task.id, testcaseIds: 'tc_plan_initial_1' },
    { qualityTaskId: task.id, testcaseIds: ['tc_plan_initial_1', 2] },
    { qualityTaskId: task.id, testcaseIds: [''] },
    { qualityTaskId: task.id, testcaseIds: ['tc_plan_initial_1'], profileId: 'forged' },
    { qualityTaskId: 7, testcaseIds: ['tc_plan_initial_1'] },
  ]) {
    assert.equal((await createPlan(payload)).status, 400);
  }
  assert.equal((await createPlan({ qualityTaskId: 'qt_missing', testcaseIds: ['tc_plan_initial_1'] })).status, 404);
  assert.equal((await createPlan({ qualityTaskId: task.id, testcaseIds: ['tc_missing'] })).status, 404);

  const createdResponse = await createPlan({ qualityTaskId: task.id, testcaseIds: ['tc_plan_initial_1', 'tc_plan_initial_2', 'tc_plan_initial_1'] });
  assert.equal(createdResponse.status, 201);
  const plan = (await createdResponse.json()).plan;
  assert.deepEqual(
    { qualityTaskId: plan.qualityTaskId, version: plan.version, status: plan.status, testcaseIds: plan.testcaseIds },
    { qualityTaskId: task.id, version: 1, status: 'draft', testcaseIds: ['tc_plan_initial_1', 'tc_plan_initial_2'] },
  );
  assert.equal('reviewedBy' in plan, false);
  assert.equal('profileId' in plan, false);
  assert.ok(project.qualityAudit.some((entry) => entry.entityType === 'test-plan' && entry.entityId === plan.id && entry.action === 'test-plan-create'));
  assert.ok(events.some((event) => event.type === 'quality.test-plan.updated' && event.payload.projectId === projectId && event.payload.entityId === plan.id));
  assert.deepEqual(project.testcases.find((testcase) => testcase.id === 'tc_plan_initial_1').planIds, [plan.id]);

  const duplicate = await createPlan({ qualityTaskId: task.id, testcaseIds: ['tc_plan_initial_2'] });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).code, 'QUALITY_TEST_PLAN_EXISTS');
  assert.equal(project.testPlans.filter((item) => item.qualityTaskId === task.id).length, 1);
});

test('run cancellation requires the current revision and returns a stable conflict code', async () => {
  const project = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '取消运行 API 项目', createWorkspace: false }) })).json();
  const projectId = project.project.id;
  const current = store.getProject(projectId);
  current.testruns.push({ id: 'run_cancel_api', projectId, revision: 2, status: 'queued', mode: 'local', resultTrust: 'controlled-local' });
  const endpoint = `${base}/api/projects/${projectId}/test-runs/run_cancel_api/cancel`;

  for (const body of [{}, { expectedRevision: 1 }]) {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const payload = await response.json();
    assert.equal(response.status, 409);
    assert.equal(payload.code, 'QUALITY_REVISION_CONFLICT');
    assert.equal(current.testruns[0].status, 'queued');
    assert.equal(current.testruns[0].revision, 2);
  }

  const cancelled = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 2 }) });
  const payload = await cancelled.json();
  assert.equal(cancelled.status, 200);
  assert.deepEqual(payload.run, { id: 'run_cancel_api', status: 'cancelled', revision: 3 });
});

test('quality APIs expose gate state and regression assets', async () => {
  const project = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '质量门禁 API 项目', createWorkspace: false }) })).json();
  const projectId = project.project.id;
  const current = store.getProject(projectId);
  current.testcases.push({ id: 'tc_gate_api', title: '门禁用例', planIds: [] });
  const created = await fetch(`${base}/api/projects/${projectId}/regression-sets`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: '主回归', testCaseIds: ['tc_gate_api'] }) });
  assert.equal(created.status, 201);
  const set = (await created.json()).regressionSet;
  const excluded = await fetch(`${base}/api/projects/${projectId}/regression-sets/${set.id}/exclude`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1, testCaseId: 'tc_gate_api', actor: 'tester', reason: '环境未就绪' }) });
  assert.equal(excluded.status, 200);
  const gate = await fetch(`${base}/api/projects/${projectId}/quality-gate`);
  assert.equal(gate.status, 200);
  assert.equal((await gate.json()).gate.status, 'not-evaluated');
});

test('calculated regression APIs persist and recalculate explainable sets', async () => {
  const project = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '计算回归 API 项目', createWorkspace: false }) })).json();
  const projectId = project.project.id;
  const task = (await (await fetch(`${base}/api/projects/${projectId}/quality-tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '计算回归任务' }) })).json()).task;
  store.getProject(projectId).testcases.push({ id: 'tc_calculated', title: '计算回归用例', planIds: [] });

  const calculated = await fetch(`${base}/api/projects/${projectId}/quality-tasks/${task.id}/regression-sets`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ inputDigest: 'sha256:api-change', name: '自动回归' }) });
  assert.equal(calculated.status, 201);
  const set = (await calculated.json()).regressionSet;
  assert.equal(set.status, 'calculated');
  assert.deepEqual(set.cases, [{ testCaseId: 'tc_calculated', included: true, reasons: ['fallback:insufficient-basis'] }]);
  assert.equal(set.selection.mode, 'full-fallback');
  assert.deepEqual(set.reasonRefs, ['change:sha256:api-change']);

  const recalculated = await fetch(`${base}/api/projects/${projectId}/regression-sets/${set.id}/recalculate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1, inputDigest: 'sha256:api-change-2' }) });
  assert.equal(recalculated.status, 200);
  assert.equal((await recalculated.json()).regressionSet.version, 2);
});

test('quality HTTP API keeps task, regression, and gate contracts available', async () => {
  const project = await (await fetch(`${base}/api/projects`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '质量路由委托回归项目', createWorkspace: false }),
  })).json();
  const projectId = project.project.id;
  const taskResponse = await fetch(`${base}/api/projects/${projectId}/quality-tasks`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '路由委托任务' }),
  });
  assert.equal(taskResponse.status, 201);
  assert.equal((await taskResponse.json()).task.title, '路由委托任务');

  const listResponse = await fetch(`${base}/api/projects/${projectId}/quality-tasks`);
  assert.equal(listResponse.status, 200);
  assert.equal((await listResponse.json()).tasks.length, 1);

  const gateResponse = await fetch(`${base}/api/projects/${projectId}/quality-gate`);
  assert.equal(gateResponse.status, 200);
  assert.equal((await gateResponse.json()).gate.status, 'not-evaluated');
});

test('failure analysis API requires confirmation before defect promotion', async () => {
  const project = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '故障分析 API 项目', createWorkspace: false }) })).json();
  const projectId = project.project.id;
  const current = store.getProject(projectId);
  current.testruns.push({ id: 'run_failure_api', projectId, status: 'failed', mode: 'local', resultTrust: 'controlled-local' });
  const invalidAnalysis = await fetch(`${base}/api/projects/${projectId}/test-runs/run_failure_api/failure-analysis`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ summary: '提交失败', unexpected: '不应保存' }) });
  assert.equal(invalidAnalysis.status, 400);
  const analysisResponse = await fetch(`${base}/api/projects/${projectId}/test-runs/run_failure_api/failure-analysis`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ summary: '提交失败', rootCause: '接口错误', category: 'product', confidence: 0.9, decision: 'candidate', failureStep: '提交', errorSummary: 'HTTP 500', historicalDefectIds: ['def-old'] }) });
  assert.equal(analysisResponse.status, 201);
  const analysis = (await analysisResponse.json()).analysis;
  assert.equal(analysis.confidence, 0.9);
  assert.equal(analysis.decision, 'candidate');
  assert.deepEqual(analysis.historicalDefectIds, ['def-old']);
  const rejected = await fetch(`${base}/api/projects/${projectId}/failure-analyses/${analysis.id}/promote-defect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1, confirmed: false }) });
  assert.equal(rejected.status, 400);
  const promoted = await fetch(`${base}/api/projects/${projectId}/failure-analyses/${analysis.id}/promote-defect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 1, confirmed: true, actor: 'tester' }) });
  assert.equal(promoted.status, 201);
  assert.equal((await promoted.json()).defect.status, 'open');
  const duplicate = await fetch(`${base}/api/projects/${projectId}/failure-analyses/${analysis.id}/promote-defect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: 2, confirmed: true, actor: 'tester' }) });
  assert.equal(duplicate.status, 409);
});

test('failure analysis API accepts the documented plural run route', async () => {
  const project = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '复数故障分析 API 项目', createWorkspace: false }) })).json();
  const projectId = project.project.id;
  store.getProject(projectId).testruns.push({ id: 'run_failure_plural', projectId, status: 'failed', mode: 'local', resultTrust: 'controlled-local' });

  const response = await fetch(`${base}/api/projects/${projectId}/test-runs/run_failure_plural/failure-analyses`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ summary: '复数路由故障' }) });

  assert.equal(response.status, 201);
  assert.equal((await response.json()).analysis.summary, '复数路由故障');
});

test('evidence API finalizes, lists, downloads, and rejects tampered files', async () => {
  const project = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '证据 API 项目', createWorkspace: false }) })).json();
  const projectId = project.project.id;
  const current = store.getProject(projectId);
  const staging = path.join(dataDir, 'artifacts', projectId, 'run_evidence.staging');
  fs.mkdirSync(staging, { recursive: true });
  fs.writeFileSync(path.join(staging, 'process.log'), 'passed');
  fs.writeFileSync(path.join(staging, 'trace.zip'), 'trace');
  current.testruns.push({
    id: 'run_evidence',
    projectId,
    revision: 1,
    status: 'passed',
    mode: 'local',
    resultTrust: 'controlled-local',
    provenance: { sourceDigests: ['source-1'], commit: 'abc123', testPlanVersion: 2, regressionSetVersion: 1, profileId: 'profile-1', profileVersion: 1 },
    artifactDir: staging,
  });
  const missingRevision = await fetch(`${base}/api/projects/${projectId}/test-runs/run_evidence/evidence/finalize`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(missingRevision.status, 409);
  const finalized = await fetch(`${base}/api/projects/${projectId}/test-runs/run_evidence/evidence/finalize`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRunRevision: 1 }) });
  assert.equal(finalized.status, 201);
  const evidence = (await finalized.json()).evidence;
  assert.equal('root' in evidence, false);
  assert.equal(evidence.integrity, 'verified');
  assert.match(evidence.manifestHash, /^[a-f0-9]{64}$/);
  assert.equal(evidence.items.find((item) => item.relativePath === 'process.log').type, 'log');
  assert.equal(evidence.items.find((item) => item.relativePath === 'process.log').mimeType, 'text/plain');
  assert.deepEqual(evidence.provenance, { sourceDigests: ['source-1'], commit: 'abc123', testPlanVersion: 2, regressionSetVersion: 1, profileId: 'profile-1', profileVersion: 1 });
  assert.equal(evidence.commit, 'abc123');
  const listed = await fetch(`${base}/api/projects/${projectId}/evidence`);
  assert.equal((await listed.json()).evidence[0].id, evidence.id);
  const perRun = await fetch(`${base}/api/projects/${projectId}/test-runs/run_evidence/evidence`);
  assert.equal(perRun.status, 200);
  assert.equal((await perRun.json()).evidence[0].id, evidence.id);
  const legacyDownload = await fetch(`${base}/api/projects/${projectId}/evidence/${evidence.id}/download?path=process.log`);
  assert.equal(legacyDownload.status, 404);
  const itemDownload = await fetch(`${base}/api/projects/${projectId}/evidence/${evidence.id}/items/${evidence.items[0].id}/download`);
  assert.equal(itemDownload.status, 200);
  assert.equal(itemDownload.headers.get('content-type'), 'text/plain');
  assert.match(itemDownload.headers.get('content-disposition'), /^inline/);
  assert.ok(['passed', 'trace'].includes(await itemDownload.text()));
  const traceItem = evidence.items.find((item) => item.relativePath === 'trace.zip');
  const traceDownload = await fetch(`${base}/api/projects/${projectId}/evidence/${evidence.id}/items/${traceItem.id}/download`);
  assert.equal(traceDownload.headers.get('content-type'), 'application/zip');
  assert.match(traceDownload.headers.get('content-disposition'), /^attachment/);
  const repeated = await fetch(`${base}/api/projects/${projectId}/test-runs/run_evidence/evidence/finalize`, { method: 'POST' });
  assert.equal(repeated.status, 200);
  const processItem = evidence.items.find((item) => item.relativePath === 'process.log');
  fs.appendFileSync(path.join(dataDir, 'artifacts', projectId, 'evidence', evidence.id, 'process.log'), 'changed');
  const tampered = await fetch(`${base}/api/projects/${projectId}/evidence/${evidence.id}/items/${processItem.id}/download`);
  assert.equal(tampered.status, 409);
});

test('POST comparison accepts the documented otherRunId body', async () => {
  const created = await (await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '运行对比 API 项目', createWorkspace: false }) })).json();
  const projectId = created.project.id;
  const project = store.getProject(projectId);
  project.testruns.push(
    { id: 'run_compare_before', projectId, status: 'passed', testPlanId: 'plan-compare', cases: [{ id: 'tc-compare', status: 'failed' }] },
    { id: 'run_compare_after', projectId, status: 'passed', testPlanId: 'plan-compare', cases: [{ id: 'tc-compare', status: 'passed' }] },
  );

  const response = await fetch(`${base}/api/projects/${projectId}/test-runs/run_compare_after/compare`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ otherRunId: 'run_compare_before' }) });

  assert.equal(response.status, 200);
  assert.equal((await response.json()).comparison.changedCases[0].classification, 'fixed');
});

test('skills API returns localized website categories and concise metadata', async () => {
  const response = await fetch(`${base}/api/skills?lang=zh`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.lang, 'zh');
  assert.equal(payload.skills.length, fixtureSkills.length);
  assert.deepEqual(payload.categories.map((category) => category.id), ['type', 'workflow', 'plus']);
  assert.equal(payload.skills[0].categoryId, 'type');
  assert.equal(payload.skills.find((skill) => skill.name === 'requirements-analysis').name, 'requirements-analysis');
  assert.equal(payload.skills.find((skill) => skill.name === 'requirements-analysis').title, '需求分析');
  assert.equal(payload.skills.find((skill) => skill.name === 'requirements-analysis').description, '输入需求文档或用户故事，输出信息缺口、业务规则、风险和测试范围。');
  assert.match(payload.skills.find((skill) => skill.name === 'requirements-analysis').siteUrl, /inaodeng\.com\/zh-cn\/qaskills/);
  assert.ok(payload.skills.some((skill) => skill.name === 'api-test-bruno'));
  assert.equal(payload.skills.find((skill) => skill.name === 'skill-creator').categoryId, 'plus');
});

test('skills API localizes card descriptions by language', async () => {
  const response = await fetch(`${base}/api/skills?lang=en`);
  const payload = await response.json();
  const skill = payload.skills.find((item) => item.name === 'requirements-analysis');
  assert.equal(skill.title, 'Requirements Analysis');
  assert.equal(skill.description, 'Turn requirements into gaps, business rules, risks, and test scope.');
  assert.match(skill.siteUrl, /inaodeng\.com\/en\/qaskills/);
});

test('skills API rejects unsupported language', async () => {
  const response = await fetch(`${base}/api/skills?lang=fr`);
  assert.equal(response.status, 400);
});

test('skills API reports whether a Skill is installed in the DSH directory', async () => {
  const before = await (await fetch(`${base}/api/skills?lang=zh`)).json();
  assert.equal(before.skills.find((skill) => skill.name === 'requirements-analysis').installed, false);
  fs.mkdirSync(path.join(skillsDir, 'requirements-analysis'), { recursive: true });
  fs.writeFileSync(path.join(skillsDir, 'requirements-analysis', 'SKILL.md'), '# 需求分析（中文版）\n');
  const after = await (await fetch(`${base}/api/skills?lang=zh`)).json();
  assert.equal(after.skills.find((skill) => skill.name === 'requirements-analysis').installed, true);
});

test('skills install API skips an existing DSH Skill instead of replacing it', async () => {
  const body = JSON.stringify({ lang: 'zh', name: 'test-case-writing' });
  const first = await fetch(`${base}/api/skills/install`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  assert.equal(first.status, 200);
  assert.equal((await first.json()).alreadyInstalled, false);
  const installedFile = path.join(skillsDir, 'test-case-writing', 'SKILL.md');
  fs.writeFileSync(installedFile, 'keep existing content');

  const repeated = await fetch(`${base}/api/skills/install`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  assert.equal(repeated.status, 200);
  assert.equal((await repeated.json()).alreadyInstalled, true);
  assert.equal(fs.readFileSync(installedFile, 'utf8'), 'keep existing content');
});

test('skills API uninstalls a Skill from the DSH directory', async () => {
  const skillDir = path.join(skillsDir, 'local-only-api-skill');
  fs.mkdirSync(skillDir, { recursive: true });
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '# Local-only API skill\n');
  const listed = await (await fetch(`${base}/api/skills?lang=zh`)).json();
  assert.equal(listed.skills.find((skill) => skill.name === 'local-only-api-skill').installedOnly, true);
  const response = await fetch(`${base}/api/skills/local-only-api-skill`, { method: 'DELETE' });
  assert.equal(response.status, 200);
  assert.equal(fs.existsSync(skillDir), false);
});

test('quality insights API is read-only on query and enforces audited decisions', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'Quality insights API 项目', createWorkspace: false }),
  })).json();
  const projectId = created.project.id;
  const project = store.getProject(projectId);
  project.requirements = [{ id: 'req_quality_insight_api', statement: '', acceptance: '', links: [] }];
  project.gates = [{ id: 'gate_quality_insight_api', kind: 'approval', status: 'pending', title: '审批门禁' }];
  store.flush();
  events.length = 0;
  const dataPath = path.join(dataDir, 'data.json');
  const beforeQueryMtime = fs.statSync(dataPath).mtimeMs;

  const query = await fetch(`${base}/api/projects/${projectId}/quality-insights`);
  assert.equal(query.status, 200);
  const queryPayload = await query.json();
  assert.equal(queryPayload.ok, true);
  assert.equal(queryPayload.ruleVersion, 'quality-insight-rules-v1');
  assert.match(queryPayload.inputDigest, /^[a-f0-9]{64}$/);
  assert.match(queryPayload.generatedAt, /^\d{4}-\d{2}-\d{2}T/);
  const insight = queryPayload.insights.find((item) => item.kind === 'requirement_gap');
  assert.ok(insight);
  assert.equal(insight.status, 'open');
  assert.equal(insight.revision, 0);
  assert.deepEqual(store.getProject(projectId).qualityInsightDecisions, []);
  assert.equal(fs.statSync(dataPath).mtimeMs, beforeQueryMtime);

  const unknownField = await fetch(`${base}/api/projects/${projectId}/quality-insights/${insight.id}/resolve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 0, scopeDigest: insight.scopeDigest, actorLabel: 'QA', ignored: true }),
  });
  assert.equal(unknownField.status, 400);

  const missingProject = await fetch(`${base}/api/projects/missing-quality-insight/quality-insights`);
  assert.equal(missingProject.status, 404);

  const missingInsight = await fetch(`${base}/api/projects/${projectId}/quality-insights/missing-insight/resolve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 0, scopeDigest: insight.scopeDigest, actorLabel: 'QA' }),
  });
  assert.equal(missingInsight.status, 404);
  assert.equal((await missingInsight.json()).code, 'QUALITY_INSIGHT_NOT_FOUND');

  const staleScope = await fetch(`${base}/api/projects/${projectId}/quality-insights/${insight.id}/resolve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 0, scopeDigest: 'stale-scope', actorLabel: 'QA' }),
  });
  assert.equal(staleScope.status, 409);
  assert.equal((await staleScope.json()).code, 'QUALITY_INSIGHT_STALE');

  const invalidScope = await fetch(`${base}/api/projects/${projectId}/quality-insights/${insight.id}/resolve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 0, scopeDigest: {}, actorLabel: 'QA' }),
  });
  assert.equal(invalidScope.status, 400);

  const invalidActor = await fetch(`${base}/api/projects/${projectId}/quality-insights/${insight.id}/resolve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 0, scopeDigest: insight.scopeDigest, actorLabel: {} }),
  });
  assert.equal(invalidActor.status, 400);

  const staleRevision = await fetch(`${base}/api/projects/${projectId}/quality-insights/${insight.id}/resolve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 1, scopeDigest: insight.scopeDigest, actorLabel: 'QA' }),
  });
  assert.equal(staleRevision.status, 409);
  assert.equal((await staleRevision.json()).code, 'QUALITY_REVISION_CONFLICT');

  const primaryBefore = structuredClone({
    gates: project.gates,
    evidenceBundles: project.evidenceBundles,
    regressionSets: project.regressionSets,
    defects: project.defects,
  });
  const resolved = await fetch(`${base}/api/projects/${projectId}/quality-insights/${insight.id}/resolve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 0, scopeDigest: insight.scopeDigest, actorLabel: '张测试' }),
  });
  assert.equal(resolved.status, 200);
  const resolvedPayload = await resolved.json();
  assert.equal(resolvedPayload.ok, true);
  assert.equal(resolvedPayload.insight.status, 'resolved');
  assert.equal(resolvedPayload.insight.revision, 1);
  assert.equal(resolvedPayload.decision.status, 'resolved');
  assert.deepEqual({
    gates: store.getProject(projectId).gates,
    evidenceBundles: store.getProject(projectId).evidenceBundles,
    regressionSets: store.getProject(projectId).regressionSets,
    defects: store.getProject(projectId).defects,
  }, primaryBefore);

  const insightEvent = events.filter((event) => event.type === 'quality.insight.updated').at(-1);
  assert.deepEqual(insightEvent, {
    type: 'quality.insight.updated',
    payload: {
      projectId,
      insightId: insight.id,
      status: 'resolved',
      revision: 1,
      inputDigest: resolvedPayload.insight.inputDigest,
      scopeDigest: insight.scopeDigest,
      updatedAt: resolvedPayload.decision.updatedAt,
    },
  });

  const successAudit = store.getProject(projectId).qualityAudit.at(-1);
  assert.deepEqual({
    entityType: successAudit.entityType,
    entityId: successAudit.entityId,
    action: successAudit.action,
    source: successAudit.source,
    actorLabel: successAudit.actorLabel,
    fromRevision: successAudit.fromRevision,
    toRevision: successAudit.toRevision,
    result: successAudit.result,
    errorCode: successAudit.errorCode,
    reason: successAudit.reason,
    inputDigest: successAudit.inputDigest,
    scopeDigest: successAudit.scopeDigest,
  }, {
    entityType: 'quality-insight',
    entityId: insight.id,
    action: 'resolve',
    source: 'http',
    actorLabel: '张测试',
    fromRevision: 0,
    toRevision: 1,
    result: 'success',
    errorCode: '',
    reason: '',
    inputDigest: resolvedPayload.insight.inputDigest,
    scopeDigest: insight.scopeDigest,
  });
  assert.doesNotMatch(JSON.stringify(successAudit), /snapshot|rawLog|日志正文/);

  const repeated = await fetch(`${base}/api/projects/${projectId}/quality-insights/${insight.id}/resolve`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 1, scopeDigest: insight.scopeDigest, actorLabel: 'QA' }),
  });
  assert.equal(repeated.status, 409);
  assert.equal((await repeated.json()).code, 'QUALITY_INSIGHT_ALREADY_DECIDED');
  const rejectedAudit = store.getProject(projectId).qualityAudit.at(-1);
  assert.equal(rejectedAudit.result, 'rejected');
  assert.equal(rejectedAudit.errorCode, 'QUALITY_INSIGHT_ALREADY_DECIDED');
  assert.doesNotMatch(JSON.stringify(rejectedAudit), /snapshot|rawLog|日志正文/);
});

test('quality insights ignore API requires a reason and returns the merged ignored state', async () => {
  const created = await (await fetch(`${base}/api/projects`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'Quality insights ignore API 项目', createWorkspace: false }),
  })).json();
  const projectId = created.project.id;
  const project = store.getProject(projectId);
  project.requirements = [{ id: 'req_quality_ignore_api', statement: '', acceptance: '', links: [] }];
  store.flush();
  const queryPayload = await (await fetch(`${base}/api/projects/${projectId}/quality-insights`)).json();
  const insight = queryPayload.insights.find((item) => item.kind === 'requirement_gap');
  assert.ok(insight);

  const missingReason = await fetch(`${base}/api/projects/${projectId}/quality-insights/${insight.id}/ignore`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 0, scopeDigest: insight.scopeDigest, actorLabel: 'QA', reason: ' ' }),
  });
  assert.equal(missingReason.status, 400);

  const invalidReason = await fetch(`${base}/api/projects/${projectId}/quality-insights/${insight.id}/ignore`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 0, scopeDigest: insight.scopeDigest, actorLabel: 'QA', reason: {} }),
  });
  assert.equal(invalidReason.status, 400);

  const ignored = await fetch(`${base}/api/projects/${projectId}/quality-insights/${insight.id}/ignore`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: 0, scopeDigest: insight.scopeDigest, actorLabel: 'QA', reason: '范围外风险' }),
  });
  assert.equal(ignored.status, 200);
  const payload = await ignored.json();
  assert.equal(payload.insight.status, 'ignored');
  assert.equal(payload.decision.reason, '范围外风险');
  assert.equal(store.getProject(projectId).qualityInsightDecisions.length, 1);
});

test('static assets are revalidated so plugin updates are visible after reload', async () => {
  for (const pathname of ['/', '/app.js', '/i18n.js', '/v6.css']) {
    const response = await fetch(`${base}${pathname}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-cache');
    await response.arrayBuffer();
  }
});
