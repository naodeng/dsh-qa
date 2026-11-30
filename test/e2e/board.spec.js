import { test, expect, openProjectActions } from '../support/e2e-test.js';

test.describe('项目看板页', () => {
  test('看板页可以访问并显示看板', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '项目看板' }).click();
    await expect(page.locator('#view-board')).toBeVisible();
    await expect(page.locator('#board')).toBeVisible();
  });

  test('看板卡片的快速预览按钮可以打开并关闭抽屉', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '项目看板' }).click();
    await page.locator('.card').first().getByRole('button', { name: '快速预览' }).click();
    await expect(page.locator('#drawer')).toBeVisible();
    await expect(page.locator('#drawer-title')).not.toHaveText('');
    await page.locator('#btn-close-drawer').click();
    await expect(page.locator('#drawer')).toBeHidden();
  });

  test('点击项目卡片主体直接进入完整详情页', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '项目看板' }).click();
    const card = page.locator('.card').first();
    await card.click();
    await expect(page.locator('#view-project-detail')).toBeVisible();
    await expect(page.locator('#project-detail-project-title')).not.toHaveText('');
    await expect(page.locator('#project-detail-tabs')).toBeVisible();
    await page.getByRole('button', { name: '返回项目看板' }).click();
    await card.getByRole('button', { name: '快速预览' }).click();
    await expect(page.locator('#drawer')).toBeVisible();
    await expect(page.locator('#drawer #tabs')).toBeHidden();
    await expect(page.locator('#drawer').getByRole('button', { name: '进入完整详情' })).toBeVisible();
  });

  test('项目详情实时刷新并可滚动到底部保存信息', async ({ page }) => {
    const title = `详情滚动回归项目-${Date.now()}`;
    const createdResponse = await page.request.post('/api/projects', { data: { title, createWorkspace: false } });
    expect(createdResponse.ok()).toBe(true);
    const { project } = await createdResponse.json();
    try {
      await page.goto('/');
      await page.getByRole('button', { name: '项目看板' }).click();
      await page.locator('.card').filter({ hasText: title }).click();
      await expect(page.locator('#project-detail-body')).toBeVisible();
      await openProjectActions(page);
      await page.getByRole('button', { name: '编辑项目' }).click();
      await expect(page.locator('#project-overview-extra')).toHaveAttribute('open', '');

      const updatedTitle = `${title}-已更新`;
      const updatedResponse = await page.request.patch(`/api/projects/${project.id}`, { data: { title: updatedTitle } });
      expect(updatedResponse.ok()).toBe(true);
      await expect(page.locator('#ov-title')).toHaveValue(updatedTitle);

      const detailView = page.locator('#view-project-detail');
      const canvasBounds = await page.locator('#main-content').boundingBox();
      const detailBounds = await page.locator('.project-detail-page').boundingBox();
      expect(detailBounds.x).toBeCloseTo(canvasBounds.x, 0);
      expect(detailBounds.width).toBeCloseTo(canvasBounds.width, 0);
      const overflow = await detailView.evaluate((element) => ({ scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
      expect(overflow.scrollHeight).toBeGreaterThan(overflow.clientHeight);
      await detailView.evaluate((element) => element.scrollTo({ top: element.scrollHeight, behavior: 'instant' }));
      await expect(page.locator('#ov-save')).toBeInViewport();

      await page.locator('#ov-title').fill(`${updatedTitle}-保存`);
      await page.locator('#ov-save').click();
      await expect(page.locator('.toast.ok')).toContainText('项目信息已保存');
    } finally {
      await page.request.delete(`/api/projects/${project.id}`);
    }
  });

  test('详情首次读取延迟时仍接收更新，迟到的旧响应不能覆盖新标题', async ({ page }) => {
    const eventsConnected = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/api/events') && response.status() === 200);
    await page.goto('/');
    await eventsConnected;
    const title = `详情并发更新回归-${Date.now()}`;
    const createdResponse = await page.request.post('/api/projects', { data: { title, createWorkspace: false } });
    expect(createdResponse.ok()).toBe(true);
    const { project } = await createdResponse.json();
    const staleResponse = await page.request.get(`/api/projects/${project.id}`);
    expect(staleResponse.ok()).toBe(true);
    const stalePayload = await staleResponse.json();
    let detailGets = 0;
    let releaseStaleResponse;
    let initialReadStarted;
    const initialRead = new Promise((resolve) => { initialReadStarted = resolve; });

    await page.route(`**/api/projects/${encodeURIComponent(project.id)}`, async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      detailGets += 1;
      if (detailGets === 1) {
        initialReadStarted();
        await new Promise((resolve) => { releaseStaleResponse = resolve; });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(stalePayload) });
      }
      return route.continue();
    });

    try {
      await page.getByRole('button', { name: '项目看板' }).click();
      await page.locator('.card').filter({ hasText: title }).click();
      await initialRead;

      const updatedTitle = `${title}-已更新`;
      const readsBeforeUpdate = detailGets;
      const updatedResponse = await page.request.patch(`/api/projects/${project.id}`, { data: { title: updatedTitle } });
      expect(updatedResponse.ok()).toBe(true);
      await expect.poll(() => detailGets).toBeGreaterThan(readsBeforeUpdate);
      await expect(page.locator('#ov-title')).toHaveValue(updatedTitle);

      releaseStaleResponse();
      await expect(page.locator('#ov-title')).toHaveValue(updatedTitle);
    } finally {
      releaseStaleResponse?.();
      await page.request.delete(`/api/projects/${project.id}`);
    }
  });

  test('项目操作使用工作台确认弹窗而不是浏览器地址提示', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '项目看板' }).click();
    await page.locator('.card').first().click();
    await expect(page.locator('#project-detail-body')).toBeVisible();
    await openProjectActions(page);
    await page.getByRole('button', { name: '编辑项目' }).click();

    await page.locator('#project-detail-body').getByRole('button', { name: '新建 DSH 对话', exact: true }).click();
    const modal = page.locator('#modal-root .modal');
    await expect(modal).toBeVisible();
    await expect(modal).toHaveRole('dialog');
    await expect(modal).toContainText('原对话不会删除');
    await expect(modal).not.toContainText('127.0.0.1');
    await modal.getByRole('button', { name: '取消', exact: true }).click();
    await expect(modal).toBeHidden();
  });
});

