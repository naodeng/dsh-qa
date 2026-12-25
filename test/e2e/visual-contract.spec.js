import { test, expect } from '../support/e2e-test.js';

const pages = [
  ['dashboard', null],
  ['board', '项目看板'],
  ['calendar', '日历排期'],
];

test('v6 desktop shell keeps its 1440 layout contract', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const contract = await page.evaluate(() => {
    const rect = (selector) => document.querySelector(selector)?.getBoundingClientRect();
    const style = (selector) => getComputedStyle(document.querySelector(selector));
    return {
      topbar: rect('#topbar').height,
      navLabel: style('.top-nav .nav-item span').display,
      copilot: style('#dashboard-copilot').display,
      attention: rect('.attention-panel'),
      calendar: rect('.mini-calendar-panel'),
      cases: rect('.case-overview-panel'),
      body: document.body.scrollWidth,
      viewport: innerWidth,
    };
  });
  expect(contract.topbar).toBe(60);
  expect(contract.navLabel).not.toBe('none');
  expect(contract.copilot).toBe('none');
  expect(Math.abs(contract.attention.y - contract.calendar.y)).toBeLessThanOrEqual(2);
  expect(contract.calendar.x).toBeGreaterThan(contract.attention.x + contract.attention.width);
  expect(contract.cases.width).toBeGreaterThan(1200);
  expect(contract.body).toBeLessThanOrEqual(contract.viewport);
});

test('v6 1024 desktop keeps the two-column dashboard and readable board cards', async ({ page, request }) => {
  const created = await request.post('/api/projects', { data: { title: '视觉契约项目', createWorkspace: false } });
  expect(created.ok()).toBe(true);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  const dashboard = await page.evaluate(() => {
    const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
    return { attention: rect('.attention-panel'), calendar: rect('.mini-calendar-panel'), cases: rect('.case-overview-panel'), nav: getComputedStyle(document.querySelector('.top-nav .nav-item span')).display };
  });
  expect(dashboard.nav).not.toBe('none');
  expect(Math.abs(dashboard.attention.y - dashboard.calendar.y)).toBeLessThanOrEqual(2);
  expect(dashboard.calendar.x).toBeGreaterThan(dashboard.attention.x + dashboard.attention.width);
  expect(dashboard.cases.width).toBeGreaterThan(900);

  await page.getByRole('button', { name: '项目看板', exact: true }).first().click();
  const board = await page.evaluate(() => {
    const card = document.querySelector('#board .card');
    const col = document.querySelector('#board .col');
    return { cardTitle: getComputedStyle(card.querySelector('.card-title')).fontSize, cursor: getComputedStyle(card).cursor, colWidth: col.getBoundingClientRect().width, cardWidth: card.getBoundingClientRect().width, dot: getComputedStyle(col.querySelector('.col-dot')).backgroundColor, emptyHint: document.querySelector('.empty-col small')?.textContent };
  });
  expect(board.cardTitle).toBe('14px');
  expect(board.cursor).toBe('grab');
  expect(board.colWidth).toBeGreaterThanOrEqual(209);
  expect(board.cardWidth).toBeLessThanOrEqual(board.colWidth - 10);
  expect(board.dot).not.toBe('rgb(0, 74, 198)');
  expect(board.emptyHint).toContain('拖动卡片');
});

test('v6 calendar keeps the month, active view and side summary visible at 1024', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await page.getByRole('button', { name: '日历排期', exact: true }).first().click();
  const contract = await page.evaluate(() => {
    const last = [...document.querySelectorAll('.full-day')].at(-1)?.getBoundingClientRect();
    const active = getComputedStyle(document.querySelector('[data-cal-view].active'));
    return { lastBottom: last?.bottom, viewport: innerHeight, activeBg: active.backgroundColor, summary: document.querySelector('#calendar-month-summary')?.textContent };
  });
  expect(contract.lastBottom).toBeLessThanOrEqual(contract.viewport);
  expect(contract.activeBg).not.toBe('rgba(0, 0, 0, 0)');
  expect(contract.summary).toContain('本月概览');
});

