import { test, expect } from '../support/e2e-test.js';
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

test('项目详情可以预览并执行本地测试', async ({ page }) => {
  const projectTitle = `执行工作台项目-${Date.now()}`;
  await page.goto('/');
  await page.locator('#btn-topbar-new').click();
  await page.locator('#nc-title').fill(projectTitle);
  const projectCreated = page.waitForResponse((response) => response.url().endsWith('/api/projects') && response.request().method() === 'POST');
  await page.getByRole('button', { name: '创建项目' }).click();
  const { project } = await (await projectCreated).json();
  const workspacePath = project.workspacePath;
  expect(workspacePath).toBeTruthy();
  const fixturePath = join(workspacePath, 'test/fixtures/runner/pass.fixture.mjs');
  await mkdir(dirname(fixturePath), { recursive: true });
  await copyFile(resolve('test/fixtures/runner/pass.fixture.mjs'), fixturePath);
  await page.getByRole('button', { name: '项目看板' }).click();
  await page.locator('.card').filter({ hasText: projectTitle }).click();
  await page.locator('#project-detail-tabs button[data-detail-tab="qualityTasks"]').click();
  await expect(page.getByRole('button', { name: '新建执行配置' })).toBeVisible();
  await page.getByRole('button', { name: '新建执行配置' }).click();
  await page.getByLabel('执行器').selectOption('node-test');
  const profileResponse = page.waitForResponse((response) => (
    response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/execution-profiles')
  ));
  await page.getByRole('button', { name: '保存配置' }).click();
  expect((await profileResponse).status()).toBe(201);
  await expect(page.locator('#project-detail-body .execution-card .li-title').filter({ hasText: /unit · v1/ })).toBeVisible({ timeout: 10_000 });
});

