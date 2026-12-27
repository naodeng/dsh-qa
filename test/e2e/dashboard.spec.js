import { test, expect } from '../support/e2e-test.js';

const releaseFixture = {
  ok: true,
  currentVersion: '0.5.3',
  latestVersion: '0.5.4',
  isOutdated: true,
  dshVersion: 'dsh-v0.4.0-rc.1',
  repositoryUrl: 'https://github.com/naodeng/dsh-qa',
  websiteZhUrl: 'https://inaodeng.com/zh-cn/dsh-qa/',
  websiteEnUrl: 'https://inaodeng.com/en/dsh-qa/',
  releases: [{
    version: '0.5.4',
    date: '2026-09-24',
    publishedAt: '2026-09-24T00:00:00.000Z',
    summaryZh: '中文摘要',
    summaryEn: 'English summary',
    detailUrl: 'https://github.com/naodeng/dsh-qa/releases/tag/v0.5.4',
  }],
};

test.describe('首页', () => {
  test('首页可以访问并显示核心工作区', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /(上午|下午|晚上)好/ })).toBeVisible();
    await expect(page.locator('#metric-cards')).toBeVisible();
    await expect(page.getByRole('heading', { name: '需要你处理' })).toBeVisible();
  });

  test('服务状态和 DSH 模式提示保留可读的垂直留白', async ({ page }) => {
    await page.goto('/');
    const statusPadding = await page.locator('#service-status').evaluate((element) => {
      const style = getComputedStyle(element);
      return [parseFloat(style.paddingTop), parseFloat(style.paddingBottom)];
    });
    expect(statusPadding.every((value) => value >= 8)).toBe(true);

    await page.getByRole('button', { name: 'DSH 测试对话' }).click();
    const reminderPadding = await page.locator('#model-reminder').evaluate((element) => {
      const style = getComputedStyle(element);
      return [parseFloat(style.paddingTop), parseFloat(style.paddingBottom)];
    });
    expect(reminderPadding.every((value) => value >= 8)).toBe(true);
  });

  test('首页字体层级统一，中文标题字距中性且主题切换后不变', async ({ page }) => {
    await page.goto('/');
    const readTypography = () => page.evaluate(() => {
      const read = (selector) => {
        const style = getComputedStyle(document.querySelector(selector));
        return { fontSize: style.fontSize, fontWeight: style.fontWeight, letterSpacing: style.letterSpacing };
      };
      return {
        body: read('body'),
        title: read('.welcome-row h1'),
        section: read('.panel-head h2'),
        supporting: read('.welcome-row p'),
        compact: read('#dashboard-cases .stage-pill'),
        control: read('.btn'),
        metric: read('.metric-card strong'),
      };
    });
    const lightTypography = await readTypography();

    expect(lightTypography.body).toEqual({ fontSize: '16px', fontWeight: '400', letterSpacing: 'normal' });
    expect(lightTypography.title).toEqual({ fontSize: '28px', fontWeight: '600', letterSpacing: 'normal' });
    expect(lightTypography.section).toEqual({ fontSize: '18px', fontWeight: '600', letterSpacing: 'normal' });
    expect(lightTypography.supporting.fontSize).toBe('14px');
    expect(lightTypography.supporting.fontWeight).toBe('400');
    expect(lightTypography.compact.fontSize).toBe('12px');
    expect(lightTypography.control.fontSize).toBe('12px');
    expect(lightTypography.control.fontWeight).toBe('500');
    expect(lightTypography.metric.fontSize).toBe('28px');
    expect(lightTypography.metric.fontWeight).toBe('600');
    expect(lightTypography.metric.letterSpacing).not.toBe('normal');

    await page.locator('#btn-settings').click();
    await page.locator('#st-theme-dark').click();
    await page.locator('#st-close').click();
    expect(await readTypography()).toEqual(lightTypography);

    await page.setViewportSize({ width: 390, height: 844 });
    expect(await readTypography()).toEqual(lightTypography);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await page.locator('[data-view="skills"]:visible, [data-view-jump="skills"]:visible').first().click();
    const skillHeading = page.locator('.skill-card h3').first();
    await expect(skillHeading).toBeVisible();
    await expect.poll(() => skillHeading.evaluate((element) => {
      const style = getComputedStyle(element);
      return { fontSize: style.fontSize, fontWeight: style.fontWeight, letterSpacing: style.letterSpacing };
    })).toEqual({ fontSize: '14px', fontWeight: '600', letterSpacing: 'normal' });
  });

  test('项目阶段标签在明暗主题中保持中性颜色', async ({ page }) => {
    await page.goto('/');
    const stagePill = page.locator('#dashboard-cases .stage-pill').first();
    await expect(stagePill).toBeVisible();

    const readNeutralColors = () => stagePill.evaluate((element) => {
      const resolveToken = (property, token) => {
        const probe = document.createElement('span');
        probe.style.setProperty(property, `var(${token})`);
        document.body.append(probe);
        const value = getComputedStyle(probe).getPropertyValue(property);
        probe.remove();
        return value;
      };
      const style = getComputedStyle(element);
      return {
        color: style.color,
        expectedColor: resolveToken('color', '--color-muted'),
        background: style.backgroundColor,
        expectedBackground: resolveToken('background-color', '--color-paper-3'),
        neutral: style.color === resolveToken('color', '--color-muted')
          && style.backgroundColor === resolveToken('background-color', '--color-paper-3'),
      };
    });
    const expectNeutralColors = () => expect.poll(readNeutralColors).toMatchObject({ neutral: true });

    await page.locator('#btn-settings').click();
    await page.locator('#st-theme-light').click();
    await page.locator('#st-close').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expectNeutralColors();

    await page.locator('#btn-settings').click();
    await page.locator('#st-theme-dark').click();
    await page.locator('#st-close').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expectNeutralColors();
  });

  test('首页可以创建项目和迭代', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#metric-cards')).toBeVisible();
    await page.locator('#btn-topbar-new').click();
    await page.locator('#nc-title').fill('首页 E2E 项目');
    await page.locator('#nc-ok').click();
    await expect(page.locator('#dashboard-cases')).toContainText('首页 E2E 项目');
  });

  test('首页用一个新建入口选择项目或迭代', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-topbar-new').click();
    await expect(page.locator('.modal')).toContainText('新建测试项目');
    await page.locator('[data-create-kind="iteration"]').click();
    await expect(page.locator('.modal')).toContainText('新建测试迭代');
    await expect(page.locator('#nc-ok')).toHaveText('创建迭代');
    await page.locator('#nc-cancel').click();
  });

  test('首页在办项目整行进入完整详情，不再提供重复的快速预览入口', async ({ page }) => {
    await page.goto('/');
    const row = page.locator('#dashboard-cases .case-overview-row').first();
    await expect(row.getByRole('button', { name: '快速预览' })).toHaveCount(0);
    await row.click();
    await expect(page.locator('#view-project-detail')).toBeVisible();
  });

  test('首页最多展示 5 个在办项目，项目看板保留全部项目', async ({ page }) => {
    for (let index = 1; index <= 6; index += 1) {
      const response = await page.request.post('/api/projects', { data: { title: `首页上限项目 ${index}`, createWorkspace: false } });
      expect(response.ok()).toBe(true);
    }
    await page.goto('/');
    await expect(page.locator('#dashboard-cases .case-overview-row')).toHaveCount(5);

    await page.getByRole('button', { name: '打开看板' }).click();
    expect(await page.locator('#board .card').count()).toBeGreaterThan(5);
  });

  test('右侧 DSH 辅助卡保持紧凑，不随在办项目列表拉伸', async ({ page }) => {
    await page.goto('/');
    const projectPanel = await page.locator('.case-overview-panel').boundingBox();
    const assistantPanel = await page.locator('.ai-control-panel').boundingBox();

    expect(projectPanel).not.toBeNull();
    expect(assistantPanel).not.toBeNull();
    expect(assistantPanel.height).toBeLessThan(320);
  });

  test('设置弹窗提供系统、明亮和暗黑主题并保留基础可访问性属性', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-settings').click();
    await expect(page.locator('#settings-modal')).toBeVisible();
    await expect(page.locator('#settings-modal [data-theme-option]')).toHaveCount(3);
    await expect(page.locator('#st-theme-system')).toHaveAttribute('aria-checked', 'true');
    await page.locator('#st-theme-dark').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('#st-theme-dark')).toHaveAttribute('aria-checked', 'true');
    await expect.poll(() => page.locator('#main-content').evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgb(15, 17, 23)');
    await page.locator('#st-close').click();
    await page.locator('#view-dashboard .case-overview-panel [data-view-jump="board"]').click();
    await expect.poll(() => page.locator('#view-board .card').first().evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgb(23, 26, 35)');
    await page.locator('[data-view="calendar"]').click();
    await expect.poll(() => page.locator('#view-calendar .calendar-toolbar').evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgb(23, 26, 35)');
    await page.locator('[data-view="dashboard"]').click();
    await page.locator('#btn-settings').click();
    await page.locator('#st-theme-light').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect.poll(() => page.locator('#main-content').evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgb(247, 247, 245)');
    await page.locator('#st-theme-system').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
    await expect(page.locator('#settings-modal [data-layout-preset]')).toHaveCount(0);
    await expect(page.locator('#service-status')).toHaveAttribute('role', 'status');
    await expect(page.locator('#service-status')).toHaveAttribute('aria-live', 'polite');
    await page.locator('#st-close').click();
  });

  test('设置页只显示统一 qa preset 并随主 bundle 安装', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-settings').click();
    await expect(page.locator('#st-qa-preset')).toBeVisible();
    await expect(page.locator('#st-qa-preset')).toContainText('测试模式');
    await expect(page.locator('#st-qa-preset .about-status')).toContainText('插件模式可用');
    await expect(page.locator('#st-quality-control')).toHaveCount(0);
    await expect(page.locator('#st-qc-install')).toHaveCount(0);
  });

  test('嵌入 DSH 时设置页同样显示已安装 qa preset', async ({ page }) => {
    const embeddedPrefix = '/api/dsh-qa/workbench';
    await page.route('**/*', async (route) => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.pathname !== embeddedPrefix && !requestUrl.pathname.startsWith(`${embeddedPrefix}/`)) {
        await route.continue();
        return;
      }
      requestUrl.pathname = requestUrl.pathname.slice(embeddedPrefix.length) || '/';
      await route.continue({ url: requestUrl.toString() });
    });
    await page.goto(`${embeddedPrefix}/`);
    await page.locator('#btn-settings').click();
    await expect(page.locator('#st-qa-preset .about-status')).toContainText('已安装');
    await expect(page.locator('#st-quality-control')).toHaveCount(0);
    await expect(page.locator('#st-qc-install')).toHaveCount(0);
  });

  test('设置按钮在浅色背景下保持高对比度', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#btn-settings')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    const colors = await page.locator('#btn-settings').evaluate((button) => {
      const style = getComputedStyle(button);
      return { color: style.color, background: style.backgroundColor };
    });
    expect(colors.color).not.toBe('rgb(255, 255, 255)');
    expect(colors.background).toBe('rgb(255, 255, 255)');
  });

  test('共享弹窗支持对话框语义、Escape 关闭和触发按钮焦点恢复', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
    await expect(page.locator('#rail-resizer')).toHaveAttribute('role', 'separator');
    await expect(page.locator('#case-resizer')).toHaveAttribute('role', 'separator');

    await page.locator('#btn-settings').focus();
    await page.locator('#btn-settings').click();
    await expect(page.locator('#settings-modal')).toHaveAttribute('role', 'dialog');
    await expect(page.locator('#settings-modal')).toHaveAttribute('aria-modal', 'true');
    await expect(page.locator('#settings-modal')).toHaveAttribute('aria-labelledby', /.+/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#settings-modal')).toHaveCount(0);
    await expect(page.locator('#btn-settings')).toBeFocused();
  });

  test('设置弹窗承载语言和关于信息，版本历史支持倒序分页', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#app-version')).toContainText('v0.8.3');
    await expect(page.locator('.avatar')).toHaveCount(0);
    await expect(page.locator('.theme-toggle')).toHaveCount(0);
    await expect(page.locator('#btn-lang')).toHaveCount(0);

    await page.locator('#btn-settings').click();
    await expect(page.locator('#settings-modal')).toContainText('关于');
    await expect(page.locator('#settings-modal')).toContainText('dsh-v0.4.0-rc.1');
    await expect(page.locator('#settings-modal a[href="https://github.com/naodeng/dsh-qa"]')).toBeVisible();
    await expect(page.locator('#settings-modal a[href="https://inaodeng.com/zh-cn/dsh-qa/"]')).toHaveText('https://inaodeng.com/zh-cn/dsh-qa/');

    await page.locator('[data-settings-lang="en"]').click();
    await expect(page.locator('#settings-modal')).toContainText('About');
    await expect(page.locator('#settings-modal')).toContainText('Currently verified DSH version');
    await expect(page.locator('#settings-modal a[href="https://inaodeng.com/en/dsh-qa/"]')).toHaveText('https://inaodeng.com/en/dsh-qa/');

    await page.locator('#st-close').click();
    await page.locator('#app-version').click();
    await expect(page.locator('#release-modal')).toBeVisible();
    const firstPageFirstRow = page.locator('#release-list .release-row').first();
    await expect(firstPageFirstRow.locator('.release-version')).toHaveText(/^v\d+\.\d+\.\d+$/);
    const firstPageVersion = await firstPageFirstRow.locator('.release-version').innerText();
    await expect(page.locator('#release-list .release-row')).toHaveCount(5);
    await expect(page.locator('#release-next')).toBeEnabled();
    await page.locator('#release-next').click();
    await expect(page.locator('#release-page-label')).toContainText('2');
    await expect(page.locator('#release-list .release-row').first().locator('.release-version')).not.toHaveText(firstPageVersion);
  });

  test('切回中文后服务状态和首页操作按钮同步恢复中文', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-settings').click();
    await page.locator('[data-settings-lang="en"]').click();
    await page.locator('#st-close').click();
    await expect(page.locator('#service-status span')).toHaveText('Open from DSH');
    await expect(page.locator('#btn-topbar-new')).toContainText('New');

    await page.locator('#btn-settings').click();
    await page.locator('[data-settings-lang="zh"]').click();
    await expect(page.locator('#service-status span')).toHaveText('请从 DSH 打开');
    await expect(page.locator('#btn-topbar-new')).toContainText('新建');
  });

  test('版本摘要只展示当前语言，不跨语言回退', async ({ page }) => {
    let currentReleaseFixture = releaseFixture;
    await page.route('**/api/app-info', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(currentReleaseFixture),
    }));
    await page.goto('/');

    await expect(page.locator('#app-version-alert')).toBeVisible();
    await page.locator('#app-version').click();
    await expect(page.locator('#app-version-alert')).toBeHidden();
    await expect(page.locator('#release-list .release-row').first()).toContainText('中文摘要');
    await expect(page.locator('#release-list .release-row').first()).not.toContainText('English summary');
    await page.locator('#release-close').click();

    await page.locator('#btn-settings').click();
    await page.locator('[data-settings-lang="en"]').click();
    await page.locator('#st-close').click();
    await page.locator('#app-version').click();
    await expect(page.locator('#release-list .release-row').first()).toContainText('English summary');
    await expect(page.locator('#release-list .release-row').first()).not.toContainText('中文摘要');

    currentReleaseFixture = { ...releaseFixture, latestVersion: '0.5.5' };
    await page.reload();
    await expect(page.locator('#app-version-alert')).toBeVisible();
  });

  test('版本记录请求失败时显示重试，并可恢复版本列表', async ({ page }) => {
    let requestCount = 0;
    const firstFailure = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/app-info' && response.status() === 503);
    await page.route('**/api/app-info', (route) => {
      requestCount += 1;
      if (requestCount === 1) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'metadata unavailable' }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(releaseFixture) });
    });
    await page.goto('/');
    await firstFailure;
    await page.locator('#app-version').click();
    await expect(page.locator('#release-error')).toBeVisible();
    await expect(page.locator('#release-retry')).toBeVisible();

    await page.locator('#release-retry').click();
    await expect(page.locator('#release-list .release-row').first()).toContainText('v0.5.4');
  });

  test('Focus Canvas 在桌面、平板和手机宽度保持指标、导航和无横向溢出', async ({ page }) => {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 768, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.locator('#metric-cards .metric-card')).toHaveCount(4);
      await expect(page.locator('#btn-settings')).toBeVisible();
      await expect(page.locator('[data-view="assistant"]:visible')).toBeVisible();
      const overflow = await page.evaluate(() => ({
        document: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
        body: document.body.scrollWidth <= document.body.clientWidth + 1,
      }));
      expect(overflow.document && overflow.body).toBe(true);
      await expect(page.locator('#btn-settings')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      const settingsColors = await page.locator('#btn-settings').evaluate((button) => {
        const style = getComputedStyle(button);
        return { color: style.color, background: style.backgroundColor };
      });
      expect(settingsColors.color).not.toBe('rgb(255, 255, 255)');
      expect(settingsColors.background).toBe('rgb(255, 255, 255)');
    }
  });
});

test('dashboard prioritises attention before the quality summary and projects', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const boxes = await page.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect();
    return {
      attention: box('.attention-panel').top,
      summary: box('#metric-cards').top,
      projects: box('.case-overview-panel').top,
    };
  });
  expect(boxes.attention).toBeLessThan(boxes.summary);
  expect(boxes.summary).toBeLessThan(boxes.projects);
});