test('v6 assistant typography and touch targets stay aligned', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('[data-view-jump="assistant"]:visible').first().click();
  const desktop = await page.evaluate(() => ({
    title: getComputedStyle(document.querySelector('#chat-head-title')).fontSize,
    modelHeight: document.querySelector('.model-switch').getBoundingClientRect().height,
    input: getComputedStyle(document.querySelector('#chat-input')).fontSize,
  }));
  expect(desktop.title).toBe('20px');
  expect(desktop.modelHeight).toBe(32);
  expect(desktop.input).toBe('12.5px');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const phone = await page.evaluate(() => ({
    model: document.querySelector('.model-switch').getBoundingClientRect().height,
    actions: ['#btn-case-detail', '#btn-case-workspace'].map((selector) => document.querySelector(selector).getBoundingClientRect().height),
  }));
  expect(phone.model).toBe(32);
  expect(new Set(phone.actions)).toEqual(new Set([32]));
});

test('v6 pages do not overflow at desktop, tablet or phone widths', async ({ page }) => {
  for (const width of [1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    for (const [name, label] of pages) {
      if (label) {
        await page.getByRole('button', { name: label, exact: true }).first().click();
        await page.waitForTimeout(200);
      }
      const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
      expect(overflow, `${name} at ${width}`).toBeLessThanOrEqual(width);
    }
    // QA Skills is a top-level destination again.
    await page.locator('[data-view="skills"]:visible, [data-view-jump="skills"]:visible').first().click();
    await page.waitForTimeout(200);
    const skillOverflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
    expect(skillOverflow, `skills at ${width}`).toBeLessThanOrEqual(width);
  }
});

test('the topbar search is a compact command-palette icon at every width', async ({ page }) => {
  for (const width of [1440, 1200, 1024, 961, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('#global-search')).toHaveCount(0);
    const search = page.locator('#btn-mobile-search');
    await expect(search).toBeVisible();
    const box = await search.boundingBox();
    expect(box.width).toBeLessThanOrEqual(40);
    expect(box.height).toBeLessThanOrEqual(40);
  }
  await page.locator('#btn-mobile-search').click();
  await expect(page.locator('#cmd-palette')).toBeVisible();
  await expect(page.locator('#cmd-input')).toBeFocused();
});

async function auditVisualTokens(page) {
  return page.evaluate(() => {
    const visible = (el) => el && el.offsetParent !== null && el.getBoundingClientRect().width > 0;
    const textSmall = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent.trim();
      const el = walker.currentNode.parentElement;
      if (!text || !visible(el) || el.closest('[aria-hidden="true"]')) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      const exempt = el.closest('.full-calendar .weekday, .day-event');
      if (fs < 12 && !exempt) textSmall.push({ fs, cls: el.className || el.tagName, text: text.slice(0, 12) });
    }
    const icons = [...document.querySelectorAll('svg')].filter(visible).map((el) => {
      const box = el.getBoundingClientRect();
      return { w: Math.round(box.width), h: Math.round(box.height), stroke: getComputedStyle(el).strokeWidth };
    }).filter((icon) => icon.w !== 18 || icon.h !== 18 || icon.stroke !== '1.8px');
    const radii = [...document.querySelectorAll('.btn, .icon-btn, .attention-item, .overview-metric, input:not([type=checkbox]), select, .top-nav, .panel')]
      .filter(visible).map((el) => ({ cls: el.className || el.tagName, r: getComputedStyle(el).borderRadius }));
    return { textSmall, icons, radii };
  });
}

async function seedContractProject(request) {
  const created = await request.post('/api/projects', { data: { title: `布局契约-${Date.now()}-${Math.random()}`, createWorkspace: false } });
  expect(created.ok()).toBe(true);
  return (await created.json()).project;
}