test('plan workbench records a reviewed version and runs it without touching the Store', async ({ page }) => {
  const projectTitle = `计划工作台项目-${Date.now()}`;
  await page.goto('/');
  await page.locator('#btn-topbar-new').click();
  await page.locator('#nc-title').fill(projectTitle);
  const projectCreated = page.waitForResponse((response) => response.url().endsWith('/api/projects') && response.request().method() === 'POST');
  await page.getByRole('button', { name: '创建项目' }).click();
  const { project } = await (await projectCreated).json();
  const fixtureRelative = 'test/fixtures/runner/pass.fixture.mjs';
  const fixturePath = join(project.workspacePath, fixtureRelative);
  await mkdir(dirname(fixturePath), { recursive: true });
  await copyFile(resolve('test/fixtures/runner/pass.fixture.mjs'), fixturePath);
  await page.getByRole('button', { name: '项目看板' }).click();
  await page.locator('.card').filter({ hasText: projectTitle }).click();
  await page.locator('#project-detail-tabs button[data-detail-tab="qualityTasks"]').click();
  await page.locator('#qt-add').click();
  await page.locator('#qt-title').fill('计划工作台 E2E 任务');
  const taskResponse = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/quality-tasks') && response.request().method() === 'POST');
  await page.locator('#qt-ok').click();
  const { task } = await (await taskResponse).json();
  const workbench = page.locator('#plan-workbench');
  await expect(workbench).toBeVisible();

  const firstTitle = `支付失败重试 ${Date.now()}`;
  await workbench.locator('[data-plan-new-case]').click();
  await page.locator('#pn-title').fill(firstTitle);
  await page.locator('#pn-target').fill(fixtureRelative);
  await page.locator('#pn-preconditions').fill('用户已登录');
  await page.locator('#pn-steps').fill('提交订单，模拟支付失败，再次支付');
  await page.locator('#pn-expected').fill('订单只创建一次，支付最终成功');
  const caseResponse = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/testcases') && response.request().method() === 'POST');
  await page.locator('#plan-new-case-form button[type="submit"]').click();
  expect((await caseResponse).status()).toBe(201);
  const firstOption = workbench.locator('.plan-case-option').filter({ hasText: firstTitle });
  await expect(firstOption).toBeVisible();
  await firstOption.locator('input[type="checkbox"]').check();
  const planResponse = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/test-plans') && response.request().method() === 'POST');
  await workbench.locator('[data-plan-scope-form] button[type="submit"]').click();
  expect((await planResponse).status()).toBe(201);
  const firstRow = workbench.locator('.plan-case-row').filter({ hasText: firstTitle });
  await expect(firstRow).toBeVisible();
  await expect(workbench.locator('.plan-review-row')).toContainText('v1');

  await firstRow.locator('[data-plan-edit-case]').click();
  await page.locator('#pc-title').fill(`${firstTitle}（修订）`);
  await page.locator('#pc-steps').fill('提交订单，模拟支付失败，检查重试幂等');
  const patchResponse = page.waitForResponse((response) => /\/testcases\/[^/]+$/.test(new URL(response.url()).pathname) && response.request().method() === 'PATCH');
  await page.locator('#plan-case-edit-form button[type="submit"]').click();
  expect((await patchResponse).status()).toBe(200);
  const revisedTitle = `${firstTitle}（修订）`;
  const revisedRow = workbench.locator('.plan-case-row').filter({ hasText: revisedTitle });
  await expect(revisedRow).toContainText('v2');

  await revisedRow.locator('[data-plan-manual-case]').click();
  await page.locator('#pm-result').selectOption('failed');
  await page.locator('#pm-actor').fill('E2E 测试员');
  await page.locator('#pm-note').fill('重试后出现重复订单');
  await page.locator('#pm-attest').check();
  const manualResponse = page.waitForResponse((response) => response.url().includes('/manual-executions') && response.request().method() === 'POST');
  await page.locator('#plan-manual-form button[type="submit"]').click();
  expect((await manualResponse).status()).toBe(201);
  const manualRow = workbench.locator('.plan-manual-row').filter({ hasText: revisedTitle });
  await expect(manualRow).toBeVisible();
  await expect(manualRow).toContainText('失败');

  await workbench.locator('[data-plan-review]').click();
  await page.getByLabel('评审人').fill('E2E 评审人');
  const firstReview = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/review') && response.request().method() === 'POST');
  await page.locator('[data-input-ok]').click();
  expect((await firstReview).status()).toBe(200);
  await expect(workbench.locator('[data-plan-review]')).toHaveCount(0);
  await expect(workbench).toContainText('已评审');

  await page.locator('#ep-add').click();
  await page.locator('#ep-name').fill('e2e-plan');
  await page.locator('#ep-targets').fill(fixtureRelative);
  const profileResponse = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/execution-profiles') && response.request().method() === 'POST');
  await page.getByRole('button', { name: '保存配置', exact: true }).click();
  expect((await profileResponse).status()).toBe(201);
  await expect(workbench.locator('#plan-profile-select')).toBeEnabled();

  const secondTitle = `支付回调验签 ${Date.now()}`;
  await workbench.locator('[data-plan-new-case]').click();
  await page.locator('#pn-title').fill(secondTitle);
  await page.locator('#pn-target').fill(fixtureRelative);
  await page.locator('#pn-expected').fill('验签失败拒绝回调并告警');
  await page.locator('#plan-new-case-form button[type="submit"]').click();
  const secondOption = workbench.locator('.plan-case-option').filter({ hasText: secondTitle });
  await expect(secondOption).toBeVisible();
  await secondOption.locator('input[type="checkbox"]').check();
  const versionResponse = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/versions') && response.request().method() === 'POST');
  await workbench.locator('[data-plan-scope-form] button[type="submit"]').click();
  expect((await versionResponse).status()).toBe(201);
  await expect(workbench.locator('.plan-review-row')).toContainText('v2');
  await expect(workbench.locator('.plan-case-row').filter({ hasText: secondTitle })).toBeVisible();

  await workbench.locator('[data-plan-review]').click();
  await page.getByLabel('评审人').fill('E2E 评审人');
  const secondReview = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/review') && response.request().method() === 'POST');
  await page.locator('[data-input-ok]').click();
  expect((await secondReview).status()).toBe(200);
  await expect(workbench.locator('[data-plan-review]')).toHaveCount(0);
  await workbench.locator('#plan-profile-select').selectOption({ label: 'e2e-plan · v1' });
  const previewResponse = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/run-preview') && response.request().method() === 'POST');
  await workbench.locator('[data-plan-run-preview]').click();
  expect((await previewResponse).status()).toBe(200);
  const preview = workbench.locator('#plan-run-preview');
  await expect(preview).toBeVisible();
  await expect(preview).toContainText('可运行');
  const runResponse = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/runs') && response.request().method() === 'POST');
  await preview.locator('[data-plan-run-start]').click();
  expect((await runResponse).status()).toBe(202);
  const detail = await (await page.request.get(`/api/projects/${project.id}`)).json();
  const plan = detail.project.testPlans.find((item) => item.qualityTaskId === task.id && item.version === 2);
  expect(plan).toBeTruthy();
  await expect.poll(async () => {
    const current = await (await page.request.get(`/api/projects/${project.id}`)).json();
    return current.project.testruns.find((run) => run.provenance?.planId === plan.id)?.status;
  }, { timeout: 30_000 }).toBe('passed');
});
