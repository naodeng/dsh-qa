import { test, expect } from '../support/e2e-test.js';

function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function action(id, { priority = 'medium', status = 'needs_action', dueAt = null } = {}) {
  return {
    id,
    projectId: `project-${id}`,
    projectTitle: id,
    entityId: id,
    sourceType: 'gate',
    sourceId: id,
    kind: 'gate_approval',
    priority,
    status,
    actionRequired: true,
    titleKey: 'action.gateApproval.title',
    reasonCode: 'gate_approval',
    reasonArgs: { title: id },
    dueAt,
    target: { view: 'project-detail', tab: 'gates', entityId: id },
  };
}

test('command shortcut leaves an open create form and its draft intact', async ({ page }) => {
  await page.goto('/');
  await page.locator('#btn-topbar-new').click();
  await page.locator('#nc-title').fill('保留的项目草稿');
  await page.keyboard.press('Control+k');

  await expect(page.locator('#new-project-modal')).toBeVisible();
  await expect(page.locator('#nc-title')).toHaveValue('保留的项目草稿');
  await expect(page.locator('#cmd-palette')).toHaveCount(0);
});

test('installed skills remain available in the installed filter when catalogs are offline', async ({ page }) => {
  await page.route('**/api/skills?*', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      ok: true,
      catalogUnavailable: true,
      websiteUnavailable: true,
      repositoryUnavailable: true,
      categories: [{ id: 'dsh-installed', zh: 'DSH 已安装', en: 'Installed in DSH' }],
      skills: [{
        name: 'local-only-skill', title: '本地已安装技能', description: '来自 DSH 的本地安装项。',
        categoryId: 'dsh-installed', category: 'DSH 已安装', lang: 'zh', installed: true,
        installedOnly: true, availableInRepository: null, siteUrl: '#',
      }],
    }),
  }));
  await page.goto('/');
  await page.locator('[data-view="skills"]').click();
  await page.locator('[data-skill-filter="installed"]').click();

  await expect(page.locator('[data-skill-filter="installed"]')).toContainText('1');
  await expect(page.locator('.skill-card code')).toHaveText('local-only-skill');
});

test('overdue filter includes only real overdue items and blocked items', async ({ page }) => {
  await page.route('**/api/action-queue?limit=50', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, generatedAt: new Date().toISOString(), items: [
      action('high-priority-future', { priority: 'high', dueAt: localDate(8) }),
      action('medium-priority-overdue', { priority: 'medium', dueAt: localDate(-3) }),
      action('blocked-without-deadline', { priority: 'medium', status: 'blocked' }),
      action('medium-priority-no-deadline'),
    ] }),
  }));
  await page.goto('/');
  await page.locator('[data-action-filter="overdue"]').click();

  const ids = await page.locator('#dashboard-reminders [data-action-id]').evaluateAll((nodes) => nodes.map((node) => node.dataset.actionId).sort());
  expect(ids).toEqual(['blocked-without-deadline', 'medium-priority-overdue']);
});

test('API date-only action deadlines use the browser local calendar date', async ({ browser }) => {
  const baseURL = test.info().project.use.baseURL;
  const context = await browser.newContext({ baseURL, timezoneId: 'America/Los_Angeles' });
  try {
    const page = await context.newPage();
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
    await page.route('**/api/action-queue?limit=50', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, generatedAt: new Date().toISOString(), items: [action('local-today', { dueAt: `${today}T00:00:00.000Z` })] }),
    }));
    await page.goto('/');
    await expect(page.locator('#dashboard-reminders')).toContainText('今天到期');
  } finally {
    await context.close();
  }
});

test('risk inspector names the closest overdue milestone regardless of stored order', async ({ page, request }) => {
  const title = `里程碑顺序-${Date.now()}`;
  const project = (await (await request.post('/api/projects', { data: { title, createWorkspace: false } })).json()).project;
  await page.route(`**/api/projects/${project.id}`, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const response = await route.fetch();
    const payload = await response.json();
    payload.project.milestones = [
      { id: 'older-overdue', title: '较早逾期节点', kind: 'release', dueDate: localDate(-30), done: false },
      { id: 'closer-overdue', title: '最近逾期节点', kind: 'review', dueDate: localDate(-1), done: false },
    ];
    await route.fulfill({ response, json: payload });
  });
  await page.goto('/');
  await page.getByRole('button', { name: '项目看板' }).click();
  await page.locator('.card').filter({ hasText: title }).click();

  await expect(page.locator('#project-inspector')).toContainText('最近逾期节点');
});

test('English mode localizes the skip link and mobile navigation landmark', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('dsh-qa-lang', 'en'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await expect(page.locator('.skip-link')).toHaveText('Skip to main content');
  await expect(page.locator('#mobile-nav')).toHaveAttribute('aria-label', 'Mobile navigation');
});