function radiusAllowed(radius) {
  return ['6px', '8px', '12px', '999px', '0px', '4px'].includes(radius);
}

test('visual tokens keep 18px icons, 12px functional text and shared radii', async ({ page, request }) => {
  await seedContractProject(request);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const states = [];
  states.push(await auditVisualTokens(page));
  for (const label of ['项目看板', '日历排期', 'QA Skills']) {
    await page.getByRole('button', { name: label, exact: true }).first().click();
    await page.waitForTimeout(label === 'QA Skills' ? 1200 : 250);
    states.push(await auditVisualTokens(page));
  }
  await page.locator('[data-view-jump="assistant"]:visible').first().click();
  await page.waitForTimeout(250);
  states.push(await auditVisualTokens(page));
  await page.locator('[data-view="dashboard"]:visible, [data-view-jump="dashboard"]:visible').first().click();
  await page.waitForTimeout(250);
  await page.locator('#dashboard-cases .case-overview-row').first().click();
  await page.waitForTimeout(800);
  states.push(await auditVisualTokens(page));

  for (const state of states) {
    expect(state.textSmall, JSON.stringify(state.textSmall)).toEqual([]);
    expect(state.icons, JSON.stringify(state.icons)).toEqual([]);
    for (const item of state.radii) expect(radiusAllowed(item.r), `${item.cls} radius ${item.r}`).toBe(true);
  }
});

test('control heights and page insets are consistent per role', async ({ page, request }) => {
  await seedContractProject(request);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const topbar = await page.evaluate(() => {
    const h = (sel) => getComputedStyle(document.querySelector(sel)).height;
    return { nav: h('.top-nav .nav-item'), action: h('#btn-topbar-new'), search: h('#btn-mobile-search'), settings: h('#btn-settings') };
  });
  expect(topbar.nav).toBe('30px');
  expect(topbar.action).toBe('32px');
  expect(topbar.search).toBe('32px');
  expect(topbar.settings).toBe('32px');

  await page.getByRole('button', { name: '日历排期', exact: true }).first().click();
  const calendar = await page.evaluate(() => [...document.querySelectorAll('.calendar-toolbar button, .calendar-toolbar select, .calendar-toolbar input')]
    .filter((el) => el.offsetParent !== null).map((el) => Math.round(el.getBoundingClientRect().height)));
  expect(new Set(calendar)).toEqual(new Set([32]));

  const inset = async (width) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    return page.locator('.welcome-row').evaluate((el) => Math.round(el.getBoundingClientRect().x));
  };
  expect(await inset(1440)).toBe(24);
  expect(await inset(1024)).toBe(24);
  expect(await inset(720)).toBe(16);
  expect(await inset(390)).toBe(16);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('#dashboard-cases .case-overview-row').first().click();
  await page.waitForTimeout(800);
  await page.locator('#project-overview-extra summary').click();
  const detail = await page.evaluate(() => ({
    action: Math.round(document.querySelector('#btn-project-detail-chat-top').getBoundingClientRect().height),
    input: Math.round(document.querySelector('#ov-title').getBoundingClientRect().height),
    inputRadius: getComputedStyle(document.querySelector('#ov-title')).borderRadius,
    tabHeight: Math.round(document.querySelector('#project-detail-tabs .tab').getBoundingClientRect().height),
  }));
  expect(detail.action).toBe(32);
  expect(detail.input).toBe(36);
  expect(detail.inputRadius).toBe('8px');
  expect(detail.tabHeight).toBeGreaterThanOrEqual(36);
});