test('手机端看板可以滚动到最后一个阶段', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#mobile-nav [data-view-jump="board"]').click();
  const boardPage = page.locator('#view-board .board-page');
  await expect(boardPage).toBeVisible();
  const geometry = await boardPage.evaluate((element) => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    overflowY: getComputedStyle(element).overflowY,
  }));
  expect(geometry.overflowY).toBe('auto');
  expect(geometry.scrollHeight).toBeGreaterThan(geometry.clientHeight);
  await boardPage.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(page.locator('#view-board .col[data-col="closed"]')).toBeInViewport();
});

test('手机端快速预览保持可读，不同时展示抽屉内的侧边栏', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#mobile-nav [data-view-jump="board"]').click();
  await page.locator('.card').first().getByRole('button', { name: '快速预览' }).click();
  await expect(page.locator('#drawer')).toBeVisible();
  await expect(page.locator('#drawer .drawer-title')).toBeVisible();
  await expect(page.locator('#drawer .detail-sidebar')).toBeHidden();
  const layout = await page.locator('#drawer').evaluate((drawer) => {
    const title = drawer.querySelector('.drawer-title').getBoundingClientRect();
    const metrics = drawer.querySelector('.overview-metrics').getBoundingClientRect();
    return { drawerWidth: drawer.getBoundingClientRect().width, titleWidth: title.width, metricsWidth: metrics.width, scrollWidth: document.documentElement.scrollWidth };
  });
  expect(layout.drawerWidth).toBeGreaterThan(360);
  expect(layout.titleWidth).toBeGreaterThan(200);
  expect(layout.metricsWidth).toBeGreaterThan(300);
  expect(layout.scrollWidth).toBeLessThanOrEqual(390);
});