test('inspector links are keyboard reachable and route to the valid detail section', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const title = `检查器键盘入口-${Date.now()}`;
  const project = (await (await request.post('/api/projects', { data: { title, createWorkspace: false } })).json()).project;
  await page.route(`**/api/projects/${project.id}`, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const response = await route.fetch();
    const payload = await response.json();
    payload.project.qualityTasks = [{ id: 'inspector-task', title: '验签任务', stage: 'intake', risks: [{ id: 'inspector-risk', title: '回调验签风险', severity: 'high', assessmentStatus: 'confirmed', dispositionStatus: 'open' }] }];
    payload.project.defects = [{ id: 'inspector-defect', title: '回调错误码缺陷', severity: 'major', status: 'open' }];
    payload.project.evidenceBundles = [{ id: 'inspector-evidence', state: 'ready', integrity: 'verified', items: [] }];
    await route.fulfill({ response, json: payload });
  });
  await page.goto('/');
  await page.getByRole('button', { name: '项目看板' }).click();
  await page.locator('.card').filter({ hasText: title }).click();
  await page.locator('[data-detail-tab="defectsRisks"]').click();

  const riskButton = page.locator('[data-quality-risk-id="inspector-risk"] [data-inspector-open="risk"]');
  await riskButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#project-inspector')).toContainText('回调验签风险');
  await page.getByRole('button', { name: '打开缺陷与风险' }).click();
  await expect(page.locator('[data-detail-tab="defectsRisks"]')).toHaveClass(/active/);

  const defectButton = page.locator('[data-defect-id="inspector-defect"] [data-inspector-open="defect"]');
  await defectButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#project-inspector')).toContainText('回调错误码缺陷');

  await page.locator('[data-detail-tab="delivery"]').click();
  const evidenceButton = page.locator('[data-evidence-bundle-id="inspector-evidence"] [data-inspector-open="evidence"]');
  await evidenceButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#project-inspector')).toContainText('inspector-evidence');
});

test('gate rejection confirmation does not promise an automatic workflow block', async ({ page, request }) => {
  const title = `门禁驳回说明-${Date.now()}`;
  const project = (await (await request.post('/api/projects', { data: { title, createWorkspace: false } })).json()).project;
  await page.route(`**/api/projects/${project.id}`, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const response = await route.fetch();
    const payload = await response.json();
    payload.project.gates = [{ id: 'rejection-copy-gate', kind: 'approval', status: 'pending', title: '安全评审', checks: [] }];
    await route.fulfill({ response, json: payload });
  });
  await page.goto('/');
  await page.getByRole('button', { name: '项目看板' }).click();
  await page.locator('.card').filter({ hasText: title }).click();
  await page.locator('[data-detail-tab="delivery"]').click();
  const gate = page.locator('[data-gate-id="rejection-copy-gate"]');
  await gate.locator('[data-decision-note]').fill('需要补充用例');
  await gate.getByRole('button', { name: '驳回' }).click();

  await expect(page.locator('#modal-root .modal')).toContainText('驳回只记录决定，不会自动阻止阶段流转');
});

test('calendar events open project details and return to the calendar', async ({ page, request }) => {
  const title = `日历事件详情-${Date.now()}`;
  const project = (await (await request.post('/api/projects', { data: { title, createWorkspace: false } })).json()).project;
  const event = await request.post(`/api/projects/${project.id}/schedule`, { data: { type: 'event', title: '支付联调评审', date: localDate(), kind: 'meeting' } });
  expect(event.ok()).toBe(true);
  await page.goto('/');
  await page.locator('[data-view="calendar"]').click();
  await page.locator(`.day-event[data-project-id="${project.id}"]`).click();

  await expect(page.locator('#view-project-detail')).toBeVisible();
  await expect(page.locator('#project-detail-project-title')).toHaveText(title);
  await page.getByRole('button', { name: /返回日历排期/ }).click();
  await expect(page.locator('[data-view="calendar"]')).toHaveAttribute('aria-current', 'page');
});

test('reselecting the active dashboard chat context does not reload its project', async ({ page, request }) => {
  const title = `相同对话上下文-${Date.now()}`;
  const project = (await (await request.post('/api/projects', { data: { title, createWorkspace: false } })).json()).project;
  let projectReads = 0;
  await page.route(`**/api/projects/${project.id}`, async (route) => {
    if (route.request().method() === 'GET') projectReads += 1;
    await route.continue();
  });
  await page.goto('/');
  await page.locator('[data-view="assistant"]:visible').click();
  await page.locator('#case-list .case-item').filter({ hasText: title }).click();
  await expect(page.locator('#chat-head-title')).toHaveText(title);
  await page.locator('[data-view="dashboard"]:visible').click();
  await expect(page.locator('#dashboard-context-label')).toContainText(title);
  const readsBeforeReselect = projectReads;
  await page.locator(`#dashboard-cases [data-project-id="${project.id}"] [data-project-context]`).click();
  await page.waitForTimeout(200);

  expect(projectReads).toBe(readsBeforeReselect);
});