test('host widths and themes do not overflow; calendar month stays reachable', async ({ page }) => {
  for (const width of [720, 800, 960, 1024, 1180, 1280, 1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    for (const view of ['dashboard', 'board', 'calendar']) {
      if (view !== 'dashboard') {
        if (await page.locator(`#topbar .nav-item[data-view="${view}"]`).isVisible().catch(() => false)) await page.locator(`#topbar .nav-item[data-view="${view}"]`).click();
        else await page.locator(`#mobile-nav [data-view-jump="${view}"]`).click();
        await page.waitForTimeout(250);
      }
      const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
      expect(overflow, `${view} at ${width}`).toBeLessThanOrEqual(width);
    }
    const month = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('#view-calendar .full-day')];
      const pageArea = document.querySelector('#view-calendar .calendar-page');
      const last = cells.at(-1);
      return { cells: cells.length, reachable: !pageArea || !last || last.getBoundingClientRect().bottom <= pageArea.scrollHeight + pageArea.getBoundingClientRect().top };
    });
    expect(month.cells).toBe(42);
    expect(month.reachable, `calendar at ${width}`).toBe(true);
  }

  // Dark theme keeps the same structure and page insets.
  await page.setViewportSize({ width: 1180, height: 900 });
  await page.goto('/');
  await page.locator('#btn-settings').click();
  await page.locator('#st-theme-dark').click();
  await page.locator('#st-close').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const dark = await page.evaluate(() => ({
    overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    inset: Math.round(document.querySelector('.welcome-row').getBoundingClientRect().x),
  }));
  expect(dark.overflow).toBeLessThanOrEqual(1180);
  expect(dark.inset).toBe(24);
});

test('risk inspector honours the 1280 breakpoint', async ({ page, request }) => {
  await seedContractProject(request);
  await page.setViewportSize({ width: 1180, height: 900 });
  await page.goto('/');
  await page.locator('#dashboard-cases .case-overview-row').first().click();
  await page.waitForTimeout(700);
  expect(await page.locator('#project-inspector').evaluate((el) => getComputedStyle(el).display)).toBe('none');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(300);
  expect(await page.locator('#project-inspector').evaluate((el) => getComputedStyle(el).display)).not.toBe('none');
});

test('long project content stays inside the host container', async ({ page, request }) => {
  const longTitle = `超长项目名称-${'电商中台订单服务与支付回调退款库存扣减对账'.repeat(2)}-${'Order Service Payment Callback Refund Inventory Reconciliation '.repeat(1)}-${Date.now()}`;
  const created = await request.post('/api/projects', { data: { title: longTitle, createWorkspace: false } });
  expect(created.ok()).toBe(true);
  const { project } = await created.json();
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: '项目看板', exact: true }).click();
  const card = page.locator('.card').filter({ hasText: longTitle.slice(0, 20) }).first();
  await expect(card).toBeVisible();
  const boardLayout = await page.evaluate(() => ({ overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), width: innerWidth }));
  expect(boardLayout.overflow).toBeLessThanOrEqual(boardLayout.width);
  await card.click();
  await page.waitForTimeout(800);
  const detail = await page.evaluate(() => {
    const head = document.querySelector('.project-detail-head').getBoundingClientRect();
    const title = document.querySelector('#project-detail-project-title').getBoundingClientRect();
    return {
      overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      titleInside: title.right <= head.right + 1 && title.left >= head.left - 1,
      primaryVisible: getComputedStyle(document.querySelector('#btn-project-detail-chat-top')).display !== 'none',
    };
  });
  expect(detail.overflow).toBeLessThanOrEqual(1024);
  expect(detail.titleInside).toBe(true);
  expect(detail.primaryVisible).toBe(true);
});

test('overlays fit the narrow host panel and keep focus', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 900 });
  await page.goto('/');
  await page.locator('#btn-settings').click();
  await page.waitForTimeout(300);
  const settings = await page.locator('#settings-modal').evaluate((el) => {
    const box = el.getBoundingClientRect();
    return { left: box.left, right: box.right, width: innerWidth };
  });
  expect(settings.left).toBeGreaterThanOrEqual(0);
  expect(settings.right).toBeLessThanOrEqual(settings.width + 1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(300);
  const palette = await page.locator('#cmd-palette').evaluate((el) => {
    const box = el.getBoundingClientRect();
    return { left: box.left, right: box.right, width: innerWidth, focused: document.activeElement?.id };
  });
  expect(palette.left).toBeGreaterThanOrEqual(0);
  expect(palette.right).toBeLessThanOrEqual(palette.width + 1);
  expect(palette.focused).toBe('cmd-input');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#btn-settings').click();
  await page.waitForTimeout(300);
  const narrow = await page.locator('#settings-modal').evaluate((el) => {
    const box = el.getBoundingClientRect();
    return { right: box.right, width: innerWidth };
  });
  expect(narrow.right).toBeLessThanOrEqual(narrow.width + 1);
});

test('focus ring stays visible and does not move layout', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const before = await page.locator('#btn-topbar-new').boundingBox();
  await page.locator('#btn-topbar-new').focus();
  const focus = await page.locator('#btn-topbar-new').evaluate((el) => {
    const style = getComputedStyle(el);
    return { width: style.outlineWidth, style: style.outlineStyle, box: el.getBoundingClientRect().width };
  });
  expect(parseFloat(focus.width)).toBeGreaterThanOrEqual(2);
  expect(focus.style).not.toBe('none');
  expect(focus.box).toBe(before.width);
});

test('language switching keeps action icons and updates their labels', async ({ page, request }) => {
  await seedContractProject(request);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('#dashboard-cases .case-overview-row').first().click();
  await page.waitForTimeout(700);
  await page.locator('#btn-settings').click();
  await page.locator('[data-settings-lang="en"]').click();
  await page.locator('#st-close').click();
  await expect(page.locator('#btn-project-detail-chat-top svg')).toHaveCount(1);
  await expect(page.locator('#btn-project-detail-chat-top')).toContainText('Open DSH chat');
  await page.locator('#project-detail-more summary').click();
  for (const id of ['btn-project-detail-folder', 'btn-project-detail-edit', 'btn-project-detail-settings', 'btn-project-detail-delete']) {
    await expect(page.locator(`#${id} svg`)).toHaveCount(1);
  }
});

test('command palette exposes combobox/listbox semantics and arrow selection', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.keyboard.press('Control+k');
  const input = page.locator('#cmd-input');
  await expect(input).toHaveAttribute('role', 'combobox');
  await input.focus();
  await expect(page.locator('#cmd-results')).toHaveAttribute('role', 'listbox');
  await expect(input).toHaveAttribute('aria-activedescendant', 'cmd-option-0');
  await page.keyboard.press('ArrowDown');
  await expect(input).toHaveAttribute('aria-activedescendant', 'cmd-option-1');
  await expect(page.locator('#cmd-option-1')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
});

test('chat header prioritises the project name without crowding its actions', async ({ page, request }) => {
  const created = await request.post('/api/projects', { data: { title: `超长项目名称-电商中台订单服务与支付回调退款库存对账-${Date.now()}`, createWorkspace: false } });
  expect(created.ok()).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('#topbar [data-view="assistant"]').click();
  await page.locator('.case-item').filter({ hasText: '超长项目名称' }).first().click();
  await page.waitForTimeout(500);
  const desktop = await page.evaluate(() => {
    const title = document.querySelector('#chat-head-title');
    const titleBlock = document.querySelector('.chat-title-block');
    const actions = document.querySelector('.chat-head-actions');
    const active = document.querySelector('.case-item.active');
    const buttons = ['#btn-case-detail', '#btn-case-workspace'].map((selector) => Math.round(document.querySelector(selector).getBoundingClientRect().height));
    return {
      truncated: title.scrollWidth > title.clientWidth + 2 || title.scrollHeight > title.clientHeight + 2,
      titleRight: titleBlock.getBoundingClientRect().right,
      actionsLeft: actions.getBoundingClientRect().left,
      model: Math.round(document.querySelector('.model-switch').getBoundingClientRect().height),
      buttons,
      activeFill: active ? getComputedStyle(active).backgroundColor : '',
    };
  });
  expect(desktop.truncated).toBe(false);
  expect(desktop.titleRight).toBeLessThanOrEqual(desktop.actionsLeft + 1);
  expect(desktop.model).toBe(32);
  expect(new Set(desktop.buttons)).toEqual(new Set([32]));
  expect(desktop.activeFill).not.toBe('rgba(0, 0, 0, 0)');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const phone = await page.evaluate(() => {
    const ys = [...document.querySelectorAll('.model-switch, #btn-case-detail, #btn-case-workspace')].map((el) => Math.round(el.getBoundingClientRect().y));
    return { ys, heights: [...document.querySelectorAll('.model-switch, #btn-case-detail, #btn-case-workspace')].map((el) => Math.round(el.getBoundingClientRect().height)) };
  });
  expect(new Set(phone.ys).size).toBe(1);
  expect(new Set(phone.heights)).toEqual(new Set([32]));
});

test('brand mark renders the existing project logo asset', async ({ page }) => {
  await page.goto('/');
  const logo = page.locator('.brand-mark img');
  await expect(logo).toBeVisible();
  await expect(logo).toHaveAttribute('src', /qa-workbench-favicon\.svg/);
  const natural = await logo.evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight }));
  expect(natural.w).toBeGreaterThan(0);
  expect(natural.h).toBeGreaterThan(0);
  const box = await page.locator('.brand-mark').boundingBox();
  expect(box.width).toBe(28);
  expect(box.height).toBe(28);
});

test('dashboard calendar hugs its content and project columns stay aligned', async ({ page, request }) => {
  const created = await request.post('/api/projects', { data: { title: '列对齐项目', createWorkspace: false } });
  expect(created.ok()).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const layout = await page.evaluate(() => {
    const panel = document.querySelector('.mini-calendar-panel').getBoundingClientRect();
    const agenda = document.querySelector('#mini-agenda').getBoundingClientRect();
    const head = [...document.querySelectorAll('.case-table-head span')].map((element) => element.getBoundingClientRect().left);
    const row = [...document.querySelectorAll('.case-overview-row')][0];
    const cells = row ? [...row.children].map((element) => element.getBoundingClientRect().left) : [];
    return { panelBottom: panel.bottom, agendaBottom: agenda.bottom, head, cells };
  });
  expect(layout.panelBottom - layout.agendaBottom).toBeLessThanOrEqual(4);
  expect(layout.cells).toHaveLength(4);
  layout.head.forEach((left, index) => expect(Math.abs(left - layout.cells[index])).toBeLessThanOrEqual(2));
});

test('embedded dashboard rail keeps only project, model and stage (browser simulation)', async ({ page, request }) => {
  const project = (await (await request.post('/api/projects', { data: { title: `Rail 聚焦-${Date.now()}`, createWorkspace: false } })).json()).project;
  await page.setViewportSize({ width: 1498, height: 1000 });
  await page.goto('/');
  await page.locator('#dashboard-cases .case-overview-row').filter({ hasText: project.title }).first().locator('[data-project-context]').click();
  await page.waitForTimeout(600);
  await page.evaluate(() => document.body.classList.remove('dsh-standalone'));
  const rail = page.locator('#dashboard-copilot');
  await expect(rail).toBeVisible();
  await expect(page.locator('#dashboard-context-label')).toBeHidden();
  await expect(page.locator('.dashboard-radar')).toBeHidden();
  await expect(page.locator('#chat-head-title')).toContainText(project.title);
  await expect(page.locator('#chat-head-meta')).toContainText(project.projectKey);
  const layout = await page.evaluate(() => {
    const model = document.querySelector('#dashboard-copilot .model-switch');
    const actions = [...document.querySelectorAll('#dashboard-copilot .dashboard-copilot-actions .btn')];
    return {
      model: Math.round(model.getBoundingClientRect().height),
      modelWidth: Math.round(model.getBoundingClientRect().width),
      actions: actions.map((el) => Math.round(el.getBoundingClientRect().height)),
      labels: actions.map((el) => el.getAttribute('aria-label')),
      overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    };
  });
  expect(layout.model).toBe(32);
  expect(layout.modelWidth).toBe(180);
  expect(new Set(layout.actions)).toEqual(new Set([28]));
  expect(layout.labels).toEqual(expect.arrayContaining(['全屏对话', '新对话']));
  expect(layout.overflow).toBeLessThanOrEqual(1498);
});

test('skills toolbar sticks as one opaque block while scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.goto('/');
  await page.getByRole('button', { name: 'QA Skills', exact: true }).first().click();
  await expect(page.locator('.skill-card').first()).toBeVisible();
  await page.locator('#view-skills .skills-page').evaluate((element) => { element.scrollTop = element.scrollHeight; });
  const sticky = await page.evaluate(() => {
    const wrapper = document.querySelector('.skills-sticky').getBoundingClientRect();
    const filters = document.querySelector('.skills-filter-row').getBoundingClientRect();
    const style = getComputedStyle(document.querySelector('.skills-sticky'));
    return { top: wrapper.top, bottom: wrapper.bottom, filtersBottom: filters.bottom, bg: style.backgroundColor };
  });
  expect(sticky.top).toBeLessThanOrEqual(60);
  expect(sticky.bottom).toBeGreaterThan(sticky.filtersBottom);
  expect(sticky.bg).not.toBe('rgba(0, 0, 0, 0)');
});

test('settings keeps its done action in view at a short desktop height', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('#btn-settings').click();
  const footer = page.locator('#settings-modal .modal-foot');
  await expect(footer).toBeVisible();
  const box = await footer.boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(900);
});

test('primary page titles share the 28px scale', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  expect(await page.locator('.welcome-row h1').evaluate((el) => getComputedStyle(el).fontSize)).toBe('28px');
  for (const [view, selector] of [['board', '#view-board h1'], ['calendar', '#view-calendar h1'], ['skills', '#view-skills h1']]) {
    await page.locator(`.top-nav [data-view="${view}"]`).click();
    await page.waitForTimeout(view === 'skills' ? 700 : 250);
    expect(await page.locator(selector).evaluate((el) => getComputedStyle(el).fontSize)).toBe('28px');
  }
});

test('calendar selected day uses a light outline and the standalone assistant is not stuck loading', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.top-nav [data-view="calendar"]').click();
  await page.waitForTimeout(300);
  const selected = await page.locator('.full-day.selected').evaluate((el) => {
    const style = getComputedStyle(el);
    return { width: style.outlineWidth, color: style.backgroundColor };
  });
  expect(selected.width).toBe('1px');
  expect(selected.color).not.toBe('rgba(0, 0, 0, 0)');

  await page.locator('[data-view-jump="assistant"]:visible').first().click();
  await page.waitForTimeout(250);
  await expect(page.locator('#chat-model')).toBeDisabled();
  await expect(page.locator('#chat-model option').first()).toHaveText('请从 DSH 打开');
  await expect(page.locator('.model-reminder')).toBeHidden();
});

test('schedule modal date and type controls share one row height', async ({ page, request }) => {
  const created = await request.post('/api/projects', { data: { title: '日程表单契约项目', createWorkspace: false } });
  expect(created.ok()).toBe(true);
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: '日历排期', exact: true }).first().click();
  await page.waitForTimeout(250);
  await page.locator('#btn-add-schedule').click();
  const heights = await page.evaluate(() => ({
    date: document.querySelector('#sc-date').getBoundingClientRect().height,
    kind: document.querySelector('#sc-kind').getBoundingClientRect().height,
  }));
  expect(heights.date).toBe(40);
  expect(heights.kind).toBe(40);
});

test('English board cards localize the project kind', async ({ page, request }) => {
  const created = await request.post('/api/projects', { data: { title: 'English board kind', createWorkspace: false } });
  expect(created.ok()).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('#btn-settings').click();
  await page.locator('[data-settings-lang="en"]').click();
  await page.locator('#st-close').click();
  await page.locator('.top-nav [data-view="board"]').click();
  const meta = page.locator('#board .card .card-meta').first();
  await expect(meta).toContainText(/Test project|Iteration/);
  await expect(meta).not.toContainText('测试项目');
  await expect(meta).not.toContainText('迭代');
});

test('plan workbench stays within narrow widths and follows the dark theme', async ({ page, request }) => {
  const title = `计划布局契约 ${Date.now()}`;
  const created = await request.post('/api/projects', { data: { title, createWorkspace: false } });
  expect(created.ok()).toBe(true);
  const project = (await created.json()).project;
  const taskResponse = await request.post(`/api/projects/${project.id}/quality-tasks`, { data: { title: '计划布局任务' } });
  expect(taskResponse.ok()).toBe(true);
  const task = (await taskResponse.json()).task;
  const caseResponse = await request.post(`/api/projects/${project.id}/testcases`, {
    data: { title: '窄屏下的计划用例', priority: 'P1', expected: '结果可判定' },
  });
  expect(caseResponse.ok()).toBe(true);
  const testcase = (await caseResponse.json()).testcase;
  const planResponse = await request.post(`/api/projects/${project.id}/test-plans`, {
    data: { qualityTaskId: task.id, testcaseIds: [testcase.id] },
  });
  expect(planResponse.ok()).toBe(true);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.top-nav [data-view="board"]').click();
  await page.locator('.card').filter({ hasText: title }).click();
  await page.locator('#project-detail-tabs button[data-detail-tab="qualityTasks"]').click();
  const workbench = page.locator('#plan-workbench');
  await expect(workbench).toBeVisible();
  const light = await workbench.evaluate((element) => {
    const style = getComputedStyle(element);
    return { color: style.color, background: style.backgroundColor };
  });
  await page.locator('#btn-settings').click();
  await page.locator('#st-theme-dark').click();
  await page.locator('#st-close').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.setViewportSize({ width: 1180, height: 900 });
  const dark = await workbench.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      color: style.color,
      background: style.backgroundColor,
      overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      right: element.getBoundingClientRect().right,
      width: window.innerWidth,
    };
  });
  expect(dark.overflow).toBeLessThanOrEqual(1180);
  expect(dark.right).toBeLessThanOrEqual(1180);
  expect(dark.color).not.toBe(light.color);
  expect(dark.background).not.toBe(light.background);

  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = await workbench.evaluate((element) => {
    const grid = element.querySelector('.plan-case-grid');
    return {
      overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      right: element.getBoundingClientRect().right,
      width: window.innerWidth,
      columns: getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length,
      controlsFit: [...element.querySelectorAll('button, select, input')].every((control) => control.getBoundingClientRect().right <= window.innerWidth + 1),
    };
  });
  expect(narrow.overflow).toBeLessThanOrEqual(390);
  expect(narrow.right).toBeLessThanOrEqual(390);
  expect(narrow.columns).toBe(1);
  expect(narrow.controlsFit).toBe(true);

  await page.setViewportSize({ width: 1180, height: 900 });
  await page.evaluate(() => document.body.classList.remove('dsh-standalone'));
  const embedded = await workbench.evaluate((element) => ({
    overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    right: element.getBoundingClientRect().right,
    width: window.innerWidth,
  }));
  expect(embedded.overflow).toBeLessThanOrEqual(1180);
  expect(embedded.right).toBeLessThanOrEqual(1180);
});
