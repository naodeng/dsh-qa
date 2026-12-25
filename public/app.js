import { createCommandExecuteArgs, createDshRpc, createFollowWebSocketUrl, findDshHistoricalSession, findDshHistoricalSessions, mergeDshHistorySessionIds, openFollowSnapshot, planDshSessionBinding } from './dsh-rpc-contract.js';
import { extractDshMessageAttachments, isDshInlineImage, prepareDshAttachmentParts, uploadDshFile, validateDshAttachmentBatch } from './dsh-attachments.js';
import { renderMarkdown } from './markdown.js';
import { filterSlashCapabilities } from './slash-search.js';
import { summarizeRequirementCoverage } from './project-detail-model.js';

// 质量工作台前端：测试首页、DSH 测试模式、项目看板、日历排期
(() => {
  'use strict';

  const { t, currentLang, setLang } = window.DSH_QA_I18N;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const localizedText = (zh, en) => currentLang() === 'en' ? en : zh;
  const englishCount = (count, singular, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`;
  const SKILL_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/></svg>';
  const SKILL_ICONS = {
    type: SKILL_ICON,
    workflow: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5h14M5 12h14M5 19h14"/><path d="m3 5 .5.5L4.5 4M3 12l.5.5L4.5 11M3 19l.5.5L4.5 18"/></svg>',
    plus: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    'dsh-installed': '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3 4 7v5c0 5 3.4 8 8 9 4.6-1 8-4 8-9V7l-8-4Z"/><path d="m9 12 2 2 4-4"/></svg>',
  };
  const FEED_ICON = { req: '需', tc: '例', defect: '缺', milestone: '里', report: '报', knowledge: '知', minute: '纪', gate: '审', event: '程', member: '人', transition: '转', tool: 'AI', case: '项', run: '跑', chat: '问' };
  const FEED_SVG = {
    defect: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 21 20H3L12 3Z"/><path d="M12 9v5M12 17h.01"/></svg>',
    event: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
    member: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
    gate: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 7v5c0 5 3.4 8 8 9 4.6-1 8-4 8-9V7l-8-4Z"/><path d="m9 12 2 2 4-4"/></svg>',
    milestone: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6"/></svg>',
    default: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v5h5M10 12h5M10 16h5"/></svg>',
  };
  const feedSvg = (type) => FEED_SVG[type] || FEED_SVG.default;
  const REQ_KIND_CN = { functional: '功能需求', nonfunctional: '非功能需求', risk: '风险点', issue: '问题' };
  const TC_KIND_CN = { functional: '功能', boundary: '边界', interface: '接口', ui: '界面', performance: '性能', security: '安全', compat: '兼容', other: '其他' };
  const MS_KIND_CN = { release: '发布', review: '评审', freeze: '冻结', other: '其他' };
  const EVENT_KIND_CN = { meeting: '会议', release: '发布', review: '评审', other: '其他日程' };
  const REPORT_CN = { 'test-plan': '测试计划', 'test-report': '测试报告', 'defect-report': '缺陷报告', 'release-note': '发布说明', summary: '测试总结' };
  const REPORT_EN = { 'test-plan': 'Test plan', 'test-report': 'Test report', 'defect-report': 'Defect report', 'release-note': 'Release notes', summary: 'Test summary' };
  const GATE_CN = { 'requirements-review': '需求评审门禁', 'strategy-review': '策略评审门禁', 'testcase-review': '用例评审门禁', 'report-review': '报告评审门禁', release: '发布门禁', closure: '结项门禁' };
  const GATE_EN = { 'requirements-review': 'Requirements review gate', 'strategy-review': 'Strategy review gate', 'testcase-review': 'Test case review gate', 'report-review': 'Report review gate', release: 'Release gate', closure: 'Closure gate' };
  const ROLE_CN = { owner: '负责人', qa: '测试', dev: '开发', pm: '产品', other: '其他' };
  const ROLE_EN = { 负责人: 'owner', 测试: 'qa', 开发: 'dev', 产品: 'pm', 其他: 'other' };
  const TC_STATUS_CN = { draft: '草稿', reviewed: '已评审', executed: '已执行' };
  const SEVERITY_CN = { critical: '致命', high: '高', major: '严重', medium: '中', minor: '一般', low: '低', trivial: '轻微' };
  const DEFECT_STATUS_CN = { open: '待处理', fixing: '修复中', verify: '待验证', closed: '已关闭' };
  const TYPE_CN = { web: 'Web 应用', app: '移动 App', api: '接口服务', desktop: '桌面端', embedded: '嵌入式', data: '数据平台', other: '其他' };
  const KIND_CN = { project: '测试项目', iteration: '迭代' };
  const REQ_KIND_EN = { functional: 'Functional requirement', nonfunctional: 'Non-functional requirement', risk: 'Risk', issue: 'Issue' };
  const TC_KIND_EN = { functional: 'Functional', boundary: 'Boundary', interface: 'Interface', ui: 'UI', performance: 'Performance', security: 'Security', compat: 'Compatibility', other: 'Other' };
  const MS_KIND_EN = { release: 'Release', review: 'Review', freeze: 'Freeze', other: 'Other' };
  const EVENT_KIND_EN = { meeting: 'Meeting', release: 'Release', review: 'Review', other: 'Other event' };
  const ROLE_EN_LABEL = { owner: 'Owner', qa: 'QA', dev: 'Developer', pm: 'Product', other: 'Other' };
  const TC_STATUS_EN = { draft: 'Draft', reviewed: 'Reviewed', executed: 'Executed' };
  const SEVERITY_EN = { critical: 'Critical', high: 'High', major: 'Major', medium: 'Medium', minor: 'Minor', low: 'Low', trivial: 'Trivial' };
  const TASK_STAGE_CN = { intake: '信息收集', confirmation: '待确认', review: '评审中' };
  const TASK_STAGE_EN = { intake: 'Intake', confirmation: 'Confirmation', review: 'Review' };
  const RISK_ASSESSMENT_CN = { confirmed: '已确认', candidate: '待确认', dismissed: '已驳回' };
  const RISK_ASSESSMENT_EN = { confirmed: 'Confirmed', candidate: 'Candidate', dismissed: 'Dismissed' };
  const RISK_DISPOSITION_CN = { open: '待处置', mitigated: '已缓解', accepted: '已接受', closed: '已关闭', dismissed: '已驳回' };
  const RISK_DISPOSITION_EN = { open: 'Open', mitigated: 'Mitigated', accepted: 'Accepted', closed: 'Closed', dismissed: 'Dismissed' };
  const DEFECT_STATUS_EN = { open: 'Open', fixing: 'Fixing', verify: 'Ready to verify', closed: 'Closed' };
  const TYPE_EN = { web: 'Web app', app: 'Mobile app', api: 'API service', desktop: 'Desktop', embedded: 'Embedded', data: 'Data platform', other: 'Other' };
  const KIND_EN = { project: 'Test project', iteration: 'Iteration' };
  const MODE_CN = { full: '全流程辅助', manual: '按需协作' };
  const MODE_CN_EN = { full: 'Full assistance', manual: 'On demand' };
  const MODE_DESC = {
    full: '主动提取需求、生成用例、登记缺陷并提示下一步',
    manual: '只有明确要求时才登记或改变项目数据',
  };
  const MODE_DESC_EN = {
    full: 'Proactively extract requirements, design test cases, log defects and suggest next steps',
    manual: 'Only register or change project data when explicitly asked',
  };
  const langModeCN = (mode) => (currentLang() === 'en' ? MODE_CN_EN[mode] || mode : MODE_CN[mode] || mode);
  const langModeDesc = (mode) => (currentLang() === 'en' ? MODE_DESC_EN[mode] || MODE_DESC_EN.full : MODE_DESC[mode] || MODE_DESC.full);
  const DEFAULT_LAYOUT = { rail: 208, cases: 300, context: 260, railCollapsed: false, casesCollapsed: false, contextCollapsed: false };
  const LAYOUT_RANGES = { rail: [208, 280], cases: [180, 360], context: [220, 420] };
  const RELEASE_PAGE_SIZE = 5;
  const RELEASE_SEEN_KEY = 'dsh-qa-release-seen';
  const THEME_KEY = 'dsh-qa-theme';
  const THEME_VALUES = ['system', 'light', 'dark'];
  const DEFAULT_APP_INFO = {
    currentVersion: '0.8.2', latestVersion: '0.8.2', isOutdated: false,
    dshVersion: 'dsh-v0.3.0-rc.1',
    repositoryUrl: 'https://github.com/naodeng/dsh-qa',
    websiteZhUrl: 'https://inaodeng.com/zh-cn/dsh-qa/',
    websiteEnUrl: 'https://inaodeng.com/en/dsh-qa/',
    releases: [],
  };

  const state = {
    view: 'dashboard', columns: [], cards: new Map(), feed: [], schedule: [], reminders: [], actionQueue: [], actionQueueLoaded: false, actionQueueError: false, stats: {}, settings: {},
    boardScrollPositions: null,
    activeProjectId: null, activeProject: null, drawerProject: null, drawerProjectId: null, drawerRequestToken: 0, drawerPendingRequest: null, drawerTab: 'overview', detailProjectId: null, detailRequestToken: 0, detailProject: null, detailTab: 'overview', detailReturnView: 'board',
    detailActionQueue: [], detailActionQueueLoaded: false, detailActionQueueError: false, detailActionExpanded: false, detailProjectGate: null,
    detailDefectStatusFilter: 'all', detailDeliveryFocus: 'all',
    traceabilitySearch: '', traceabilityFilter: 'all', traceabilityExpandedRequirements: new Set(), traceabilityExpandedTestcases: new Set(),
    qualitySelectedTaskId: null, qualityTaskSelectionPinned: false,
    streams: new Map(), evidenceRevisions: new Map(), busy: new Set(), justDragged: false, search: '', caseFilter: 'all', skillFilter: 'all', skillPage: 1, skillShowOther: false, skillRequestLang: '', skillReloadRequested: false, boardFilter: 'all', mobileBoardStage: 'all', actionFilter: 'all', settingsFull: false,
    dshEmbedded: location.pathname.startsWith('/api/dsh-qa/workbench'),
    layout: { ...DEFAULT_LAYOUT },
    appInfo: { ...DEFAULT_APP_INFO }, appInfoStatus: 'idle', appInfoRequest: null, releasePage: 1,
    dsh: { projectId: null, sessionId: '', historySessionIds: [], skills: [], commands: [], models: null, qaPreset: null, busy: false, turnToken: 0, attachments: [], attachmentProjectId: '' },
    skillCatalog: { lang: '', categories: [], skills: [], catalogUnavailable: false, websiteUnavailable: false, repositoryUnavailable: false }, skillSearch: '', installingSkill: '', uninstallingSkill: '',
    calendarCursor: new Date(new Date().getFullYear(), new Date().getMonth(), 1), selectedDate: localDate(new Date()), calendarView: 'month',
    refreshTimer: null, actionQueueRefreshTimer: null, sseReconnectTimer: null,
  };
  const dshRpc = createDshRpc(globalThis.fetch.bind(globalThis), { embedded: state.dshEmbedded });
  class DshSessionRecoveryError extends Error {
    constructor(kind, message) {
      super(message);
      this.name = 'DshSessionRecoveryError';
      this.kind = kind;
    }
  }
  let attachmentFeedback = { message: '', kind: '' };
  let sendingMessage = false;
  let activeAttachmentUpload = null;

  // ---------- helpers ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CLOSED_DEFECT_STATUSES = new Set(['closed', 'verified']);
  const RESOLVED_RISK_DISPOSITIONS = new Set(['closed', 'dismissed', 'mitigated', 'accepted']);
  function isActiveProjectDefect(defect) { return !CLOSED_DEFECT_STATUSES.has(defect?.status); }
  function isActiveQualityRisk(risk) {
    const disposition = risk?.dispositionStatus || risk?.disposition || risk?.status;
    return risk?.assessmentStatus !== 'dismissed' && !RESOLVED_RISK_DISPOSITIONS.has(disposition);
  }
  function localDate(d) {
    const y = d.getFullYear();
    return `${y}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
    return currentLang() === 'en' ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : `${d.getMonth() + 1}月${d.getDate()}日`;
  }
  function fmtDateFull(iso) { return iso ? new Date(iso).toLocaleString(currentLang() === 'en' ? 'en-US' : 'zh-CN', { hour12: false }) : ''; }
  function fmtTime(iso) {
    if (!iso) return '';
    const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (currentLang() === 'en') {
      if (seconds < 10) return 'just now';
      if (seconds < 60) return `${Math.floor(seconds)}s ago`;
      if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
      if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
      if (seconds < 86400 * 7) return `${Math.floor(seconds / 86400)}d ago`;
      return new Date(iso).toLocaleDateString('en-US');
    }
    if (seconds < 10) return '刚刚';
    if (seconds < 60) return Math.floor(seconds) + '秒前';
    if (seconds < 3600) return Math.floor(seconds / 60) + '分钟前';
    if (seconds < 86400) return Math.floor(seconds / 3600) + '小时前';
    if (seconds < 86400 * 7) return Math.floor(seconds / 86400) + '天前';
    return new Date(iso).toLocaleDateString('zh-CN');
  }
  const label = (zh, en) => currentLang() === 'en' ? en : zh;
  const enumLabel = (mapZh, mapEn, value, fallback = value) => currentLang() === 'en' ? (mapEn[value] || fallback) : (mapZh[value] || fallback);
  async function api(path, opts = {}) {
    const response = await fetch(path, {
      method: opts.method || 'GET',
      headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `请求失败 (${response.status})`);
    return data;
  }
  function compareVersions(left, right) {
    const a = String(left || '0.0.0').replace(/^v/, '').split('.').map((part) => Number.parseInt(part, 10) || 0);
    const b = String(right || '0.0.0').replace(/^v/, '').split('.').map((part) => Number.parseInt(part, 10) || 0);
    for (let index = 0; index < 3; index += 1) {
      if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) - (b[index] || 0);
    }
    return 0;
  }
  function releaseDate(iso) {
    if (!iso) return '';
    const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
    return date.toLocaleDateString(currentLang() === 'en' ? 'en-US' : 'zh-CN', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  function readThemePreference() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return THEME_VALUES.includes(saved) ? saved : 'system';
    } catch { return 'system'; }
  }
  function applyTheme(preference = readThemePreference()) {
    const theme = THEME_VALUES.includes(preference) ? preference : 'system';
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme === 'system' ? 'light dark' : theme;
    return theme;
  }
  function setThemePreference(preference) {
    const theme = applyTheme(preference);
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore */ }
    return theme;
  }
  function updateVersionIndicator() {
    const info = state.appInfo || DEFAULT_APP_INFO;
    const currentVersion = info.currentVersion || DEFAULT_APP_INFO.currentVersion;
    const latestVersion = info.latestVersion || currentVersion;
    const outdated = Boolean(info.isOutdated) || compareVersions(currentVersion, latestVersion) < 0;
    const seen = (() => { try { return localStorage.getItem(RELEASE_SEEN_KEY) === latestVersion; } catch { return false; } })();
    const alert = $('#app-version-alert');
    const label = $('#app-version-label');
    const button = $('#app-version');
    if (label) label.textContent = `v${currentVersion}`;
    if (alert) {
      alert.classList.toggle('hidden', !outdated || seen);
      alert.setAttribute('aria-hidden', String(!outdated || seen));
    }
    if (button) {
      button.classList.toggle('is-outdated', outdated && !seen);
      button.setAttribute('aria-label', t('release.open'));
    }
  }
  function markVersionSeen() {
    const latestVersion = state.appInfo?.latestVersion;
    if (latestVersion) {
      try { localStorage.setItem(RELEASE_SEEN_KEY, latestVersion); } catch { /* ignore */ }
    }
    updateVersionIndicator();
  }
  function loadAppInfo() {
    if (state.appInfoRequest) return state.appInfoRequest;
    state.appInfoStatus = 'loading';
    if ($('#release-modal')) renderReleasePage($('#release-modal'));
    state.appInfoRequest = api('api/app-info').then((info) => {
      state.appInfo = { ...DEFAULT_APP_INFO, ...info, releases: Array.isArray(info.releases) ? info.releases : [] };
      state.appInfoStatus = state.appInfo.releases.length ? 'ready' : 'empty';
      updateVersionIndicator();
      if ($('#release-modal')) renderReleasePage($('#release-modal'));
      return state.appInfo;
    }).catch((error) => {
      state.appInfoStatus = 'error';
      updateVersionIndicator();
      if ($('#release-modal')) renderReleasePage($('#release-modal'));
      if (!state.appInfo.releases.length) toast(error.message, 'err');
      return state.appInfo;
    }).finally(() => {
      state.appInfoRequest = null;
    });
    return state.appInfoRequest;
  }
  async function dshFollowSnapshot(sessionId, maxMessages = 30) {
    if (!state.dshEmbedded) throw new Error('请从 DSH 侧边栏打开“质量工作台”');
    const streamId = globalThis.crypto?.randomUUID?.() || `dshqa-stream-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const scopes = [];
    for (const relation of ['self', 'parent', 'opener', 'top']) {
      try { scopes.push(globalThis[relation === 'self' ? 'window' : relation]); } catch { /* cross-origin window */ }
    }
    let streamBaseUrl;
    for (const scope of scopes.filter((item, index) => item && scopes.indexOf(item) === index)) {
      try {
        streamBaseUrl = scope.__DSH_TRANSPORT__?.streamBaseUrl;
        if (streamBaseUrl) break;
      } catch { /* cross-origin window */ }
    }
    const socketUrl = createFollowWebSocketUrl({ location, streamBaseUrl });
    return await openFollowSnapshot(new WebSocket(socketUrl), { streamId, sessionId, maxMessages });
  }
  async function dshHistory(sessionId, maxMessages) {
    const snapshot = await dshFollowSnapshot(sessionId, maxMessages);
    return { events: snapshot.records || [], cursor: snapshot.cursor ?? -1 };
  }
  const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || min));
  function applyLayout(next = {}, persist = true) {
    state.layout = { ...state.layout, ...next };
    for (const key of ['rail', 'cases', 'context']) {
      const [min, max] = LAYOUT_RANGES[key];
      state.layout[key] = clamp(state.layout[key], min, max);
    }
    document.documentElement.style.setProperty('--rail-w', `${state.layout.railCollapsed ? 64 : state.layout.rail}px`);
    document.documentElement.style.setProperty('--case-sidebar-w', `${state.layout.cases}px`);
    document.documentElement.style.setProperty('--context-w', `${state.layout.context}px`);
    document.body.classList.toggle('rail-collapsed', state.layout.railCollapsed);
    document.body.classList.toggle('cases-collapsed', state.layout.casesCollapsed);
    document.body.classList.toggle('context-collapsed', state.layout.contextCollapsed);
    syncAssistantPanelAccessibility();
    const controls = [
      ['#rail-resizer', 'rail', state.layout.railCollapsed],
      ['#case-resizer', 'cases', state.layout.casesCollapsed],
      ['#context-resizer', 'context', state.layout.contextCollapsed],
    ];
    for (const [selector, key, collapsed] of controls) {
      const el = $(selector);
      if (!el) continue;
      el.setAttribute('aria-valuenow', collapsed ? '0' : String(state.layout[key]));
      el.setAttribute('aria-valuetext', collapsed ? '已收起' : `${state.layout[key]} 像素`);
    }
    for (const [selector, key, label] of [
      ['#btn-collapse-rail', 'railCollapsed', '主导航'],
      ['#btn-collapse-cases', 'casesCollapsed', '项目栏'],
      ['#btn-collapse-context', 'contextCollapsed', '项目雷达'],
    ]) {
      const button = $(selector);
      const expanded = !state.layout[key];
      const action = expanded ? '收起' : '展开';
      button.title = `${action}${label}`;
      button.setAttribute('aria-label', `${action}${label}`);
      button.setAttribute('aria-expanded', String(expanded));
    }
    if (persist) localStorage.setItem('dsh-qa-layout', JSON.stringify(state.layout));
  }
  function loadLayout() {
    try {
      const saved = JSON.parse(localStorage.getItem('dsh-qa-layout') || '{}');
      if (saved.cases === 220) saved.cases = DEFAULT_LAYOUT.cases;
      const responsiveDefault = window.innerWidth <= 1180 ? { contextCollapsed: true } : {};
      applyLayout({ ...DEFAULT_LAYOUT, ...responsiveDefault, ...saved }, false);
    }
    catch { applyLayout(DEFAULT_LAYOUT, false); }
  }
  function toggleLayoutPane(key) {
    const collapsedKey = `${key}Collapsed`;
    applyLayout({ [collapsedKey]: !state.layout[collapsedKey] });
  }
  function syncAssistantPanelAccessibility() {
    const isNarrow = window.matchMedia('(max-width: 1220px)').matches;
    if (!isNarrow) document.body.classList.remove('mobile-cases-open', 'mobile-context-open');
    document.documentElement.style.setProperty('--assistant-panel-left', `${Math.round($('#rail')?.getBoundingClientRect().width || 64)}px`);
    const panels = [
      { key: 'cases', button: $('#btn-mobile-cases'), panel: $('#case-sidebar'), openClass: 'mobile-cases-open' },
      { key: 'context', button: $('#btn-mobile-context'), panel: $('#context-panel'), openClass: 'mobile-context-open' },
    ];
    for (const item of panels) {
      if (!item.button || !item.panel) continue;
      const open = isNarrow && document.body.classList.contains(item.openClass);
      const hidden = isNarrow ? !open : state.layout[`${item.key}Collapsed`];
      item.button.setAttribute('aria-expanded', String(open));
      item.panel.setAttribute('aria-hidden', String(hidden));
      item.panel.toggleAttribute('inert', hidden);
    }
  }
  function closeMobileAssistantPanels(restoreFocus = false) {
    const casesWereOpen = document.body.classList.contains('mobile-cases-open');
    const contextWasOpen = document.body.classList.contains('mobile-context-open');
    document.body.classList.remove('mobile-cases-open', 'mobile-context-open');
    syncAssistantPanelAccessibility();
    if (restoreFocus) {
      const trigger = casesWereOpen ? $('#btn-mobile-cases') : contextWasOpen ? $('#btn-mobile-context') : null;
      trigger?.focus();
    }
  }
  function bindSplitter(selector, key, direction = 1) {
    const el = $(selector);
    const [min, max] = LAYOUT_RANGES[key];
    let moved = false;
    el.addEventListener('pointerdown', (event) => {
      if (state.layout[`${key}Collapsed`]) return;
      moved = false;
      const startX = event.clientX;
      const startValue = state.layout[key];
      el.setPointerCapture?.(event.pointerId);
      el.classList.add('active');
      document.body.classList.add('is-resizing');
      const move = (moveEvent) => {
        if (Math.abs(moveEvent.clientX - startX) > 2) moved = true;
        applyLayout({ [key]: clamp(startValue + (moveEvent.clientX - startX) * direction, min, max) }, false);
      };
      const end = () => {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', end);
        document.removeEventListener('pointercancel', end);
        el.classList.remove('active');
        document.body.classList.remove('is-resizing');
        applyLayout({}, true);
      };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', end);
      document.addEventListener('pointercancel', end);
    });
    el.addEventListener('click', () => { if (!moved && state.layout[`${key}Collapsed`]) toggleLayoutPane(key); });
    el.addEventListener('dblclick', () => applyLayout({ [key]: DEFAULT_LAYOUT[key], [`${key}Collapsed`]: false }));
    el.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Home') return applyLayout({ [key]: DEFAULT_LAYOUT[key], [`${key}Collapsed`]: false });
      const delta = (event.key === 'ArrowRight' ? 10 : -10) * direction;
      applyLayout({ [key]: clamp(state.layout[key] + delta, min, max), [`${key}Collapsed`]: false });
    });
  }
  function toast(message, kind = '') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', kind === 'err' ? 'assertive' : 'polite');
    el.textContent = message;
    $('#toast-root').appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }
  function sortedCards() {
    return [...state.cards.values()].sort((a, b) => (b.lastActivityAt || '').localeCompare(a.lastActivityAt || ''));
  }
  function columnOf(card) { return state.columns.find((column) => column.id === card?.status); }
  function projectStageLabel(status) {
    const column = state.columns.find((item) => item.id === status);
    if (!column) return status || '';
    return currentLang() === 'en' ? column.titleEn || column.title : column.title;
  }
  function projectClosureLabel(project) {
    if (project?.status !== 'closed') return '';
    if (project.closure?.mode === 'archive') return localizedText('已归档（未验证）', 'Archived (unverified)');
    if (project.closure?.mode === 'release' && project.closure.verified) return localizedText('已发布（质量放行）', 'Released (quality verified)');
    return localizedText('历史关闭（未验证）', 'Legacy closed (unverified)');
  }
  function qualityTaskStageLabel(stage) {
    const value = stage || 'intake';
    return enumLabel(TASK_STAGE_CN, TASK_STAGE_EN, value, value);
  }
  function riskSeverityLabel(severity) {
    return severity ? enumLabel(SEVERITY_CN, SEVERITY_EN, severity, severity) : '';
  }
  function riskAssessmentLabel(status) {
    return status ? enumLabel(RISK_ASSESSMENT_CN, RISK_ASSESSMENT_EN, status, status) : '';
  }
  function riskDispositionLabel(status) {
    return status ? enumLabel(RISK_DISPOSITION_CN, RISK_DISPOSITION_EN, status, status) : '';
  }
  function projectMaterialTypeLabel(type) {
    const labels = {
      doc: localizedText('文档', 'Document'), evidence: localizedText('证据', 'Evidence'), defect: localizedText('缺陷', 'Defect'),
      report: localizedText('报告', 'Report'), plan: localizedText('测试计划', 'Test plan'), run: localizedText('测试运行', 'Test run'),
      knowledge: localizedText('知识', 'Knowledge'), req: localizedText('需求', 'Requirement'), tc: localizedText('测试用例', 'Test case'),
    };
    return labels[type] || type || '';
  }
  function activeCard() { return state.cards.get(state.activeProjectId); }
  function scheduleRefresh() {
    clearTimeout(state.refreshTimer);
    state.refreshTimer = setTimeout(() => refreshBoard(false), 180);
  }
  function emptyHtml(text) { return `<div class="empty-tip">${esc(text)}</div>`; }
  function projectDetailEmptyHtml(text) {
    return `<div class="project-detail-empty"><p>${esc(text)}</p><button class="btn sm" type="button" data-open-project-dsh>${esc(t('detail.empty.continueInDsh'))}</button></div>`;
  }
  const tinyIcon = (kind) => kind === 'milestone'
    ? '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6"/></svg>'
    : kind === 'gate'
      ? '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3 4 7v5c0 5 3.4 8 8 9 4.6-1 8-4 8-9V7l-8-4Z"/><path d="m9 12 2 2 4-4"/></svg>'
      : kind === 'workflow'
        ? '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5h14M5 12h14M5 19h14"/><path d="m3 5 .5.5L4.5 4M3 12l.5.5 1-1.5M3 19l.5.5 1-1.5"/></svg>'
        : '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>';

  // ---------- navigation ----------
  function renderSkills() {
    const list = $('#skills-list');
    if (!list) return;
    const categoryOrder = { type: 0, workflow: 1, plus: 2, 'dsh-installed': 3 };
    const skills = [...(state.skillCatalog.skills || [])].sort((a, b) => (categoryOrder[a.categoryId] ?? 99) - (categoryOrder[b.categoryId] ?? 99));
    if (!skills.length && state.skillLoading) {
      $('#skills-count').textContent = '…';
      list.innerHTML = `<div class="skills-empty"><span class="skills-empty-mark">${SKILL_ICON}</span><h2>${esc(localizedText('正在加载技能目录', 'Loading the skill catalog'))}</h2><p>${esc(localizedText('正在读取 QA Skills 目录与本地安装状态。', 'Reading the QA Skills catalog and local install state.'))}</p></div>`;
      return;
    }
    const summary = document.querySelector('.skills-summary');
    if (summary) summary.classList.toggle('hidden', Boolean(state.skillLoading && !skills.length));
    const showOther = Boolean(state.skillShowOther);
    const defaultSkills = showOther ? skills : skills.filter((skill) => !(skill.installedOnly || skill.availableInRepository === false));
    $('#skills-count').textContent = defaultSkills.length;
    const otherCount = skills.length - defaultSkills.length;
    const otherCountNode = $('#skills-other-count');
    if (otherCountNode) otherCountNode.textContent = otherCount ? `(${otherCount})` : '';
    const otherToggle = $('#skills-show-other');
    if (otherToggle) otherToggle.checked = showOther;
    const query = state.skillSearch.trim().toLowerCase();
    const source = state.skillFilter || 'all';
    const sourceSkills = source === 'installed' ? skills : defaultSkills;
    const filterCounts = {
      all: defaultSkills.length,
      type: defaultSkills.filter((skill) => skill.categoryId === 'type').length,
      workflow: defaultSkills.filter((skill) => skill.categoryId === 'workflow').length,
      plus: defaultSkills.filter((skill) => skill.categoryId === 'plus').length,
      installed: skills.filter((skill) => skill.installed).length,
    };
    $$('[data-skill-filter]').forEach((button) => {
      const key = `skills.filter${button.dataset.skillFilter.charAt(0).toUpperCase()}${button.dataset.skillFilter.slice(1)}`;
      button.textContent = `${t(key)} ${filterCounts[button.dataset.skillFilter] ?? 0}`;
    });
    setTabSelection('.skills-filters', '[data-skill-filter]', 'skillFilter', source);
    const filtered = sourceSkills.filter((skill) => {
      if (source === 'installed' && !skill.installed) return false;
      if (source !== 'all' && source !== 'installed' && skill.categoryId !== source) return false;
      return !query || `${skill.name} ${skill.title} ${skill.description}`.toLowerCase().includes(query);
    });
    const renderCard = (skill) => {
      const action = skill.installed
        ? `<button class="btn subtle sm skill-uninstall" type="button" data-uninstall-skill="${esc(skill.name)}" ${state.uninstallingSkill === skill.name ? 'disabled' : ''}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/></svg>${state.uninstallingSkill === skill.name ? esc(t('skills.uninstalling')) : esc(t('skills.uninstall'))}</button>`
        : skill.availableInRepository !== true
          ? `<span class="skill-unavailable" title="${esc(localizedText('Skill 仓库暂时不可用；可先浏览官网目录。', 'The skill repository is unavailable; browse the website catalog meanwhile.'))}">${esc(t('skills.unavailableInstall'))}</span>`
          : `<button class="btn sm skill-install" type="button" data-skill-name="${esc(skill.name)}" ${state.installingSkill === skill.name ? 'disabled' : ''}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16"/></svg>${state.installingSkill === skill.name ? esc(t('skills.installing')) : esc(t('skills.install'))}</button>`;
      return `<article class="skill-card"><div class="skill-card-head"><span class="skill-mark">${SKILL_ICONS[skill.categoryId] || SKILL_ICON}</span><div><h3>${esc(skill.title)}</h3><code>${esc(skill.name)}</code></div></div><p>${esc(skill.description)}</p><div class="skill-card-foot"><span>${esc(skill.category)}</span><a class="skill-detail" href="${esc(skill.siteUrl)}" target="_blank" rel="noreferrer">${esc(t('skills.details'))} →</a>${action}</div></article>`;
    };
    const pageSize = 24;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    state.skillPage = Math.min(Math.max(1, state.skillPage || 1), totalPages);
    const pageStart = (state.skillPage - 1) * pageSize;
    const pageSkills = filtered.slice(pageStart, pageStart + pageSize);
    const hasFilter = Boolean(query) || source !== 'all';
    $('#skills-clear')?.classList.toggle('hidden', !hasFilter);
    const unavailable = Boolean(state.skillCatalog.catalogUnavailable);
    const websiteUnavailable = Boolean(state.skillCatalog.websiteUnavailable);
    const repositoryUnavailable = Boolean(state.skillCatalog.repositoryUnavailable);
    const emptyTitle = unavailable ? t('skills.catalogUnavailable') : hasFilter ? t('skills.empty') : t('skills.catalogEmpty');
    const emptyBody = unavailable ? t('skills.catalogUnavailableEmpty') : hasFilter ? t('skills.filterHint') : t('skills.catalogEmptyTip');
    const emptyAction = unavailable || !hasFilter ? 'refresh' : 'clear';
    const emptyMarkup = `<div class="skills-empty"><span class="skills-empty-mark">${SKILL_ICON}</span><h2>${esc(emptyTitle)}</h2><p>${esc(emptyBody)}</p><button class="btn primary sm" type="button" data-skills-empty-action="${emptyAction}">${esc(emptyAction === 'refresh' ? t('skills.refresh') : t('skills.clearFilters'))}</button></div>`;
    const catalog = pageSkills.length ? state.skillCatalog.categories.map((category) => {
      const rows = pageSkills.filter((skill) => skill.categoryId === category.id);
      if (!rows.length) return '';
      const categoryTotal = filtered.filter((skill) => skill.categoryId === category.id).length;
      return `<section class="skill-category"><div class="skill-category-head"><h2>${esc(category[currentLang()] || category.en)}</h2><span>${categoryTotal}</span></div><div class="skill-grid">${rows.map(renderCard).join('')}</div></section>`;
    }).join('') : emptyMarkup;
    const notice = unavailable
      ? repositoryUnavailable && !websiteUnavailable ? t('skills.repositoryUnavailable')
        : websiteUnavailable && !repositoryUnavailable ? t('skills.websiteUnavailable')
          : t('skills.catalogUnavailable')
      : '';
    const warning = notice && pageSkills.length ? `<div class="skills-inline-notice" role="status">${esc(notice)}</div>` : '';
    list.innerHTML = `${warning}${catalog}`;
    $('[data-skills-empty-action]', list)?.addEventListener('click', (event) => {
      const action = event.currentTarget.dataset.skillsEmptyAction;
      if (action === 'clear') {
        state.skillSearch = '';
        state.skillFilter = 'all';
        state.skillPage = 1;
        const input = $('#skills-search');
        if (input) input.value = '';
        renderSkills();
      } else $('#btn-skills-refresh')?.click();
    });
    const pager = $('#skills-pagination');
    if (pager) {
      pager.innerHTML = filtered.length ? `<span>${currentLang() === 'en' ? `Page ${state.skillPage} / ${totalPages} · ${filtered.length} skills` : `第 ${state.skillPage} / ${totalPages} 页 · 共 ${filtered.length} 项`}</span><div><button class="btn sm" type="button" data-skill-page="prev" ${state.skillPage <= 1 ? 'disabled' : ''}>${currentLang() === 'en' ? 'Previous' : '上一页'}</button><button class="btn sm" type="button" data-skill-page="next" ${state.skillPage >= totalPages ? 'disabled' : ''}>${currentLang() === 'en' ? 'Next' : '下一页'}</button></div>` : '';
      $$('[data-skill-page]', pager).forEach((button) => button.addEventListener('click', () => {
        const direction = button.dataset.skillPage;
        state.skillPage += direction === 'next' ? 1 : -1;
        renderSkills();
        $(`[data-skill-page="${direction}"]`, $('#skills-pagination'))?.focus();
      }));
    }
  }
  async function loadSkillCatalog({ silent = false } = {}) {
    const lang = currentLang();
    if (state.skillLoading || state.skillCatalogRefreshing) {
      if (state.skillRequestLang !== lang) state.skillReloadRequested = true;
      return;
    }
    state.skillRequestLang = lang;
    if (silent) state.skillCatalogRefreshing = true;
    else { state.skillLoading = true; renderSkills(); }
    try {
      state.skillCatalog = await api(`api/skills?lang=${lang}`);
    } catch {
      state.skillCatalog = { ...state.skillCatalog, catalogUnavailable: true, websiteUnavailable: true, repositoryUnavailable: true };
    } finally {
      state.skillLoading = false;
      state.skillCatalogRefreshing = false;
      renderSkills();
      refreshStageSkills();
      if (state.skillReloadRequested) {
        state.skillReloadRequested = false;
        loadSkillCatalog({ silent: true });
      }
    }
  }
  async function installSkill(name) {
    state.installingSkill = name; renderSkills();
    try {
      const result = await api('api/skills/install', { method: 'POST', body: { lang: currentLang(), name } });
      toast(result.alreadyInstalled ? t('skills.alreadyInstalled') : t('skills.installDone'), 'ok');
      await loadSkillCatalog();
    }
    catch (error) { toast(error.message, 'err'); }
    finally { state.installingSkill = ''; renderSkills(); }
  }
  async function uninstallSkill(name) {
    if (!await confirmAction(currentLang() === 'en' ? 'This removes the skill from the DSH profile. Existing project data will not be changed. Continue?' : '这会从 DSH 配置中卸载该技能，不会修改项目数据。要继续吗？', { title: currentLang() === 'en' ? 'Uninstall skill' : '卸载技能', confirmLabel: currentLang() === 'en' ? 'Uninstall' : '卸载', danger: true })) return;
    state.uninstallingSkill = name; renderSkills();
    try { await api(`api/skills/${encodeURIComponent(name)}`, { method: 'DELETE' }); toast(t('skills.uninstallDone'), 'ok'); await loadSkillCatalog(); }
    catch (error) { toast(error.message, 'err'); }
    finally { state.uninstallingSkill = ''; renderSkills(); }
  }
  function saveBoardScrollPositions() {
    const board = $('#board');
    if (!board) return;
    state.boardScrollPositions = {
      left: board.scrollLeft,
      columns: Object.fromEntries($$('.col', board).map((column) => [
        column.dataset.col,
        $('.col-cards', column).scrollTop,
      ])),
    };
  }
  function restoreBoardScrollPositions() {
    const board = $('#board');
    const saved = state.boardScrollPositions;
    if (!board || !saved) return;
    board.scrollLeft = saved.left;
    $$('.col', board).forEach((column) => {
      const scrollTop = saved.columns[column.dataset.col];
      if (scrollTop !== undefined) $('.col-cards', column).scrollTop = scrollTop;
    });
  }
  function mountChatPane(view) {
    const pane = $('#chat-pane');
    if (!pane) return;
    const dashboardSlot = $('#dashboard-chat-slot');
    const assistantView = $('#view-assistant');
    if (view === 'dashboard' && dashboardSlot) {
      if (pane.parentElement !== dashboardSlot) dashboardSlot.appendChild(pane);
      pane.classList.add('chat-pane-rail');
      pane.classList.remove('chat-pane-full');
    } else if (view === 'assistant' && assistantView) {
      const contextResizer = $('#context-resizer');
      if (contextResizer && pane.nextElementSibling !== contextResizer) assistantView.insertBefore(pane, contextResizer);
      pane.classList.remove('chat-pane-rail');
      pane.classList.add('chat-pane-full');
    }
  }
  function syncMobileNav(view) {
    const active = view === 'project-detail' ? state.detailReturnView : view;
    $$('.mobile-nav-item').forEach((el) => {
      const current = el.dataset.mobileView === active || (el.dataset.view === 'assistant' && active === 'assistant');
      el.classList.toggle('active', current);
      if (current) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    });
  }
  function renderDashboardContext() {
    const label = $('#dashboard-context-label');
    if (!label) return;
    const project = state.activeProject;
    label.textContent = project ? `${project.projectKey || ''} ${project.title || ''}`.trim() : '未选择项目';
    renderDashboardRadar(project);
  }
  function setDashboardChatContext(id) {
    if (!id) return;
    if (state.activeProjectId === id && state.activeProject) {
      const input = $('#chat-input');
      if (input?.offsetParent) input.focus();
      return;
    }
    loadChat(id, false).then(() => {
      const input = $('#chat-input');
      if (input?.offsetParent) input.focus();
      const project = state.activeProject;
      if (project) toast(`${localizedText('已切换对话上下文', 'Chat context switched')}：${project.title}`, 'ok');
    }).catch((error) => toast(error.message, 'err'));
  }
  function switchView(view) {
    if (!['dashboard', 'assistant', 'board', 'calendar', 'skills', 'project-detail'].includes(view)) return;
    const previousView = state.view;
    if (previousView === 'board') saveBoardScrollPositions();
    state.view = view;
    document.body.classList.toggle('project-detail-open', view === 'project-detail');
    $$('.view').forEach((el) => el.classList.toggle('active', el.id === `view-${view}`));
    const activeNavView = view === 'project-detail' ? state.detailReturnView : view;
    $$('.nav-item').forEach((el) => {
      const isCurrent = el.dataset.view === activeNavView;
      el.classList.toggle('active', isCurrent);
      if (isCurrent) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
    // Moving the chat pane between layouts must not reload history while a
    // turn is pending: the pending message node is still held by the active
    // sendDshMessage()/waitForDshTurn() call and would otherwise be detached.
    const chatTurnActive = state.dsh.busy || sendingMessage;
    if (!chatTurnActive && (view === 'assistant' || view === 'dashboard')) {
      initializeDshChat({ initialize: Boolean(state.activeProject) }).catch((error) => toast(error.message, 'err'));
    }
    if (view === 'dashboard') renderDashboard();
    if (view === 'board') {
      renderBoard();
      restoreBoardScrollPositions();
    }
    if (view === 'calendar') renderCalendars();
    if (view === 'skills' && !state.skillCatalog.skills.length) loadSkillCatalog();
    if (view === 'skills') renderSkills();
    mountChatPane(view);
    syncMobileNav(view);
    if (view === 'dashboard') renderDashboardContext();
  }
  async function openProject(id) {
    switchView('assistant');
    await loadChat(id, false);
  }
  async function openProjectDetail(id, returnView = state.view === 'project-detail' ? state.detailReturnView : state.view) {
    state.detailReturnView = ['dashboard', 'board', 'assistant', 'calendar'].includes(returnView) ? returnView : 'board';
    const changingProject = state.detailProjectId !== id;
    if (changingProject) {
      state.detailProject = null;
      state.detailActionQueue = [];
      state.detailActionQueueLoaded = false;
      state.detailActionQueueError = false;
      state.detailActionExpanded = false;
      state.detailProjectGate = null;
      state.detailDefectStatusFilter = 'all';
      state.detailDeliveryFocus = 'all';
      state.traceabilitySearch = '';
      state.traceabilityFilter = 'all';
      state.traceabilityExpandedRequirements = new Set();
      state.traceabilityExpandedTestcases = new Set();
      state.qualitySelectedTaskId = null;
      state.qualityTaskSelectionPinned = false;
    }
    state.detailTab = 'overview';
    state.detailProjectId = id;
    switchView('project-detail');
    $('#view-project-detail').scrollTop = 0;
    if (changingProject || !state.detailProject) renderProjectDetailLoadState('loading', id);
    await refreshProjectDetail(id);
  }
  function updateProjectDetailBackLabel() {
    const labels = currentLang() === 'en'
      ? { dashboard: '← Back to dashboard', board: '← Back to project kanban', assistant: '← Back to DSH QA chat', calendar: '← Back to calendar' }
      : { dashboard: '← 返回测试首页', board: '← 返回项目看板', assistant: '← 返回 DSH 测试对话', calendar: '← 返回日历排期' };
    $('#btn-project-detail-back').textContent = labels[state.detailReturnView] || labels.board;
  }

  // ---------- dashboard ----------
  function renderMetrics() {
    const s = state.stats || {};
    const metrics = [
      [t('metric.activeProjects'), s.activeProjects ?? 0, (s.totalProjects ?? 0) > (s.activeProjects ?? 0) ? localizedText(`另有 ${s.totalProjects - s.activeProjects} 个已归档`, `${s.totalProjects - s.activeProjects} archived`) : localizedText('全部工作空间', 'All workspaces'), 'blue', '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h6l2 2h8v10H4z"/><path d="M4 7V5h6l2 2"/></svg>'],
      [t('metric.dueSoon'), s.dueSoonMilestones ?? 0, localizedText('未来 7 天', 'Next 7 days'), 'amber', '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6"/></svg>'],
      [t('metric.overdue'), s.overdueMilestones ?? 0, (s.overdueMilestones ?? 0) ? localizedText('全部项目累计', 'All projects') : t('metric.overdueClean'), 'red', '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3 2.8 20h18.4L12 3Z"/><path d="M12 9v5M12 17h.01"/></svg>'],
      [t('metric.openDefects'), s.openDefects ?? 0, (s.openDefects ?? 0) ? localizedText('未关闭 · 待处理', 'Open · awaiting fix') : t('metric.openDefectsClean'), (s.openDefects ?? 0) ? 'amber' : 'teal', '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/></svg>'],
    ];
    $('#metric-cards').innerHTML = metrics.map(([label, value, note, color, icon]) => `
      <div class="metric-card"><div class="metric-copy"><small>${label}</small><strong>${value}</strong><em>${note}</em></div><span class="metric-icon ${color}">${icon}</span></div>`).join('');
  }
  function reminderTime(item) {
    if (item.type === 'gate') return t('todo.gate');
    if (item.type === 'workflow') return t('todo.workflow');
    if (item.days < 0) return t('todo.overdue', { n: -item.days });
    if (item.days === 0) return t('todo.today');
    if (item.days === 1) return t('todo.tomorrow');
    return t('todo.days', { n: item.days });
  }
  function actionStatusLabel(status) {
    return t(`action.status.${status}`);
  }
  function actionPriorityClass(item) {
    if (item.status === 'blocked' || item.priority === 'critical' || item.priority === 'high') return 'danger';
    if (item.priority === 'medium') return 'warning';
    return 'normal';
  }
  function actionTitle(item) {
    return t(item.titleKey, item.reasonArgs || {});
  }
  function actionReason(item) {
    return t(`action.reason.${item.reasonCode}`, item.reasonArgs || {}) === `action.reason.${item.reasonCode}`
      ? t('action.reason.default')
      : t(`action.reason.${item.reasonCode}`, item.reasonArgs || {});
  }
  function actionDays(item) {
    if (!item?.dueAt) return null;
    const dateOnly = typeof item.dueAt === 'string' && item.dueAt.match(/^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.000)?Z)?$/);
    const due = dateOnly ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])) : new Date(item.dueAt);
    if (Number.isNaN(due.getTime())) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
    return Math.round((dueDay - today) / 86_400_000);
  }
  function actionDueChip(item) {
    const days = actionDays(item);
    if (days == null) return '';
    if (days < 0) return `<span class="attention-due danger">${esc(localizedText(`逾期 ${-days} 天`, `${-days}d overdue`))}</span>`;
    if (days === 0) return `<span class="attention-due warn">${esc(localizedText('今天到期', 'Due today'))}</span>`;
    if (days <= 7) return `<span class="attention-due warn">${esc(localizedText(`${days} 天后到期`, `Due in ${days}d`))}</span>`;
    return '';
  }
  function isOverdueOrBlocked(item) {
    return item.status === 'blocked' || actionDays(item) < 0;
  }
  function actionVerb(item) {
    if (!item.actionRequired) return localizedText('监控中', 'Monitoring');
    if (String(item.kind).startsWith('gate_')) return localizedText('去审批', 'Review gate');
    if (item.kind === 'milestone_overdue') return localizedText('更新里程碑', 'Update milestone');
    if (item.kind === 'milestone_due') return localizedText('准备里程碑', 'Prepare milestone');
    if (item.kind === 'workflow') return localizedText('在对话中继续', 'Continue in chat');
    if (String(item.kind).startsWith('run_')) return localizedText('查看运行', 'View run');
    return localizedText('查看记录', 'Open record');
  }
  function actionItemMarkup(item, { compact = false, showProject = true } = {}) {
    const severity = actionPriorityClass(item);
    const status = actionStatusLabel(item.status);
    const showStatus = item.status === 'blocked' || item.status === 'in_progress' || !item.actionRequired;
    const statusClass = compact && showStatus ? ' has-status' : '';
    const projectPart = !compact && showProject ? `<span class="attention-project">${esc(item.projectTitle)} · </span>` : '';
    return `<button class="attention-item action-item ${severity}${compact ? ' compact' : ''}${statusClass}" data-action-id="${esc(item.id)}" type="button">
      <span class="attention-mark">${tinyIcon(item.kind.startsWith('gate_') ? 'gate' : item.kind.startsWith('milestone_') ? 'milestone' : 'workflow')}</span>
      <div class="action-copy"><div class="attention-title">${esc(actionTitle(item))}${actionDueChip(item)}</div><div class="attention-meta">${projectPart}${esc(actionReason(item))}</div></div>
      <span class="attention-action">${esc(actionVerb(item))}</span>
      ${showStatus ? `<span class="attention-time">${esc(status)}</span>` : ''}
    </button>`;
  }
  function qualityTaskIdForRun(project, runId) {
    const run = (project?.testruns || []).find((item) => item.id === runId);
    const execution = (project?.hostExecutions || []).find((item) => item.testRunId === runId || item.id === runId);
    const planId = run?.testPlanId || run?.planId || run?.provenance?.planId;
    const plan = (project?.testPlans || []).find((item) => item.id === planId);
    return run?.qualityTaskId
      || run?.provenance?.qualityTaskId
      || plan?.qualityTaskId
      || execution?.qualityTaskId
      || execution?.request?.qualityTaskId
      || execution?.provenance?.qualityTaskId
      || null;
  }
  function openActionItem(item) {
    const target = item?.target || {};
    if (!item?.projectId) return toast(t('action.targetUnavailable'), 'err');
    const tabMap = { overview: 'overview', qualityTasks: 'qualityTasks', milestones: 'activity', gates: 'delivery' };
    if (target.view === 'project-detail' && tabMap[target.tab]) {
      const returnView = state.view === 'project-detail' ? state.detailReturnView : state.view;
      openProjectDetail(item.projectId, returnView).then(() => {
        if (state.view !== 'project-detail' || state.detailProjectId !== item.projectId || state.detailProject?.id !== item.projectId) return;
        state.detailTab = tabMap[target.tab];
        const hostExecution = (state.detailProject?.hostExecutions || []).find((execution) => execution.id === target.entityId || execution.testRunId === target.entityId);
        let selectedTaskId = null;
        if (target.tab === 'qualityTasks') {
          const isTask = state.detailProject?.qualityTasks?.some((task) => task.id === target.entityId);
          selectedTaskId = isTask ? target.entityId : qualityTaskIdForRun(state.detailProject, target.entityId);
        } else if (target.tab === 'gates') {
          const gate = (state.detailProject?.gates || []).find((item) => item.id === target.entityId);
          selectedTaskId = gate?.qualityTaskId || null;
          state.detailDeliveryFocus = 'all';
        }
        if (selectedTaskId) {
          state.qualitySelectedTaskId = selectedTaskId;
          state.qualityTaskSelectionPinned = true;
        }
        renderProjectDetailTabs();
        renderProjectDetailTab(state.detailTab);
        const selectors = { qualityTasks: '[data-quality-task-id], [data-project-test-run-id], [data-host-profile-id]', milestones: '[data-milestone-id]', gates: '[data-gate-id]' };
        const selector = selectors[target.tab];
        const entity = selector && $$(selector, $('#project-detail-body')).find((node) => node.dataset.qualityTaskId === target.entityId
          || node.dataset.projectTestRunId === target.entityId
          || node.dataset.milestoneId === target.entityId
          || node.dataset.gateId === target.entityId
          || (hostExecution && node.dataset.hostProfileId === hostExecution.profileId && node.dataset.qualityTaskId === selectedTaskId));
        entity?.scrollIntoView({
          block: 'center',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
        entity?.classList.add('action-target-focus');
        if (entity) setTimeout(() => entity.classList.remove('action-target-focus'), 1800);
      }).catch((error) => toast(error.message, 'err'));
      return;
    }
    if (target.view === 'assistant' && target.tab === null) {
      openProject(item.projectId);
      return;
    }
    toast(t('action.targetUnavailable'), 'err');
  }
  function renderLegacyReminders(list) {
    const items = state.reminders.filter((item) => item.type !== 'milestone' || item.days <= 14).slice(0, 5);
    list.innerHTML = items.length ? items.map((item) => `
      <button class="attention-item ${item.severity}" data-project-id="${item.projectId}" type="button">
        <span class="attention-mark">${tinyIcon(item.type)}</span>
        <div><div class="attention-title">${esc(item.title)}</div><div class="attention-meta">${esc(item.projectTitle)}${item.date ? ` · ${esc(item.date)}` : ''}</div></div>
        <span class="attention-action">${item.type === 'gate' ? t('todo.actionReview') : item.days < 0 ? t('todo.actionResolve') : t('todo.actionOpen')}</span>
        <span class="attention-time">${reminderTime(item)}</span>
      </button>`).join('') : emptyHtml(t('todo.empty'));
    $$('.attention-item', list).forEach((el) => el.addEventListener('click', () => openProject(el.dataset.projectId)));
    const alertCount = state.reminders.filter((x) => x.severity !== 'normal').length;
    $('#nav-alert-count').textContent = alertCount;
    $('#nav-alert-count').classList.toggle('hidden', !alertCount);
  }
  function renderActionQueue() {
    const list = $('#dashboard-reminders');
    if (!list) return;
    if (!state.actionQueueLoaded) {
      if (state.actionQueueError) {
        list.innerHTML = `<div class="action-queue-error" role="alert">${esc(t('action.queueUnavailable'))}</div>`;
      } else {
        renderLegacyReminders(list);
      }
      $('#nav-alert-count').textContent = '0';
      $('#nav-alert-count').classList.add('hidden');
      return;
    }
    const queue = state.actionFilter === 'overdue' ? state.actionQueue.filter(isOverdueOrBlocked) : state.actionQueue;
    const required = queue.filter((item) => item.kind !== 'workflow').slice(0, 5);
    const suggestions = queue.filter((item) => item.kind === 'workflow').slice(0, Math.max(0, 5 - required.length));
    const errorNotice = state.actionQueueError
      ? `<div class="action-queue-error" role="alert">${esc(t('action.queueStale'))}</div>`
      : '';
    const requiredMarkup = required.map((item, index) => actionItemMarkup(item, { showProject: index === 0 || required[index - 1]?.projectId !== item.projectId })).join('');
    const suggestionMarkup = suggestions.length
      ? `<div class="action-suggestions"><div class="action-suggestions-head"><b>${esc(localizedText('DSH 建议', 'DSH suggestions'))}</b><span>${esc(localizedText('有助推进，不阻塞发布', 'Helpful, not blocking'))}</span></div>${suggestions.map((item) => actionItemMarkup(item, { compact: true })).join('')}</div>`
      : '';
    const content = state.actionQueueError && !required.length && !suggestions.length
      ? emptyHtml(t('action.queueUnavailable'))
      : required.length || suggestions.length ? `${requiredMarkup}${suggestionMarkup}` : emptyHtml(t('action.empty'));
    list.innerHTML = `${errorNotice}${content}`;
    $$('.action-item', list).forEach((el) => el.addEventListener('click', () => openActionItem(state.actionQueue.find((item) => item.id === el.dataset.actionId))));
    const alertCount = state.actionQueue.filter((item) => item.actionRequired).length;
    $('#nav-alert-count').textContent = alertCount;
    $('#nav-alert-count').classList.toggle('hidden', !alertCount);
  }
  function renderReminders() {
    renderActionQueue();
  }
  function renderDashboardCases() {
    const cards = sortedCards().filter((card) => card.status !== 'closed').slice(0, 5);
    $('#dashboard-cases').innerHTML = cards.length ? cards.map((card) => {
      const column = columnOf(card);
      const risk = card.counts.milestoneOverdue
        ? `<span class="risk-badge alert">${t('risk.overdue', { n: card.counts.milestoneOverdue })}</span>`
        : card.counts.milestoneSoon
          ? `<span class="risk-badge">${t('risk.soon', { n: card.counts.milestoneSoon })}</span>`
          : `<span class="risk-badge">${t('risk.none')}</span>`;
      return `<div class="case-overview-row" data-project-id="${card.id}">
        <div class="case-main"><b>${esc(card.title)}</b><span>${esc(card.projectKey || card.typeLabel || t('case.table.project'))}</span></div>
        <span class="stage-pill">${esc(column?.title || card.status)}</span>
        <span class="risk-badges">${risk}<span class="risk-badge">${t('case.table.risk').split(' / ')[1] || 'Cases'} ${card.counts.testcases}</span></span>
        <span class="last-active"><time datetime="${esc(card.lastActivityAt || '')}">${fmtTime(card.lastActivityAt)}</time><button class="row-detail-link" data-project-context type="button">${currentLang() === 'en' ? 'Chat context' : '设为对话上下文'}</button></span>
      </div>`;
    }).join('') : emptyHtml(t('caseList.empty'));
    $$('.case-overview-row', $('#dashboard-cases')).forEach((el) => {
      el.tabIndex = 0;
      el.setAttribute('role', 'group');
      el.setAttribute('aria-label', `${currentLang() === 'en' ? 'Open project' : '打开项目'}：${el.querySelector('.case-main b')?.textContent || ''}`);
      el.addEventListener('click', () => openProjectDetail(el.dataset.projectId, 'dashboard'));
      el.addEventListener('keydown', (event) => { if (event.target === el && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); el.click(); } });
    });
    $$('[data-project-context]', $('#dashboard-cases')).forEach((button) => button.addEventListener('click', (event) => { event.stopPropagation(); setDashboardChatContext(button.closest('[data-project-id]').dataset.projectId); }));
  }
  function renderAiSummary() {
    const cards = sortedCards();
    const enabled = cards.filter((card) => card.assistant?.enabled !== false).length;
    const full = cards.filter((card) => card.assistant?.enabled !== false && card.assistant?.mode === 'full').length;
    const off = cards.length - enabled;
    $('#ai-control-summary').innerHTML = `
      <div class="control-row"><i></i><span>${t('ai.enabled')}</span><b>${t('ai.enabledCount', { n: enabled })}</b></div>
      <div class="control-row"><i></i><span>${t('ai.full')}</span><b>${t('ai.enabledCount', { n: full })}</b></div>
      <div class="control-row"><i class="off"></i><span>${t('ai.off')}</span><b>${t('ai.enabledCount', { n: off })}</b></div>`;
    const model = state.dsh.models?.current?.model;
    $('#dashboard-model-note').textContent = state.dshEmbedded
      ? t('ai.noteEmbedded', { model: model ? ` · 当前模型 ${model}` : '' })
      : t('ai.noteStandalone');
  }
  function renderDashboardFeed() {
    const entries = state.feed.slice(0, 6);
    $('#dashboard-feed').innerHTML = entries.length ? entries.map((entry) => `
      <div class="activity-item"><span class="activity-icon">${feedSvg(entry.type)}</span><div class="activity-copy"><b>${esc(entry.label)}</b><span>${esc(entry.projectTitle || t('panel.activity'))}</span></div><span class="activity-time">${fmtTime(entry.ts)}</span></div>`).join('') : `<div class="empty-state-action"><b>${esc(localizedText('还没有工作台动态', 'No workbench activity yet'))}</b><span>${esc(localizedText('新建项目或从 DSH 对话开始，测试材料和操作留痕会出现在这里。', 'Create a project or start a DSH chat; test materials and actions will appear here.'))}</span><button class="btn sm" type="button" data-empty-new>${esc(localizedText('新建项目', 'New project'))}</button></div>`;
    $('#dashboard-feed [data-empty-new]')?.addEventListener('click', () => openNewProject('project'));
  }
  function renderDashboard() {
    const now = new Date();
    const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    $('#today-label').dateTime = localDate(now);
    $('#today-label').textContent = currentLang() === 'en' ? now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' }) : `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日，星期${weekdays[now.getDay()]}`;
    $('.welcome-row h1').textContent = currentLang() === 'en' ? 'Good day. Where shall we start?' : `${now.getHours() < 12 ? '上午' : now.getHours() < 18 ? '下午' : '晚上'}好，今天从哪里开始？`;
    const projects = [...state.cards.values()];
    const hasSampleData = projects.some((project) => project.isSample);
    const hasUserData = projects.some((project) => !project.isSample);
    $('#sample-data-notice')?.classList.toggle('hidden', !hasSampleData || hasUserData);
    renderMetrics();
    renderReminders();
    renderDashboardCases();
    renderAiSummary();
    renderDashboardFeed();
    renderCalendars();
  }
  async function clearSampleData() {
    if (!await confirmAction(t('sampleData.confirmMessage'), {
      title: t('sampleData.confirmTitle'), confirmLabel: t('sampleData.clear'), danger: true,
    })) return;
    try {
      const result = await api('api/sample-data', { method: 'DELETE' });
      await refreshBoard(false);
      toast(t('sampleData.cleared', { count: result.deleted }), 'ok');
    } catch (error) {
      toast(error.message, 'err');
    }
  }

  // ---------- calendars ----------
  function monthCells(cursor) {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const mondayOffset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(1 - mondayOffset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }
  function itemsOn(date) { return state.schedule.filter((item) => item.date === date); }
  function renderMiniCalendar() {
    const cursor = state.calendarCursor;
    $('#calendar-caption').textContent = `${cursor.getFullYear()}年${cursor.getMonth() + 1}月`;
    const weekdays = currentLang() === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['一', '二', '三', '四', '五', '六', '日'];
    const cells = monthCells(cursor);
    $('#mini-calendar').innerHTML = weekdays.map((day) => `<span class="weekday">${day}</span>`).join('') + cells.map((date) => {
      const iso = localDate(date);
      const classes = ['mini-day'];
      if (date.getMonth() !== cursor.getMonth()) classes.push('out');
      if (iso === localDate(new Date())) classes.push('today');
      if (iso === state.selectedDate) classes.push('selected');
      if (itemsOn(iso).length) classes.push('has-event');
      return `<button class="${classes.join(' ')}" data-date="${iso}" type="button">${date.getDate()}</button>`;
    }).join('');
    $$('.mini-day', $('#mini-calendar')).forEach((button) => button.addEventListener('click', () => { state.selectedDate = button.dataset.date; renderMiniCalendar(); }));
    const selected = itemsOn(state.selectedDate);
    $('#mini-agenda').innerHTML = (selected.length ? selected.slice(0, 2).map((item) => `
      <div class="mini-agenda-item" data-project-id="${item.projectId}"><i style="background:${item.type === 'milestone' ? 'var(--amber)' : 'var(--blue)'}"></i><div><b>${esc(item.title)}</b><span>${esc(item.projectTitle)}</span></div></div>`).join('') : `<div class="mini-agenda-item"><i style="background:var(--color-rule)"></i><div><b>${fmtDate(state.selectedDate)}${t('calendar.none')}</b><span>${t('calendar.noneTip')}</span></div></div>`) + `<button class="mini-agenda-add" type="button">${t('calendar.add')}</button>`;
    $$('.mini-agenda-item[data-project-id]', $('#mini-agenda')).forEach((el) => el.addEventListener('click', () => openProjectDetail(el.dataset.projectId)));
    $('.mini-agenda-add', $('#mini-agenda')).addEventListener('click', () => openScheduleModal(state.selectedDate));
  }
  function renderFullCalendar() {
    const cursor = state.calendarCursor;
    const cells = monthCells(cursor);
    const weekdays = currentLang() === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    const currentYear = cursor.getFullYear();
    $('#cal-year').innerHTML = Array.from({ length: 21 }, (_, i) => currentYear - 10 + i).map((year) => `<option value="${year}" ${year === currentYear ? 'selected' : ''}>${year}</option>`).join('');
    $('#cal-month').innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i}" ${i === cursor.getMonth() ? 'selected' : ''}>${i + 1}</option>`).join('');
    $('#cal-date-jump').value = state.selectedDate;
    const renderCalendarCell = (date, limit = 3) => {
      const iso = localDate(date);
      const classes = ['full-day'];
      if (date.getMonth() !== cursor.getMonth()) classes.push('out');
      if (iso === localDate(new Date())) classes.push('today');
      if (iso === state.selectedDate) classes.push('selected');
      const dayItems = itemsOn(iso);
      const events = dayItems.slice(0, limit).map((item) => {
        const danger = item.type === 'milestone' && item.state?.overdue && !item.done;
        return `<button class="day-event ${item.type === 'milestone' ? 'deadline' : ''} ${danger ? 'danger' : ''}" data-project-id="${item.projectId}" type="button" title="${esc(item.projectTitle)} · ${esc(item.title)}${danger ? ` · ${localizedText('逾期', 'overdue')}` : ''}" aria-label="${esc(item.title)}${danger ? `，${localizedText('逾期', 'overdue')}` : ''}">${esc(item.title)}</button>`;
      }).join('');
      const more = dayItems.length > limit ? `<span class="day-more">${currentLang() === 'en' ? `${dayItems.length - limit} more` : `另有 ${dayItems.length - limit} 项`}</span>` : '';
      const focusable = iso === state.selectedDate ? ' tabindex="0"' : ' tabindex="-1"';
      return `<div class="${classes.join(' ')}" data-date="${iso}" role="group" aria-label="${iso}"${focusable}><div class="day-top"><span class="day-number">${date.getDate()}</span><button class="day-add" type="button" title="在 ${iso} 新增日程" aria-label="在 ${iso} 新增日程">＋</button></div><div class="day-events">${events}${more}</div></div>`;
    };
    const view = state.calendarView || 'month';
    $('#full-calendar').classList.toggle('week-mode', view === 'week');
    $('#full-calendar').classList.toggle('day-mode', view === 'day');
    if (view === 'week' || view === 'day') {
      const base = new Date(state.selectedDate + 'T00:00:00');
      const start = view === 'week' ? new Date(base.getFullYear(), base.getMonth(), base.getDate() - ((base.getDay() + 6) % 7)) : base;
      const count = view === 'week' ? 7 : 1;
      const dayCells = Array.from({ length: count }, (_, index) => {
        const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
        return renderCalendarCell(date, view === 'week' ? 5 : 20);
      }).join('');
      $('#full-calendar').innerHTML = (view === 'week' ? weekdays.map((day) => `<div class="weekday">${day}</div>`).join('') : '') + dayCells;
    } else {
      $('#full-calendar').innerHTML = weekdays.map((day) => `<div class="weekday">${day}</div>`).join('') + cells.map((date) => renderCalendarCell(date, 3)).join('');
    }
    $$('.full-day', $('#full-calendar')).forEach((el) => {
      el.addEventListener('click', () => selectCalendarDate(el.dataset.date));
      el.addEventListener('keydown', (event) => {
        if (event.target !== el) return;
        let delta = 0;
        if (event.key === 'ArrowLeft') delta = -1;
        else if (event.key === 'ArrowRight') delta = 1;
        else if (event.key === 'ArrowUp') delta = -7;
        else if (event.key === 'ArrowDown') delta = 7;
        else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectCalendarDate(el.dataset.date); return; }
        if (!delta) return;
        event.preventDefault();
        const nextDate = new Date(el.dataset.date + 'T00:00:00');
        nextDate.setDate(nextDate.getDate() + delta);
        const iso = localDate(nextDate);
        selectCalendarDate(iso);
        requestAnimationFrame(() => $(`.full-day[data-date="${iso}"]`, $('#full-calendar'))?.focus());
      });
    });
    $$('.day-add', $('#full-calendar')).forEach((el) => el.addEventListener('click', (event) => { event.stopPropagation(); openScheduleModal(el.closest('.full-day').dataset.date); }));
    $$('.day-event', $('#full-calendar')).forEach((el) => el.addEventListener('click', (event) => { event.stopPropagation(); openProjectDetail(el.dataset.projectId, 'calendar'); }));
    renderSelectedAgenda();
    const monthPrefix = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    const monthItems = state.schedule.filter((item) => String(item.date || '').startsWith(monthPrefix));
    const monthEvents = monthItems.filter((item) => item.type !== 'milestone').length;
    const monthMilestones = monthItems.filter((item) => item.type === 'milestone').length;
    const monthOverdue = monthItems.filter((item) => item.state?.overdue && !item.done).length;
    $('#calendar-month-summary').innerHTML = `<h2>${localizedText('本月概览', 'This month')}</h2><div class="calendar-month-stats"><div><b>${monthEvents}</b><span>${localizedText('日程', 'Events')}</span></div><div><b>${monthMilestones}</b><span>${localizedText('里程碑', 'Milestones')}</span></div><div><b>${monthOverdue}</b><span>${localizedText('逾期', 'Overdue')}</span></div></div>`;
    const today = localDate(new Date());
    const until = new Date(); until.setDate(until.getDate() + 30);
    const upcoming = state.schedule.filter((item) => item.date >= today && item.date <= localDate(until) && !item.done).slice(0, 10);
    $('#calendar-agenda').innerHTML = upcoming.map((item) => `
      <div class="agenda-card" data-project-id="${item.projectId}"><span class="agenda-date">${fmtDate(item.date)} · ${item.type === 'milestone' ? t('calendar.milestone') : t('calendar.event')}</span><b>${esc(item.title)}</b><span>${esc(item.projectTitle)}</span></div>`).join('') || emptyHtml(t('calendar.agendaEmpty'));
    $$('.agenda-card', $('#calendar-agenda')).forEach((el) => el.addEventListener('click', () => openProjectDetail(el.dataset.projectId, 'calendar')));
  }
  function selectCalendarDate(iso) {
    state.selectedDate = iso;
    const date = new Date(iso + 'T00:00:00');
    if (date.getMonth() !== state.calendarCursor.getMonth() || date.getFullYear() !== state.calendarCursor.getFullYear()) state.calendarCursor = new Date(date.getFullYear(), date.getMonth(), 1);
    renderCalendars();
  }
  function renderSelectedAgenda() {
    const selectedDate = new Date(state.selectedDate + 'T00:00:00');
    const weekday = currentLang() === 'en' ? selectedDate.toLocaleDateString('en-US', { weekday: 'long' }) : ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][selectedDate.getDay()];
    $('#selected-date-weekday').textContent = weekday;
    $('#selected-date-label').textContent = currentLang() === 'en' ? selectedDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : `${selectedDate.getFullYear()}年${selectedDate.getMonth() + 1}月${selectedDate.getDate()}日`;
    const selected = itemsOn(state.selectedDate);
    $('#calendar-selected').innerHTML = selected.length ? selected.map((item) => `
      <div class="agenda-card selected-card" data-project-id="${item.projectId}">
        <span class="agenda-type ${item.type}">${item.type === 'milestone' ? t('calendar.milestone') : enumLabel(EVENT_KIND_CN, EVENT_KIND_EN, item.kind, t('calendar.event'))}</span>
        <b>${esc(item.title)}</b><span>${esc(item.projectTitle)}</span>
        ${item.note || item.basis ? `<p>${esc(item.note || item.basis)}</p>` : ''}
        <button class="agenda-remove" data-entry-id="${item.id}" data-project-id="${item.projectId}" type="button">删除</button>
      </div>`).join('') : `<div class="selected-empty"><span>这一天还没有安排</span><button class="text-btn" id="empty-add-schedule" type="button">立即添加</button></div>`;
    $$('.selected-card', $('#calendar-selected')).forEach((el) => el.addEventListener('click', (event) => {
      if (event.target.closest('button, a')) return;
      openProjectDetail(el.dataset.projectId, 'calendar');
    }));
    $$('.agenda-remove', $('#calendar-selected')).forEach((button) => button.addEventListener('click', async (event) => {
      event.stopPropagation();
      if (!await confirmAction('这只会删除当前排期中的日程或里程碑，不会删除项目文件和 DSH 对话。确定继续吗？', { title: '删除排期项', confirmLabel: '删除', danger: true })) return;
      try { await api(`api/projects/${button.dataset.projectId}/schedule/${button.dataset.entryId}`, { method: 'DELETE' }); await refreshBoard(false); toast('日程已删除', 'ok'); } catch (error) { toast(error.message, 'err'); }
    }));
    $('#empty-add-schedule', $('#calendar-selected'))?.addEventListener('click', () => openScheduleModal(state.selectedDate));
  }
  function renderCalendars() { renderMiniCalendar(); renderFullCalendar(); }
  function setCalendarPeriod(year, month) {
    const current = new Date(state.selectedDate + 'T00:00:00');
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const day = Math.min(current.getDate(), daysInMonth);
    state.calendarCursor = new Date(year, month, 1);
    state.selectedDate = localDate(new Date(year, month, day));
  }
  function moveMonth(delta) {
    const next = new Date(state.calendarCursor.getFullYear(), state.calendarCursor.getMonth() + delta, 1);
    setCalendarPeriod(next.getFullYear(), next.getMonth());
    renderCalendars();
  }
  function moveCalendar(delta) {
    if ((state.calendarView || 'month') === 'month') return moveMonth(delta);
    const date = new Date(state.selectedDate + 'T00:00:00');
    date.setDate(date.getDate() + (state.calendarView === 'week' ? 7 : 1) * delta);
    state.selectedDate = localDate(date);
    state.calendarCursor = new Date(date.getFullYear(), date.getMonth(), 1);
    renderCalendars();
  }
  function goToday() {
    const now = new Date();
    state.calendarCursor = new Date(now.getFullYear(), now.getMonth(), 1);
    state.selectedDate = localDate(now);
    renderCalendars();
  }

  // ---------- recent and project lists ----------
  function renderRailCases() {
    $('#rail-case-list').innerHTML = sortedCards().slice(0, 7).map((card) => {
      const column = columnOf(card);
      return `<button class="rail-case ${card.id === state.activeProjectId ? 'active' : ''}" data-project-id="${card.id}" type="button"><b>${esc(card.title)}</b><span><i></i>${esc(enumLabel(KIND_CN, KIND_EN, card.kind, column?.title || card.typeLabel))}</span></button>`;
    }).join('') || emptyHtml(t('board.empty'));
    $$('.rail-case', $('#rail-case-list')).forEach((button) => button.addEventListener('click', () => openProject(button.dataset.projectId)));
  }
  function renderCaseList() {
    const q = state.search.trim().toLowerCase();
    const cards = sortedCards().filter((card) => {
      const matchesMode = state.caseFilter === 'all' || card.kind === state.caseFilter;
      const haystack = `${card.title} ${card.projectKey || ''} ${(card.members || []).map((member) => member.name).join(' ')}`.toLowerCase();
      return matchesMode && (!q || haystack.includes(q));
    });
    $('#case-total-label').textContent = t('caseList.total', { n: state.cards.size });
    $('#case-list').innerHTML = cards.map((card) => {
      const column = columnOf(card);
      return `<button class="case-item ${card.id === state.activeProjectId ? 'active' : ''}" data-project-id="${card.id}" type="button">
        <i class="ci-dot"></i><span class="ci-body"><span class="ci-title">${esc(card.title)}</span><span class="ci-meta"><span>${esc(KIND_CN[card.kind] || card.typeLabel)}</span><span>${esc(column?.title || card.status)}</span><span>${fmtTime(card.lastActivityAt)}</span>${card.aiActive ? `<span class="ci-ai">${t('caseList.aiBusy')}</span>` : ''}</span></span>
      </button>`;
    }).join('') || emptyHtml(q ? t('caseList.noMatch') : t('caseList.empty'));
    $$('.case-item', $('#case-list')).forEach((button) => button.addEventListener('click', () => {
      closeMobileAssistantPanels();
      loadChat(button.dataset.projectId, false);
    }));
  }

  // ---------- kanban ----------
  function renderBoardFilters() {
    const filter = state.boardFilter || 'all';
    $$('[data-board-filter]').forEach((button) => {
      const buttonFilter = button.dataset.boardFilter;
      const count = buttonFilter === 'all' ? state.cards.size : [...state.cards.values()].filter((card) => card.kind === buttonFilter).length;
      const label = buttonFilter === 'all' ? t('board.filterAll') : buttonFilter === 'project' ? t('board.filterProject') : t('board.filterIteration');
      button.textContent = `${label} (${count})`;
    });
    setTabSelection('.board-filter-bar', '[data-board-filter]', 'boardFilter', filter);
  }
  function renderMobileBoardStages() {
    const el = $('#mobile-board-stages');
    if (!el) return;
    const filter = state.boardFilter || 'all';
    if (state.mobileBoardStage !== 'all' && !state.columns.some((column) => column.id === state.mobileBoardStage)) state.mobileBoardStage = 'all';
    const allCount = [...state.cards.values()].filter((card) => filter === 'all' || card.kind === filter).length;
    const allButton = `<button class="${state.mobileBoardStage === 'all' ? 'active' : ''}" data-mobile-stage="all" type="button" role="tab" aria-selected="${state.mobileBoardStage === 'all'}">${esc(t('board.filterAll'))} (${allCount})</button>`;
    el.innerHTML = allButton + state.columns.map((column) => {
      const count = [...state.cards.values()].filter((card) => card.status === column.id && (filter === 'all' || card.kind === filter)).length;
      return `<button data-mobile-stage="${column.id}" type="button" role="tab">${esc(currentLang() === 'en' ? column.titleEn || column.title : column.title)} (${count})</button>`;
    }).join('');
    setTabSelection(el, '[data-mobile-stage]', 'mobileStage', state.mobileBoardStage);
    $$('[data-mobile-stage]', el).forEach((button) => button.addEventListener('click', () => {
      state.mobileBoardStage = button.dataset.mobileStage;
      renderMobileBoardStages();
      syncMobileBoardStage();
      $(`[data-mobile-stage="${state.mobileBoardStage}"]`, el)?.focus();
    }));
    syncMobileBoardStage();
  }
  function syncMobileBoardStage() {
    const filtered = state.mobileBoardStage !== 'all';
    $('#board')?.classList.toggle('mobile-stage-filtered', filtered);
    $$('#board .col[data-col]').forEach((column) => column.classList.toggle('mobile-active', filtered && column.dataset.col === state.mobileBoardStage));
  }
  function renderBoard() {
    const board = $('#board');
    const scrollLeft = board.scrollLeft;
    board.innerHTML = state.columns.map((column) => `
      <section class="col" data-col="${column.id}"><div class="col-head"><i class="col-dot"></i><div class="col-head-copy">${esc(currentLang() === 'en' ? column.titleEn || column.title : column.title)}<small>${esc(currentLang() === 'en' ? column.hint || '' : column.hint || '')}</small></div><span class="col-count">0</span></div><div class="col-cards"></div></section>`).join('');
    state.cards.forEach((card) => { if ((state.boardFilter || 'all') === 'all' || card.kind === state.boardFilter) appendCardEl(card); });
    updateColCounts();
    renderBoardFilters();
    renderMobileBoardStages();
    board.scrollLeft = scrollLeft;
    bindDnD();
  }
  function cardHtml(card) {
    const counts = card.counts;
    const mats = (card.latestMaterials || []).slice(0, 2).map((m) => `<div class="card-mat">${FEED_ICON[m.type] || '记'} · ${esc(m.label)}</div>`).join('');
    const kindLabel = (currentLang() === 'en' ? KIND_EN : KIND_CN)[card.kind] || card.typeLabel;
    const en = currentLang() === 'en';
    const milestoneTone = counts.milestoneOverdue ? ' danger' : counts.milestoneSoon ? ' warn' : '';
    return `<div class="card-top"><div class="card-title">${esc(card.title)}</div>${card.aiActive ? '<span class="ai-chip">AI</span>' : ''}</div>
      <div class="card-meta">${esc(card.projectKey || t('case.table.project'))} · ${esc(kindLabel)}</div>
      ${card.status === 'closed' ? `<div class="card-flags"><span class="badge ${card.closureVerified ? 'verified' : 'warn'}">${esc(card.closureMode === 'archive' ? (en ? 'Archived · unverified' : '已归档 · 未验证') : card.closureVerified ? (en ? 'Quality release' : '质量放行 · 已验证') : (en ? 'Legacy close · unverified' : '历史关闭 · 未验证'))}</span></div>` : ''}
      <div class="card-stats"><span>${en ? 'Req' : '需求'} ${counts.requirements}</span><span>${en ? 'Cases' : '用例'} ${counts.testcases}</span><span class="${milestoneTone.trim()}">${en ? 'Milestones' : '里程碑'} ${counts.milestones}</span><span class="${counts.defectsOpen ? 'danger' : ''}">${en ? 'Defects' : '缺陷'} ${counts.defects}</span></div>
      ${counts.pendingGates ? `<div class="card-flags"><span class="badge gate">${en ? 'Gates' : '待审批'} ${counts.pendingGates}</span></div>` : ''}${mats ? `<div class="card-mats">${mats}</div>` : ''}<div class="card-foot">${fmtTime(card.lastActivityAt)}<button class="card-detail-link" type="button" data-card-preview>${en ? 'Quick preview' : '快速预览'}</button></div>`;
  }
  function makeCardEl(card) {
    const el = document.createElement('article');
    el.className = 'card';
    el.dataset.id = card.id;
    el.draggable = true;
    el.tabIndex = 0;
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', `${currentLang() === 'en' ? 'Open project' : '打开项目'}：${card.title}`);
    el.innerHTML = cardHtml(card);
    el.addEventListener('dragstart', (event) => { state.justDragged = true; el.classList.add('dragging'); document.body.classList.add('board-dragging'); event.dataTransfer.setData('text/projectid', card.id); setTimeout(() => { state.justDragged = false; }, 300); });
    el.addEventListener('dragend', () => { el.classList.remove('dragging'); document.body.classList.remove('board-dragging'); });
    $('[data-card-preview]', el).addEventListener('click', (event) => { event.stopPropagation(); openDrawer(card.id); });
    el.addEventListener('click', () => { if (!state.justDragged) openProjectDetail(card.id, 'board'); });
    el.addEventListener('keydown', (event) => { if (event.target === el && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openProjectDetail(card.id, 'board'); } });
    return el;
  }
  function appendCardEl(card) {
    const column = $(`.col[data-col="${card.status}"]`);
    if (!column) return;
    const container = $('.col-cards', column);
    const old = $(`.card[data-id="${card.id}"]`, container);
    const next = makeCardEl(card);
    if (old) old.replaceWith(next); else container.appendChild(next);
    $$('.empty-col', container).forEach((el) => el.remove());
  }
  function updateColCounts() {
    state.columns.forEach((column) => {
      const container = $(`.col[data-col="${column.id}"] .col-cards`);
      const count = [...state.cards.values()].filter((card) => card.status === column.id && ((state.boardFilter || 'all') === 'all' || card.kind === state.boardFilter)).length;
      const label = $(`.col[data-col="${column.id}"] .col-count`);
      if (label) label.textContent = count;
      const columnEl = $(`.col[data-col="${column.id}"]`);
      if (columnEl) columnEl.dataset.empty = count ? 'false' : 'true';
      if (container && !count) {
        container.innerHTML = `<div class="empty-col"><span>${t('board.empty')}</span><small>${esc(localizedText('拖动卡片到这里', 'Drag a card here'))}</small></div>`;
      }
    });
  }
  function bindDnD() {
    $$('.col').forEach((column) => {
      column.addEventListener('dragover', (event) => { event.preventDefault(); column.classList.add('drag-over'); });
      column.addEventListener('dragleave', () => column.classList.remove('drag-over'));
      column.addEventListener('drop', async (event) => {
        event.preventDefault(); column.classList.remove('drag-over');
        const projectId = event.dataTransfer.getData('text/projectid');
        const card = state.cards.get(projectId);
        if (!card || card.status === column.dataset.col) return;
        try { await api(`api/projects/${projectId}/transition`, { method: 'POST', body: { to: column.dataset.col } }); }
        catch (error) { toast(error.message, 'err'); }
      });
    });
  }

  // ---------- chat ----------
  async function loadChat(id, switchToAssistant = true) {
    if (switchToAssistant) switchView('assistant');
    const requestToken = ++state.dsh.turnToken;
    activeAttachmentUpload?.abort();
    state.activeProjectId = id;
    state.dsh.busy = false;
    updateChatUI();
    if (state.dsh.attachmentProjectId !== id) {
      state.dsh.attachments = [];
      state.dsh.attachmentProjectId = id;
      renderChatAttachments();
      renderAttachmentGuidance();
    }
    state.streams.clear();
    renderRailCases();
    renderCaseList();
    try {
      const data = await api(`api/projects/${id}`);
      if (requestToken !== state.dsh.turnToken || state.activeProjectId !== id) return;
      state.activeProject = data.project;
      updateChatHead(data.project);
      renderProjectRadar(data.project);
      renderFeed();
      await initializeDshChat({ initialize: true });
    } catch (error) {
      if (requestToken !== state.dsh.turnToken || state.activeProjectId !== id) return;
      toast(error.message, 'err');
    }
  }
  function updateChatHead(p) {
    const title = $('#chat-head-title');
    title.textContent = p?.title || t('chat.title');
    title.title = p?.title || '';
    $('#chat-head-meta').innerHTML = p ? `<span>${esc(p.projectKey || '未编号')}</span><span class="status-pill">${esc(columnOf(p)?.title || p.status)}</span>${p.product ? `<span class="chat-head-product">${esc(p.product)}</span>` : ''}` : '';
    const policy = p?.assistant || { enabled: true, mode: 'full' };
    $('#assistant-mode-label').textContent = policy.enabled === false ? t('chat.mode.off') : langModeCN(policy.mode);
    renderDashboardContext();
  }
  function dshModelValue(provider, model) { return `${encodeURIComponent(provider)}::${encodeURIComponent(model)}`; }
  function parseDshModelValue(value) {
    const [provider, model] = String(value).split('::');
    return provider && model ? { provider: decodeURIComponent(provider), model: decodeURIComponent(model) } : null;
  }
  function populateDshModelSelect(models) {
    const select = $('#chat-model');
    if (!models) { select.innerHTML = `<option>${state.dshEmbedded ? localizedText('正在读取 DSH 模型…', 'Loading DSH models…') : localizedText('请从 DSH 打开', 'Open from DSH')}</option>`; select.disabled = true; return; }
    const currentValue = dshModelValue(models.current.provider, models.current.model);
    let hasCurrent = false;
    select.innerHTML = models.groups.map((group) => `<optgroup label="${esc(group.name || group.id)}">${(group.models || []).map((model) => {
      const value = dshModelValue(group.id, model.id); if (value === currentValue) hasCurrent = true;
      return `<option value="${esc(value)}">${esc(model.name || model.id)}</option>`;
    }).join('')}</optgroup>`).join('');
    if (!hasCurrent) select.insertAdjacentHTML('afterbegin', `<option value="${esc(currentValue)}">${esc(models.current.model)} · 当前</option>`);
    select.value = currentValue;
    select.title = select.selectedOptions[0]?.textContent || currentValue;
    select.disabled = !models.routable && !models.groups.length;
    $('#model-switch').title = `DSH 原生会话模型 · ${models.current.provider}`;
  }
  function updateDshChrome() {
    const presetName = state.dsh.qaPreset?.name || '测试模式';
    $('#btn-dsh-capabilities').classList.toggle('hidden', !state.dshEmbedded);
    $('#btn-back-dsh').classList.toggle('hidden', !state.dshEmbedded);
    $('#capability-count').textContent = state.dsh.sessionId ? `${state.dsh.skills.length} / ${state.dsh.commands.length}` : '';
    $('#service-status').classList.toggle('offline', !state.dshEmbedded);
    $('#service-status').classList.toggle('standalone', !state.dshEmbedded);
    document.body.classList.toggle('dsh-standalone', !state.dshEmbedded);
    document.body.classList.toggle('dsh-connected', Boolean(state.dsh.sessionId));
    $('#service-status span').textContent = state.dshEmbedded ? `DSH · ${presetName}` : t('service.standalone');
    if (!state.dshEmbedded) $('#channel-note').textContent = localizedText('独立项目管理模式', 'Standalone project mode');
    else if (!state.dsh.sessionId) $('#channel-note').textContent = '首次进入项目时自动绑定文件夹与会话';
    else {
      const model = state.dsh.models?.current?.model;
      $('#channel-note').textContent = `${model || 'DSH'} · ${state.dsh.skills.length} 个技能 · ${state.dsh.commands.length} 个命令`;
    }
    renderAiSummary();
  }
  async function getQaPreset() {
    if (state.dsh.qaPreset) return state.dsh.qaPreset;
    const catalog = await dshRpc('agentPresets/list', {});
    const presets = catalog.presets || [];
    const preset = presets.find((item) => item.id === 'qa')
      || presets.find((item) => /测试|质量|qa|quality|test/i.test(`${item.id} ${item.name} ${item.description || ''}`));
    if (!preset) throw new Error('DSH 中未找到测试模式 preset（id: qa）。请在 dsh-qa 项目内执行 scripts/install-qa-preset.sh 安装，然后重试');
    state.dsh.qaPreset = preset;
    updateDshChrome();
    return preset;
  }
  async function initializeDshChat(options = {}) {
    const { initialize = true, allowSessionChanges = true } = options;
    const turnToken = state.dsh.turnToken;
    const project = state.activeProject;
    updateDshChrome();
    populateDshModelSelect(state.dsh.projectId === project?.id ? state.dsh.models : null);
    const keepCurrentMessages = initialize && state.dsh.projectId === project?.id;
    if (!keepCurrentMessages) renderDshEmpty(
      initialize ? '正在连接本项目的 DSH 测试模式会话…' : '进入对话空间后即可使用 DSH 模型、技能、命令和工具。',
      { state: !project ? 'no-project' : initialize ? 'connecting' : 'ready' },
    );
    updateChatUI();
    if (!initialize || !project) return;
    try {
      const sessionId = await ensureDshProject(project, { allowSessionChanges, token: turnToken });
      if (!sessionId || turnToken !== state.dsh.turnToken || state.activeProjectId !== project.id) return;
      updateChatUI();
    } catch (error) {
      if (turnToken !== state.dsh.turnToken || state.activeProjectId !== project.id) return;
      if (error instanceof DshSessionRecoveryError) {
        await showDshSessionRecovery(error, project);
        return;
      }
      const standalone = !state.dshEmbedded;
      if (!$('#chat-msgs .msg-wrap')) {
        renderDshEmpty('', {
          state: standalone ? 'standalone' : 'error',
          detail: error.message,
        });
      }
      updateChatUI();
      if (!standalone) throw error;
      return;
    }
    if (state.activeProjectId === project.id && state.dsh.projectId === project.id && turnToken === state.dsh.turnToken) {
      $('.dsh-session-recovery', $('#chat-msgs'))?.remove();
      await renderDshHistory(turnToken);
    }
  }
  async function ensureDshProject(p = state.activeProject, { allowSessionChanges = true, token = state.dsh.turnToken } = {}) {
    if (!p) throw new Error('请先选择项目');
    if (!state.dshEmbedded) throw new Error('请从 DSH 侧边栏打开“质量工作台”');
    if (allowSessionChanges && state.dsh.projectId === p.id && state.dsh.sessionId && state.dsh.models) return state.dsh.sessionId;
    const projectId = p.id;
    const stillOwned = () => token === state.dsh.turnToken && state.activeProjectId === projectId;
    const qaPreset = await getQaPreset();
    if (!stillOwned()) return null;
    const attachments = state.dsh.attachmentProjectId === projectId ? state.dsh.attachments || [] : [];
    state.dsh = { projectId, sessionId: '', historySessionIds: [], skills: [], commands: [], models: null, qaPreset, busy: false, turnToken: token, attachments, attachmentProjectId: projectId };
    updateDshChrome();
    if (!p.workspacePath) {
      const workspace = await api(`api/projects/${projectId}/workspace`, { method: 'POST', body: {} });
      p.workspacePath = workspace.path;
    }
    if (!stillOwned()) return null;
    let sessionId = p.dshSessionId || '';
    let archivedSessionIds = Array.isArray(p.dshSessionHistory) ? [...p.dshSessionHistory] : [];
    const sessionItems = await readDshSessionList();
    if (!stillOwned()) return null;
    let models;
    let needsNewSession = !sessionId;
    let replacedIncompatibleSession = false;
    let sessionToArchive = '';
    if (sessionId) {
      let linked = findBoundDshSession(sessionItems, sessionId);
      if (allowSessionChanges && linked.blank === true && archivedSessionIds.length === 0) {
        const recovered = findDshHistoricalSession({
          items: sessionItems,
          linkedSessionId: linked.sessionId,
          workspacePath: p.workspacePath,
          qaPresetId: qaPreset.id,
        });
        if (recovered) {
          const abandonedSessionId = linked.sessionId;
          const nextHistory = [...new Set([...archivedSessionIds, abandonedSessionId])];
          await api(`api/projects/${projectId}`, { method: 'PATCH', body: { dshSessionId: recovered.sessionId, dshSessionHistory: nextHistory } });
          sessionId = recovered.sessionId;
          p.dshSessionId = recovered.sessionId;
          p.dshSessionHistory = nextHistory;
          archivedSessionIds = nextHistory;
          linked = recovered;
          toast('已恢复本项目原有 DSH 对话历史', 'ok');
        }
      }
      const binding = planDshSessionBinding({ linked, qaPresetId: qaPreset.id });
      if (!allowSessionChanges && binding.action !== 'reuse') {
        throw new DshSessionRecoveryError('requires-new-chat', '当前 DSH 会话无法直接恢复，请确认后新建一个对话。');
      }
      if (binding.action === 'create') {
        // Do not mutate a historical session. The new QA session is created
        // below and the project pointer is updated only after creation works.
        sessionToArchive = binding.previousSessionId || sessionId;
        sessionId = '';
        needsNewSession = true;
        replacedIncompatibleSession = binding.reason === 'incompatible-history';
      } else {
        models = await dshRpc('models/catalog', {});
        if (binding.action === 'switch-preset') {
          await dshRpc('agentPresets/select', { agentId: sessionId, agentPreset: qaPreset.id });
          models = await dshRpc('models/catalog', {});
          toast(`本项目已切换为 DSH ${qaPreset.name}`, 'ok');
        }
      }
    }
    if (!sessionId && !allowSessionChanges) {
      throw new DshSessionRecoveryError('unbound', '本项目当前没有绑定 DSH 会话。');
    }
    if (!stillOwned()) return null;
    const historicalSessions = findDshHistoricalSessions({
      items: sessionItems,
      linkedSessionId: sessionId,
      workspacePath: p.workspacePath,
      qaPresetId: qaPreset.id,
    });
    const historySessionIds = mergeDshHistorySessionIds({
      archivedSessionIds,
      discoveredSessionIds: historicalSessions.map((item) => item.sessionId),
      sessionToArchive,
      currentSessionId: sessionId,
    });
    if (allowSessionChanges && historySessionIds.some((id) => !archivedSessionIds.includes(id))) {
      const nextArchivedSessionIds = [...new Set([...archivedSessionIds, ...historySessionIds])];
      await api(`api/projects/${projectId}`, { method: 'PATCH', body: { dshSessionHistory: nextArchivedSessionIds } });
      p.dshSessionHistory = nextArchivedSessionIds;
      archivedSessionIds = nextArchivedSessionIds;
    }
    if (!stillOwned()) return null;
    if (needsNewSession) {
      const created = await dshRpc('session/create', { request: { cwd: p.workspacePath, agentPreset: qaPreset.id } });
      sessionId = created.sessionId;
      await dshRpc('session/rename', { request: { sessionId, title: `质量｜${p.title}` } }).catch(() => {});
      if (sessionToArchive && !archivedSessionIds.includes(sessionToArchive)) archivedSessionIds = [...archivedSessionIds, sessionToArchive];
      await api(`api/projects/${projectId}`, { method: 'PATCH', body: { dshSessionId: sessionId, dshSessionHistory: archivedSessionIds } });
      p.dshSessionId = sessionId;
      p.dshSessionHistory = archivedSessionIds;
      models = await dshRpc('models/catalog', {});
      if (replacedIncompatibleSession) toast(`原 DSH 会话已保留，已新建并绑定 DSH ${qaPreset.name} 会话`, 'ok');
    }
    if (!stillOwned()) return null;
    const [skillResult, commandResult] = await Promise.all([
      dshRpc('skills/list', { request: { sessionId } }),
      dshRpc('commands/list', { agentId: sessionId }),
    ]);
    if (!stillOwned()) return null;
    state.dsh.projectId = projectId;
    state.dsh.sessionId = sessionId;
    state.dsh.historySessionIds = historySessionIds;
    state.dsh.models = models;
    state.dsh.skills = skillResult.skills || [];
    state.dsh.commands = commandResult || [];
    await loadSkillCatalog().catch(() => {});
    populateDshModelSelect(models);
    updateDshChrome();
    return sessionId;
  }
  function formatAttachmentSize(bytes) {
    const size = Math.max(0, Number(bytes) || 0);
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(size < 10 * 1024 ? 1 : 0)} KB`;
    return `${(size / (1024 * 1024)).toFixed(size < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  }
  function attachmentTypeLabel(attachment) {
    if (attachment.kind === 'image') return 'IMG';
    const extension = String(attachment.name || '').match(/\.([a-z0-9]{1,5})$/i)?.[1];
    return extension ? extension.toUpperCase() : 'FILE';
  }
  function attachmentChipHtml(attachment, removable = false) {
    const name = attachment.name || label('未命名附件', 'Untitled attachment');
    const title = `${name}${attachment.mediaType ? ` · ${attachment.mediaType}` : ''} · ${formatAttachmentSize(attachment.bytes)}`;
    return `<span class="attachment-chip" title="${esc(title)}"><span class="attachment-type" aria-hidden="true">${esc(attachmentTypeLabel(attachment))}</span><span class="attachment-name">${esc(name)}</span><small>${formatAttachmentSize(attachment.bytes)}</small>${removable ? `<button class="attachment-remove" type="button" data-attachment-id="${esc(attachment.id)}" aria-label="${esc(label(`移除 ${name}`, `Remove ${name}`))}" title="${esc(label('移除附件', 'Remove attachment'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>` : ''}</span>`;
  }
  function displayDraftAttachment(draft) {
    return {
      id: draft.id,
      kind: isDshInlineImage(draft.file) ? 'image' : 'file',
      name: draft.file?.name || '',
      bytes: Number(draft.file?.size) || 0,
      mediaType: draft.file?.type || '',
    };
  }
  function renderChatAttachments() {
    const container = $('#chat-attachments');
    if (!container) return;
    container.innerHTML = state.dsh.attachments.map((draft) => attachmentChipHtml(displayDraftAttachment(draft), true)).join('');
    $$('.attachment-remove', container).forEach((button) => button.addEventListener('click', () => {
      if (state.dsh.busy || sendingMessage) return;
      state.dsh.attachments = state.dsh.attachments.filter((draft) => draft.id !== button.dataset.attachmentId);
      attachmentFeedback = { message: '', kind: '' };
      renderChatAttachments();
      renderAttachmentGuidance();
    }));
  }
  function renderAttachmentGuidance() {
    const guidance = $('#attachment-guidance');
    const attachButton = $('#btn-attach');
    const fileInput = $('#chat-file-input');
    if (!guidance || !attachButton || !fileInput) return;
    const unavailable = !state.dshEmbedded
      ? label('对话和附件需要 DSH 原生会话，请从 DSH 侧边栏打开工作台。', 'Chat and attachments require a native DSH session. Open the Workbench from the DSH sidebar.')
      : !state.activeProjectId
        ? label('请先选择一个项目，再添加附件。', 'Select a project before adding attachments.')
        : '';
    const message = unavailable || attachmentFeedback.message;
    guidance.textContent = message;
    guidance.classList.toggle('hidden', !message);
    guidance.classList.toggle('error', !unavailable && attachmentFeedback.kind === 'error');
    const isError = attachmentFeedback.kind === 'error' && !unavailable;
    guidance.setAttribute('role', isError ? 'alert' : 'status');
    guidance.setAttribute('aria-live', isError ? 'assertive' : 'polite');
    attachButton.disabled = Boolean(unavailable) || state.dsh.busy || sendingMessage;
    attachButton.title = unavailable || label('添加附件', 'Add attachments');
    attachButton.setAttribute('aria-label', currentLang() === 'en' ? 'Add attachments' : '添加附件');
    fileInput.setAttribute('aria-label', currentLang() === 'en' ? 'Choose chat attachments' : '选择对话附件');
    fileInput.disabled = attachButton.disabled;
  }
  function setAttachmentFeedback(message, kind = 'error') {
    attachmentFeedback = { message: String(message || ''), kind };
    renderAttachmentGuidance();
  }
  function addAttachmentFiles(files) {
    const selected = Array.from(files || []);
    if (!selected.length) return;
    if (state.dsh.attachmentProjectId !== state.activeProjectId) {
      state.dsh.attachments = [];
      state.dsh.attachmentProjectId = state.activeProjectId;
    }
    const drafts = state.dsh.attachments;
    try {
      validateDshAttachmentBatch([...drafts.map((draft) => draft.file), ...selected]);
      const makeId = () => globalThis.crypto?.randomUUID?.() || `attachment-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      state.dsh.attachments = [...drafts, ...selected.map((file) => ({ id: makeId(), file }))];
      attachmentFeedback = { message: '', kind: '' };
      renderChatAttachments();
      renderAttachmentGuidance();
    } catch (error) {
      setAttachmentFeedback(error.message, 'error');
      toast(error.message, 'err');
    }
  }
  function clearSubmittedDrafts(drafts) {
    const submitted = new Set(drafts);
    state.dsh.attachments = state.dsh.attachments.filter((draft) => !submitted.has(draft));
    const input = $('#chat-input');
    input.value = '';
    autoGrow(input);
    renderSlashSuggestions();
    attachmentFeedback = { message: '', kind: '' };
    renderChatAttachments();
    renderAttachmentGuidance();
  }
  function appendUserMsg(text, scroll = true, attachments = []) {
    const wrap = document.createElement('div');
    wrap.className = 'msg-wrap user';
    const chips = attachments.length ? `<div class="attachment-chips message-attachments">${attachments.map((attachment) => attachmentChipHtml(attachment)).join('')}</div>` : '';
    wrap.innerHTML = `<div class="msg user">${text ? `<div class="msg-text">${esc(text)}</div>` : ''}${chips}</div>`;
    $('#chat-msgs').appendChild(wrap); if (scroll) scrollChat();
  }
  function appendAiMsg(text, scroll = true, kind = '') {
    const wrap = document.createElement('div');
    wrap.className = 'msg-wrap ai';
    const message = document.createElement('div');
    message.className = 'msg ai';
    if (kind === 'dsh' || kind === 'command') message.classList.add(kind);
    if (kind === 'dsh') {
      wrap.classList.add('dsh');
      const header = document.createElement('div');
      header.className = 'msg-dsh-head';
      const mark = document.createElement('span');
      mark.className = 'msg-dsh-mark';
      mark.textContent = 'D';
      const label = document.createElement('span');
      label.className = 'msg-dsh-label';
      label.textContent = 'DSH Agent';
      header.append(mark, label);
      if (!scroll) {
        const tag = document.createElement('span');
        tag.className = 'msg-dsh-tag';
        tag.textContent = currentLang() === 'en' ? 'Previous reply' : '历史回复';
        header.append(tag);
      }
      const content = document.createElement('div');
      content.className = 'msg-content msg-markdown';
      content.innerHTML = renderMarkdown(text);
      message.append(header, content);
    } else {
      message.textContent = text;
    }
    wrap.append(message);
    $('#chat-msgs').appendChild(wrap); if (scroll) scrollChat();
    return message;
  }
  function setAiMsgText(message, text) {
    const content = $('.msg-content', message);
    if (content) content.innerHTML = renderMarkdown(text);
    else message.textContent = text;
  }
  function appendToolMsg(label) {
    const wrap = document.createElement('div');
    wrap.className = 'msg-wrap ai'; wrap.innerHTML = `<div class="msg toolbox">AI 正在执行：${esc(label)}</div>`;
    $('#chat-msgs').appendChild(wrap); scrollChat();
  }
  function scrollChat() { const el = $('#chat-msgs'); el.scrollTop = el.scrollHeight; }
  function renderDshEmpty(message, { state: requestedState = 'ready', detail = '' } = {}) {
    const en = currentLang() === 'en';
    const displayState = state.activeProject ? requestedState : 'no-project';
    const copy = {
      'no-project': {
        title: en ? 'Choose a project to start' : '先选择一个项目',
        body: en ? 'Conversations, files and test history are kept with each project.' : '每个项目都有独立的对话、文件和测试记录。',
      },
      connecting: {
        title: en ? 'Connecting to this project' : '正在连接项目会话',
        body: en ? 'DSH Test Mode is connecting to this project session…' : message,
      },
      standalone: {
        title: en ? 'Open this page from DSH to chat' : '请从 DSH 侧边栏打开工作台',
        body: en ? 'Project management is available here. DSH chat, models, skills and commands require the DSH Workbench.' : '当前是独立项目管理模式；对话、模型、技能和命令请从 DSH 侧边栏进入。',
      },
      error: {
        title: en ? 'Could not connect to DSH' : '暂时无法连接 DSH',
        body: en ? 'Check that DSH is running, then try again.' : '请检查 DSH 运行状态，然后重试。',
      },
      ready: {
        title: en ? 'DSH Test Mode' : 'DSH 测试模式',
        body: en ? 'Enter the chat space to use DSH models, skills, commands and tools.' : message,
      },
    }[displayState] || { title: en ? 'DSH Test Mode' : 'DSH 测试模式', body: message };
    const fallbackPrompts = en
      ? ['/qa-testcase-generator Generate test cases from a requirement', '/qa-defect-analysis Analyze defects and suggest root causes', 'Outline this project’s test scope and list next steps', '/plan Create a test execution plan for this project']
      : ['/qa-testcase-generator 为需求生成测试用例', '/qa-defect-analysis 分析缺陷并给根因建议', '梳理本项目测试范围并列出下一步', '/plan 为本项目制定测试执行计划'];
    const showPrompts = displayState === 'ready' && Boolean(state.activeProject);
    const installed = showPrompts ? (state.skillCatalog.skills || []).filter((skill) => skill.installed).slice(0, 4) : [];
    const prompts = installed.map((skill) => {
      const label = en
        ? `Perform ${skill.title.toLowerCase()} and output the corresponding document`
        : `进行${skill.title}，输出对应的文档`;
      return { value: `/${skill.name}`, label: `/${skill.name} · ${label}` };
    });
    if (showPrompts) fallbackPrompts.slice(installed.length, 4).forEach((prompt) => prompts.push({ value: prompt, label: prompt }));
    const actions = displayState === 'no-project'
      ? `<div class="chat-empty-actions"><button class="btn secondary" type="button" data-empty-select-project>${en ? 'Choose a project' : '打开项目列表'}</button><button class="btn primary" type="button" data-empty-create-project>${en ? 'Create a project' : '新建项目'}</button></div>`
      : displayState === 'error'
        ? `<div class="chat-empty-actions"><button class="btn primary" type="button" data-empty-retry>${en ? 'Retry connection' : '重试连接'}</button></div>${detail ? `<details class="chat-empty-detail"><summary>${en ? 'Connection details' : '查看连接详情'}</summary><p>${esc(detail)}</p></details>` : ''}`
        : '';
    const promptsMarkup = showPrompts
      ? `<div class="prompt-grid">${prompts.map((prompt) => `<button class="prompt-chip dsh-prompt" type="button" data-prompt="${esc(prompt.value)}">${esc(prompt.label)}</button>`).join('')}</div>`
      : '';
    $('#chat-msgs').innerHTML = `<div class="chat-empty chat-empty-${displayState}"><span class="ai-orb">DSH</span><h3>${copy.title}</h3><p>${esc(copy.body)}</p>${actions}${promptsMarkup}</div>`;
    $$('.dsh-prompt', $('#chat-msgs')).forEach((button) => button.addEventListener('click', () => { $('#chat-input').value = button.dataset.prompt; $('#chat-input').focus(); autoGrow($('#chat-input')); renderSlashSuggestions(); }));
    $('[data-empty-select-project]', $('#chat-msgs'))?.addEventListener('click', () => {
      if (window.matchMedia('(max-width: 1220px)').matches) {
        document.body.classList.add('mobile-cases-open');
        document.body.classList.remove('mobile-context-open');
        syncAssistantPanelAccessibility();
        $('#btn-mobile-cases')?.focus();
      } else {
        ($('#case-list .case-item') || $('#btn-new-case-side'))?.focus();
      }
    });
    $('[data-empty-create-project]', $('#chat-msgs'))?.addEventListener('click', () => openNewProject(false));
    $('[data-empty-retry]', $('#chat-msgs'))?.addEventListener('click', async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try { await initializeDshChat({ initialize: true }); }
      catch (error) { toast(error.message, 'err'); }
      finally { if (button.isConnected) button.disabled = false; }
    });
  }
  function contentText(content) { return (Array.isArray(content) ? content : []).filter((block) => block?.type === 'text').map((block) => block.text || '').join('\n').trim(); }
  function dshRows(events) {
    const rows = [];
    const commands = new Map();
    for (const entry of [...events].sort((a, b) => a.event.seq - b.event.seq)) {
      const event = entry.event;
      if (event.type === 'user/message') {
        const message = event.data?.message;
        if (message?.source?.kind !== 'user') continue;
        const content = message.content;
        const text = contentText(content);
        const attachments = extractDshMessageAttachments(content);
        if (text || attachments.length) rows.push({ role: 'user', text, attachments });
      } else if (event.type === 'assistant/message') {
        const text = contentText(event.data?.message?.content);
        if (text) rows.push({ role: 'assistant', text, kind: 'dsh' });
      } else if (event.type === 'command/run') {
        const data = event.data || {};
        commands.set(data.commandId, data);
        rows.push({ role: 'user', text: `/${data.name || 'command'}${data.args ? ` ${data.args}` : ''}` });
      } else if (event.type === 'command/done') {
        const data = event.data || {};
        const started = commands.get(data.commandId);
        rows.push({ role: 'assistant', kind: 'command', text: data.text || (data.kind === 'error' ? '命令执行失败' : `/${started?.name || 'command'} 已执行`) });
        commands.delete(data.commandId);
      }
    }
    for (const command of commands.values()) rows.push({ role: 'assistant', kind: 'command', text: `/${command.name} 正在执行…` });
    return rows;
  }
  async function renderDshHistory(expectedTurnToken = state.dsh.turnToken) {
    if (!state.dsh.sessionId) return renderDshEmpty('尚未绑定 DSH 会话。');
    const container = $('#chat-msgs');
    const projectId = state.dsh.projectId;
    const sessionId = state.dsh.sessionId;
    let archivedHistoryUnavailable = false;
    const sessionIds = [...new Set([
      ...(state.dsh.historySessionIds || []),
      sessionId,
    ])].filter(Boolean);
    const histories = await Promise.all(sessionIds.map(async (sessionId) => {
      try {
        return await dshHistory(sessionId, 30);
      } catch (error) {
        if (sessionId === state.dsh.sessionId) throw error;
        archivedHistoryUnavailable = true;
        return { events: [] };
      }
    }));
    if (projectId !== state.dsh.projectId || sessionId !== state.dsh.sessionId || expectedTurnToken !== state.dsh.turnToken || projectId !== state.activeProjectId) return;
    if (archivedHistoryUnavailable && container.querySelector('.msg-wrap')) return;
    const rows = histories.flatMap((history) => dshRows(history.events || []));
    if (!rows.length) return renderDshEmpty(`已绑定本项目文件夹。输入“/”可选择 ${state.dsh.skills.length} 个技能或 ${state.dsh.commands.length} 个命令。`);
    renderDshRows(rows);
  }
  function renderDshRows(rows) {
    const container = $('#chat-msgs');
    container.innerHTML = '';
    rows.forEach((row) => row.role === 'user' ? appendUserMsg(row.text, false, row.attachments || []) : appendAiMsg(row.text, false, row.kind));
    scrollChat();
  }
  async function showDshSessionRecovery(error, project = state.activeProject) {
    if (!project || state.activeProjectId !== project.id) return;
    const container = $('#chat-msgs');
    if (!container.querySelector('.msg-wrap') && project.dshSessionId) {
      try {
        const history = await dshHistory(project.dshSessionId, 30);
        if (state.activeProjectId !== project.id) return;
        const rows = dshRows(history.events || []);
        if (rows.length) renderDshRows(rows);
      } catch { /* Keep any history already rendered; the recovery card explains the DSH connection issue. */ }
    }
    if (state.activeProjectId !== project.id) return;
    const existingCard = $('.dsh-session-recovery', container);
    if (existingCard) existingCard.remove();
    if (!container.querySelector('.msg-wrap')) $('.chat-empty', container)?.remove();

    const en = currentLang() === 'en';
    const recoveryCopy = {
      missing: {
        title: en ? 'The DSH session bound to this project was not found' : '未找到本项目绑定的 DSH 会话',
        body: en ? 'The current DSH session list does not include this project’s linked session. The original conversation may still be available in another DSH profile or history.' : '当前 DSH 会话列表中没有这条项目绑定会话。原对话可能仍在其他 DSH 配置或历史记录中。',
        detail: en ? 'DSH returned a session list, but none matched the session ID saved for this project. Check whether DSH Desktop is using the original profile.' : `已读取 DSH 会话列表，但没有匹配项目保存的绑定会话。${error.message || ''} 请确认 DSH Desktop 仍使用原来的配置。`,
      },
      unbound: {
        title: en ? 'This project has no linked DSH session' : '本项目尚未绑定 DSH 会话',
        body: en ? 'The session list is readable, but this project has no saved session to reconnect to.' : '已成功读取 DSH 会话列表，但项目没有已保存的会话可供重新连接。',
        detail: en ? 'Retry only checks the saved project binding. Create a new DSH chat to link a session to this project.' : '重新检查只会检查项目已有绑定。确认新建 DSH 对话后，才会为本项目绑定新会话。',
      },
      'requires-new-chat': {
        title: en ? 'The linked DSH session needs a new chat' : '当前 DSH 会话无法直接恢复',
        body: en ? 'The session list is readable, but the linked session cannot be reused in QA mode.' : '已成功读取 DSH 会话列表，但当前绑定会话无法直接用于测试模式。',
        detail: en ? 'Retry only checks the existing session. Create a new DSH chat to continue; the original conversation will remain in history.' : '重新检查不会更改现有会话。确认新建 DSH 对话后即可继续，原会话仍会保留在历史记录中。',
      },
      unavailable: {
        title: en ? 'The DSH session list is temporarily unavailable' : '暂时无法读取 DSH 会话列表',
        body: en ? 'DSH did not return a usable session list, so the workbench cannot confirm whether the bound session is available.' : 'DSH 暂时没有返回可用的会话列表，因此工作台无法判断绑定会话是否可用。',
        detail: en ? `Session list request failed: ${error.message || 'unknown error'}. Check that DSH is running and connected to the original profile, then check again.` : `会话列表请求失败：${error.message || '未知错误'}。请检查 DSH 是否正常运行、是否连接原来的配置，然后重新检查。`,
      },
    };
    const copy = recoveryCopy[error.kind] || recoveryCopy.unavailable;
    const card = document.createElement('article');
    card.className = 'dsh-session-recovery';
    card.setAttribute('role', 'alert');
    card.setAttribute('aria-labelledby', 'dsh-session-recovery-title');
    card.innerHTML = `<div class="dsh-recovery-title-row"><span class="dsh-recovery-icon" aria-hidden="true">!</span><div class="dsh-recovery-copy"><h3 id="dsh-session-recovery-title"></h3><p></p></div></div><div class="dsh-recovery-actions"><button class="btn primary sm" type="button" data-recovery-retry></button><button class="btn sm" type="button" data-recovery-new></button></div><p class="dsh-recovery-footnote"></p><details class="dsh-recovery-detail"><summary></summary><p></p></details>`;
    $('.dsh-recovery-copy h3', card).textContent = copy.title;
    $('.dsh-recovery-copy p', card).textContent = copy.body;
    $('.dsh-recovery-footnote', card).textContent = en
      ? 'Your current input was not sent. The project binding is unchanged; the original conversation was not deleted and your draft is kept.'
      : '当前输入未发送，项目绑定未更改。原会话没有被删除，输入和附件草稿均已保留。';
    $('.dsh-recovery-detail summary', card).textContent = en ? 'Details and troubleshooting' : '查看原因与排查建议';
    $('.dsh-recovery-detail p', card).textContent = copy.detail;
    const retryButton = $('[data-recovery-retry]', card);
    const newButton = $('[data-recovery-new]', card);
    const setRecoveryButtonsDisabled = (disabled) => {
      retryButton.disabled = disabled;
      newButton.disabled = disabled;
    };
    retryButton.textContent = en ? 'Check again' : '重新检查';
    newButton.textContent = en ? 'Create a new DSH chat' : '新建 DSH 对话';
    retryButton.addEventListener('click', async () => {
      setRecoveryButtonsDisabled(true);
      try { await initializeDshChat({ initialize: true, allowSessionChanges: false }); }
      catch (retryError) {
        if (state.activeProjectId === project.id) toast(retryError.message, 'err');
      }
      finally {
        setRecoveryButtonsDisabled(false);
      }
    });
    newButton.addEventListener('click', async () => {
      if (!await confirmAction(en
        ? 'A new DSH chat will be created for this project. The original conversation will be kept in history. Continue?'
        : '将为当前项目新建一个独立的 DSH 对话。原会话不会删除，仍会保留在历史记录中。要继续吗？', {
        title: en ? 'Create a new DSH chat' : '新建 DSH 对话',
        confirmLabel: en ? 'Create chat' : '新建对话',
      })) return;
      setRecoveryButtonsDisabled(true);
      try {
        await createFreshDshSession(project);
        await initializeDshChat({ initialize: true });
        toast(en ? 'A new DSH chat is linked to this project' : '已新建并绑定 DSH 测试模式对话', 'ok');
      } catch (newError) {
        toast(newError.message, 'err');
      } finally {
        setRecoveryButtonsDisabled(false);
      }
    });
    container.appendChild(card);
    scrollChat();
  }
  async function sendMessage() {
    const input = $('#chat-input');
    const text = input.value.trim();
    const hasAttachments = state.dsh.attachments.length > 0;
    if ((!text && !hasAttachments) || !state.activeProjectId || state.dsh.busy || sendingMessage) return;
    if (hasAttachments && state.dsh.attachmentProjectId !== state.activeProjectId) {
      state.dsh.attachments = [];
      state.dsh.attachmentProjectId = state.activeProjectId;
      renderChatAttachments();
      const message = label('项目已切换，旧项目附件草稿已清除，请重新选择。', 'The project changed, so its attachment draft was cleared. Select the files again.');
      setAttachmentFeedback(message, 'error');
      toast(message, 'err');
      return;
    }
    if (!state.dshEmbedded) {
      const message = label('附件与 DSH 对话需要从 DSH 侧边栏打开工作台。', 'Attachments and DSH chat require opening the Workbench from the DSH sidebar.');
      setAttachmentFeedback(message, 'error');
      toast(message, 'err');
      return;
    }
    try { validateDshAttachmentBatch(state.dsh.attachments.map((draft) => draft.file)); }
    catch (error) { setAttachmentFeedback(error.message, 'error'); toast(error.message, 'err'); return; }
    return sendDshMessage(text);
  }
  async function sendDshMessage(text) {
    const project = state.activeProject;
    const projectId = state.activeProjectId;
    if (!project || project.id !== projectId) return;
    const drafts = [...state.dsh.attachments];
    const token = ++state.dsh.turnToken;
    const uploadController = new AbortController();
    activeAttachmentUpload = uploadController;
    let accepted = false;
    sendingMessage = true;
    updateChatUI();
    try {
      const hasRecoveryCard = Boolean($('.dsh-session-recovery', $('#chat-msgs')));
      const sessionId = await ensureDshProject(project, { allowSessionChanges: !hasRecoveryCard, token });
      if (!sessionId || token !== state.dsh.turnToken || projectId !== state.activeProjectId) return;
      if (state.dsh.projectId !== projectId || state.dsh.sessionId !== sessionId) return;
      if (drafts.length && state.dsh.attachmentProjectId !== projectId) return;
      const commandName = text.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\s|$)/i)?.[1]?.toLowerCase();
      const command = commandName && state.dsh.commands.find((item) => item.name === commandName);
      if (command && drafts.length && !command.input?.attachments) {
        throw new Error(label(`命令 /${command.name} 未声明支持附件，请移除附件后重试。`, `/${command.name} does not accept attachments. Remove them and retry.`));
      }
      state.dsh.busy = true;
      updateChatUI();
      const attachmentParts = await prepareDshAttachmentParts(drafts, {
        sessionId,
        uploadFile: (activeSessionId, file) => uploadDshFile(globalThis.fetch.bind(globalThis), activeSessionId, file, { signal: uploadController.signal }),
      });
      if (token !== state.dsh.turnToken || projectId !== state.activeProjectId) return;
      if (command) {
        const execution = await dshRpc('commands/execute', createCommandExecuteArgs(sessionId, text, attachmentParts));
        if (token !== state.dsh.turnToken || projectId !== state.activeProjectId) return;
        const result = execution?.result;
        if (!result) throw new Error(label(`DSH 命令 /${command.name} 未执行，请刷新命令列表后重试。`, `/${command.name} was not executed. Refresh the command list and retry.`));
        if (result.kind !== 'success') {
          appendAiMsg(result.text || `/${command.name} 执行失败`, true, 'command');
          throw new Error(result.text || `/${command.name} 执行失败`);
        }
        accepted = true;
        clearSubmittedDrafts(drafts);
        appendUserMsg(text, true, drafts.map(displayDraftAttachment));
        const pending = appendAiMsg(`/${command.name} 正在执行…`, true, 'command');
        pending.textContent = result?.text || (result?.kind === 'error' ? '命令执行失败' : `/${command.name} 已执行`);
        toast(`DSH 命令 /${command.name} 已执行`, 'ok');
      } else {
        const before = await dshHistory(sessionId, 1);
        if (token !== state.dsh.turnToken || projectId !== state.activeProjectId) return;
        const afterSeq = Math.max(-1, ...(before.events || []).map((entry) => entry.event.seq));
        const requestId = globalThis.crypto?.randomUUID?.() || `dshqa-prompt-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const content = [...(text ? [{ type: 'text', text }] : []), ...attachmentParts];
        await dshRpc('session/prompt', { request: { requestId, sessionId, mode: 'queue', content, clientTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } });
        if (token !== state.dsh.turnToken || projectId !== state.activeProjectId) return;
        accepted = true;
        clearSubmittedDrafts(drafts);
        appendUserMsg(text, true, drafts.map(displayDraftAttachment));
        const pending = appendAiMsg(t('chat.reading'), true, 'dsh');
        const answer = await waitForDshTurn(sessionId, afterSeq, pending, token);
        if (token === state.dsh.turnToken && projectId === state.activeProjectId) setAiMsgText(pending, answer || '本轮已完成（无文本回复）');
      }
    } catch (error) {
      if (token !== state.dsh.turnToken || projectId !== state.activeProjectId) return;
      const recoveryError = error instanceof DshSessionRecoveryError ? error : await checkDshSessionRecovery(project);
      if (token !== state.dsh.turnToken || projectId !== state.activeProjectId) return;
      if (recoveryError) {
        await showDshSessionRecovery(recoveryError, project);
        return;
      }
      let message = error.message;
      if (error.details?.reason === 'FILE_NOT_STAGED') {
        for (const draft of drafts) {
          delete draft.receiptId;
          delete draft.receiptFile;
          delete draft.receiptSessionId;
        }
        message = label('DSH 附件暂存已失效；草稿已保留，重试时会重新上传。', 'The DSH attachment receipt expired. Your draft is kept and will be re-uploaded on retry.');
      }
      if (projectId === state.activeProjectId) {
        setAttachmentFeedback(message, 'error');
        if (accepted) appendAiMsg(`DSH 调用失败：${error.message}`, true, 'dsh');
      }
      toast(message, 'err');
    } finally {
      if (activeAttachmentUpload === uploadController) activeAttachmentUpload = null;
      sendingMessage = false;
      if (projectId === state.activeProjectId && token === state.dsh.turnToken) state.dsh.busy = false;
      updateChatUI();
    }
  }
  async function waitForDshTurn(sessionId, afterSeq, pending, token) {
    const startedAt = Date.now();
    while (Date.now() - startedAt < 30 * 60 * 1000) {
      if (token !== state.dsh.turnToken) throw new Error('已切换项目或对话通道，DSH 会话仍会在后台继续');
      await new Promise((resolve) => setTimeout(resolve, 900));
      const history = await dshHistory(sessionId, 6);
      const fresh = (history.events || []).filter((entry) => entry.event.seq > afterSeq);
      const tools = fresh.filter((entry) => entry.event.type === 'tool/call');
      if (tools.length) {
        const last = tools.at(-1);
        const toolName = last.view?.view?.title || last.event.data?.name || last.event.data?.call?.name || '工具';
        setAiMsgText(pending, `${t('chat.executing')} ${toolName}（${t('chat.executingTip')}）`);
      }
      const assistant = [...fresh].reverse().find((entry) => entry.event.type === 'assistant/message');
      const ended = fresh.some((entry) => entry.event.type === 'turn/end');
      if (ended) return contentText(assistant?.event?.data?.message?.content);
    }
    throw new Error('DSH 任务仍在运行，可稍后重新打开本项目查看结果');
  }
  async function stopChat() {
    if (!state.activeProjectId) return;
    try {
      const sessionId = state.dsh.sessionId;
      state.dsh.turnToken += 1;
      activeAttachmentUpload?.abort();
      state.dsh.busy = false;
      updateChatUI();
      if (sessionId) await dshRpc('session/cancel', { request: { sessionId } });
      toast('已请求停止 DSH 当前任务', 'ok');
    }
    catch (error) { toast(error.message, 'err'); }
  }
  function autoGrow(el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 130) + 'px'; }
  function updateChatUI() {
    const busy = state.dsh.busy || sendingMessage;
    document.body.classList.toggle('dsh-busy', busy);
    $('#chat-msgs')?.setAttribute('aria-busy', String(busy));
    const unavailable = !state.dshEmbedded || !state.activeProjectId;
    $('#chat-input').disabled = unavailable || busy;
    $('#chat-input').placeholder = busy
      ? t('chat.input.busy')
      : !state.dshEmbedded
        ? label('请从 DSH 打开后对话', 'Open from DSH to chat')
        : !state.activeProjectId
          ? label('先选择或新建一个项目', 'Choose or create a project first')
          : t('chat.input.placeholder');
    $('#btn-send').disabled = unavailable || busy;
    $$('.attachment-remove', $('#chat-attachments')).forEach((button) => { button.disabled = busy; });
    renderAttachmentGuidance();
    $('#btn-stop').classList.toggle('hidden', !busy);
  }
  function capabilityRows() {
    return [
      ...state.dsh.skills.map((item) => ({ ...item, kind: '技能' })),
      ...state.dsh.commands.map((item) => ({ ...item, kind: '命令' })),
    ];
  }
  function chooseCapability(name) {
    $('#chat-input').value = `/${name} `;
    autoGrow($('#chat-input')); $('#chat-input').focus();
    $('#slash-suggestions').classList.add('hidden');
  }
  function renderSlashSuggestions() {
    const panel = $('#slash-suggestions');
    const value = $('#chat-input').value;
    if (!value.trimStart().startsWith('/') || !state.dsh.sessionId) { panel.classList.add('hidden'); panel.innerHTML = ''; return; }
    const query = value.trimStart().slice(1).split(/\s/, 1)[0].toLowerCase();
    const rows = filterSlashCapabilities(capabilityRows(), query);
    if (!rows.length) { panel.classList.add('hidden'); return; }
    panel.innerHTML = rows.map((item) => `<button class="slash-suggestion" data-capability="${esc(item.name)}" type="button"><code>/${esc(item.name)}</code><span>${esc(item.description || item.input?.hint || '')}</span><em>${item.kind}</em></button>`).join('');
    panel.classList.remove('hidden');
    $$('[data-capability]', panel).forEach((button) => button.addEventListener('click', () => chooseCapability(button.dataset.capability)));
  }
  async function readDshSessionList() {
    let sessions;
    try {
      sessions = await dshRpc('session/list', { _request: {} });
    } catch (error) {
      throw new DshSessionRecoveryError('unavailable', error.message || 'DSH 会话列表暂不可读');
    }
    if (!Array.isArray(sessions?.items)) {
      throw new DshSessionRecoveryError('unavailable', 'DSH session/list 未返回可用的会话列表');
    }
    return sessions.items;
  }
  function findBoundDshSession(sessionItems, sessionId) {
    const linked = sessionItems.find((item) => item.sessionId === sessionId);
    if (!linked) throw new DshSessionRecoveryError('missing', 'DSH 已返回会话列表，但其中没有项目当前绑定的会话。');
    return linked;
  }
  async function checkDshSessionRecovery(project) {
    const sessionId = state.dsh.projectId === project?.id ? state.dsh.sessionId || project.dshSessionId : project?.dshSessionId;
    if (!sessionId) return null;
    try {
      findBoundDshSession(await readDshSessionList(), sessionId);
      return null;
    } catch (error) {
      return error instanceof DshSessionRecoveryError ? error : new DshSessionRecoveryError('unavailable', error.message || 'DSH 会话列表暂不可读');
    }
  }
  function projectRadarSummary(p) {
    const card = state.cards.get(p.id) || p;
    const counts = card.counts || { requirements: p.requirements?.length || 0, testcases: p.testcases?.length || 0, milestones: p.milestones?.length || 0, reports: p.reports?.length || 0, defects: p.defects?.length || 0 };
    const columnIndex = Math.max(0, state.columns.findIndex((column) => column.id === p.status));
    const policy = p.assistant || { enabled: true, mode: 'full', reminders: 'all' };
    return { counts, columnIndex, policy };
  }
  function renderDashboardRadar(p) {
    const el = $('#dashboard-radar');
    if (!el) return;
    if (!p) { el.innerHTML = '<span class="dr-empty">选择项目后查看项目雷达</span>'; return; }
    const { counts, policy } = projectRadarSummary(p);
    el.innerHTML = `<span class="dr-stage">${esc(columnOf(p)?.title || p.status || '')}</span><span>${t('radar.req')} ${counts.requirements}</span><span>${t('radar.tc')} ${counts.testcases}</span><span>${t('radar.defect')} ${counts.defects}</span><span>${t('radar.ms')} ${counts.milestones}</span><button class="dr-policy" type="button" data-dashboard-policy>策略：${policy.enabled === false ? '关闭' : langModeCN(policy.mode)}</button>`;
    $('[data-dashboard-policy]', el)?.addEventListener('click', () => openAssistantPolicy(p));
  }
  function renderProjectRadar(p) {
    const { counts, columnIndex, policy } = projectRadarSummary(p);
    $('#case-radar').innerHTML = `<div class="radar-stage"><small>${t('radar.stage')}</small><b>${esc(columnOf(p)?.title || p.status)}</b><div class="stage-track">${state.columns.map((column, index) => `<i class="${index <= columnIndex ? 'done' : ''}"></i>`).join('')}</div><small class="stage-position">${currentLang() === 'en' ? `Stage ${columnIndex + 1} of ${state.columns.length}` : `第 ${columnIndex + 1} 阶段 / 共 ${state.columns.length} 阶段`}</small></div>
      <div class="radar-grid"><div class="radar-stat"><b>${counts.requirements}</b><span>${t('radar.req')}</span></div><div class="radar-stat"><b>${counts.testcases}</b><span>${t('radar.tc')}</span></div><div class="radar-stat"><b>${counts.defects}</b><span>${t('radar.defect')}</span></div><div class="radar-stat"><b>${counts.milestones}</b><span>${t('radar.ms')}</span></div></div>
      <div class="assistant-policy-card"><b>${policy.enabled === false ? t('chat.mode.off') : langModeCN(policy.mode)}</b>${policy.enabled === false ? t('chat.mode.offTip') : langModeDesc(policy.mode)}<br/>${t('radar.reminder')}：${policy.reminders === 'off' ? t('radar.reminderOff') : policy.reminders === 'milestones' ? t('radar.reminderMs') : t('radar.reminderAll')}</div>`;
  }
  function renderFeed() {
    const entries = state.activeProjectId ? state.feed.filter((entry) => entry.projectId === state.activeProjectId).slice(0, 20) : state.feed.slice(0, 20);
    $('#feed').innerHTML = entries.map((entry) => `<div class="feed-item"><span class="fi-icon">${feedSvg(entry.type)}</span><div class="fi-body"><div class="fi-label">${esc(entry.label)}</div><div class="fi-meta">${fmtTime(entry.ts)}</div></div></div>`).join('') || emptyHtml('暂无材料动态');
  }

  // ---------- drawer ----------
  const TABS = [['overview', 'drawer.tab.overview', '项'], ['qualityTasks', 'drawer.tab.qualityTasks', '质'], ['requirements', 'drawer.tab.requirements', '需'], ['testcases', 'drawer.tab.testcases', '例'], ['defects', 'drawer.tab.defects', '缺'], ['milestones', 'drawer.tab.milestones', '里'], ['reports', 'drawer.tab.reports', '报'], ['knowledge', 'drawer.tab.knowledge', '知'], ['minutes', 'drawer.tab.minutes', '纪'], ['gates', 'drawer.tab.gates', '审']];
  const TAB_META = {
    overview: ['drawer.tab.overview', 'drawer.overview.sub'],
    qualityTasks: ['drawer.tab.qualityTasks', 'drawer.qualityTasks.sub'],
    requirements: ['drawer.tab.requirements', 'drawer.requirements.sub'],
    testcases: ['drawer.tab.testcases', 'drawer.testcases.sub'],
    defects: ['drawer.tab.defects', 'drawer.defects.sub'],
    milestones: ['drawer.tab.milestones', 'drawer.milestones.sub'],
    reports: ['drawer.tab.reports', 'drawer.reports.sub'],
    knowledge: ['drawer.tab.knowledge', 'drawer.knowledge.sub'],
    minutes: ['drawer.tab.minutes', 'drawer.minutes.sub'],
    gates: ['drawer.tab.gates', 'drawer.gates.sub'],
  };
  const DETAIL_SECTIONS = [
    ['overview', 'detail.section.overview', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5"/><path d="M6.5 9.5V20h11V9.5M10 20v-6h4v6"/></svg>'],
    ['traceability', 'detail.section.traceability', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5 6h14M5 12h9M5 18h6"/><circle cx="18" cy="12" r="2"/><path d="m16.7 17.2 1.3 1.3 2.5-2.7"/></svg>'],
    ['qualityTasks', 'detail.section.qualityTasks', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><path d="M9 3h6v4H9zM8 13l2.5 2.5L16 10"/></svg>'],
    ['defectsRisks', 'detail.section.defectsRisks', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z"/><path d="M12 8v5M12 16h.01"/></svg>'],
    ['delivery', 'detail.section.delivery', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m4 7 8-4 8 4v10l-8 4-8-4V7Z"/><path d="m4.5 7.2 7.5 4 7.5-4M12 11v10M8.5 5.2l8 4.1M9 15l2 2 4-4"/></svg>'],
    ['activity', 'detail.section.activity', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2.5-7 5 14 2.5-7h4"/></svg>'],
  ];
  const DETAIL_META = {
    overview: ['detail.section.overview', 'detail.section.overviewSub'],
    traceability: ['detail.section.traceability', 'detail.section.traceabilitySub'],
    qualityTasks: ['detail.section.qualityTasks', 'detail.section.qualityTasksSub'],
    defectsRisks: ['detail.section.defectsRisks', 'detail.section.defectsRisksSub'],
    delivery: ['detail.section.delivery', 'detail.section.deliverySub'],
    activity: ['detail.section.activity', 'detail.section.activitySub'],
  };
  async function openDrawer(id) {
    state.drawerTab = 'overview';
    state.drawerProjectId = id;
    state.drawerProject = null;
    $('#drawer-backdrop').classList.remove('hidden'); $('#drawer').classList.remove('hidden');
    renderDrawerLoadState('loading', id);
    await refreshDrawer(id);
  }
  function closeDrawer() {
    state.drawerRequestToken += 1;
    state.drawerPendingRequest = null;
    state.drawerProjectId = null;
    state.drawerProject = null;
    $('#drawer-backdrop').classList.add('hidden'); $('#drawer').classList.add('hidden');
  }
  function renderDrawerLoadState(status, id, error) {
    const loading = status === 'loading';
    const card = state.cards.get(id);
    $('#drawer-title').textContent = card?.title || t(loading ? 'detail.loadingProject' : 'detail.projectLoadFailed');
    $('#drawer-meta').innerHTML = card
      ? [card.projectKey || localizedText('未编号', 'Unnumbered'), projectStageLabel(card.status), card.owner ? `${localizedText('测试负责人', 'Owner')}：${card.owner}` : ''].filter(Boolean).map((value) => `<span>${esc(value)}</span>`).join('')
      : `<span>${esc(t(loading ? 'detail.loadingProject' : 'detail.projectLoadFailed'))}</span>`;
    $('#drawer-summary').textContent = '';
    $('#drawer-section-title').textContent = localizedText('项目概况', 'Project snapshot');
    $('#drawer-section-subtitle').textContent = loading
      ? t('detail.loadingProject')
      : localizedText('加载失败。可重试读取项目资料。', 'Could not load the project snapshot. Retry to try again.');
    $('#tabs').classList.add('hidden');
    $('#tab-body').setAttribute('aria-busy', String(loading));
    $('#btn-drawer-full').disabled = !state.drawerProject;
    $('#btn-drawer-chat').disabled = !state.drawerProject;
    $('#btn-drawer-folder').disabled = !state.drawerProject;
    $('#btn-drawer-folder').textContent = localizedText('项目文件', 'Project files');
    if (loading) {
      $('#tab-body').innerHTML = `<div id="drawer-loading" class="detail-load-state detail-loading" role="status"><span>${esc(t('detail.loadingProject'))}</span><div class="detail-skeleton-line wide"></div><div class="detail-skeleton-line"></div><div class="detail-skeleton-grid"><i></i><i></i><i></i></div></div>`;
      return;
    }
    $('#tab-body').innerHTML = `<div id="drawer-load-error" class="detail-load-state" role="alert"><p>${esc(error?.message || t('detail.projectLoadFailed'))}</p><button class="btn primary sm" id="drawer-load-retry" type="button">${esc(t('detail.retry'))}</button></div>`;
    $('#drawer-load-retry').addEventListener('click', () => {
      renderDrawerLoadState('loading', id);
      refreshDrawer(id);
    });
  }
  async function refreshDrawer(id) {
    const pending = state.drawerPendingRequest;
    if (pending?.id === id && pending.requestToken === state.drawerRequestToken
      && state.drawerProjectId === id && !$('#drawer').classList.contains('hidden')) return pending.promise;
    const requestToken = ++state.drawerRequestToken;
    const isCurrentRequest = () => requestToken === state.drawerRequestToken
      && state.drawerProjectId === id
      && !$('#drawer').classList.contains('hidden');
    const request = (async () => {
    try {
      const { project: p } = await api(`api/projects/${id}`);
      if (!isCurrentRequest()) return;
      state.drawerProject = p;
      $('#drawer-title').textContent = p.title;
      const stageTitle = projectClosureLabel(p) || projectStageLabel(p.status);
      $('#drawer-meta').innerHTML = `<span>${esc(p.projectKey || localizedText('未编号', 'Unnumbered'))}</span><span class="status-pill">${esc(stageTitle)}</span>${p.product ? `<span>${esc(p.product)}</span>` : ''}`;
      const stageIndex = Math.max(0, state.columns.findIndex((column) => column.id === p.status));
      const stagePercent = state.columns.length > 1 ? Math.round(stageIndex / (state.columns.length - 1) * 100) : 0;
      $('#drawer-summary').innerHTML = `<div class="sidebar-stage"><div><span>${localizedText('项目阶段', 'Project stage')}</span><b>${esc(stageTitle)}</b></div><div class="stage-track"><i style="width:${stagePercent}%"></i></div><small>${stageIndex + 1} / ${state.columns.length} ${localizedText('个阶段', 'stages')}</small></div>
        <div class="sidebar-facts"><div><span>${localizedText('对象类型', 'Record type')}</span><b>${(currentLang() === 'en' ? KIND_EN : KIND_CN)[p.kind] || esc(p.kind)}</b></div><div><span>${localizedText('被测产品', 'Product under test')}</span><b>${esc(p.product || localizedText('尚未填写', 'Not set'))}</b></div><div><span>${localizedText('测试负责人', 'Owner')}</span><b>${esc(p.owner || localizedText('尚未填写', 'Not set'))}</b></div><div><span>${localizedText('DSH 协作', 'DSH assistance')}</span><b>${p.assistant?.enabled === false ? localizedText('已关闭', 'Off') : langModeCN(p.assistant?.mode || 'full')}</b></div></div>`;
      $('#btn-drawer-folder').textContent = p.workspacePath ? localizedText('打开项目文件', 'Open project files') : localizedText('创建项目文件', 'Create project files');
      $('#btn-drawer-full').disabled = false;
      $('#btn-drawer-chat').disabled = false;
      $('#btn-drawer-folder').disabled = false;
      $('#tabs').classList.add('hidden');
      $('#drawer-section-title').textContent = localizedText('项目概况', 'Project snapshot');
      $('#drawer-section-subtitle').textContent = localizedText('快速查看当前状态、风险与近期动态。', 'Key status, risks, and recent activity at a glance.');
      const recentActivities = [
        ...(p.materials || []).map((item) => ({ title: item.label || t('detail.activity.untitled'), meta: projectMaterialTypeLabel(item.type), at: item.ts || '' })),
        ...(p.history || []).map((item) => ({
          title: `${localizedText('阶段变更', 'Stage changed')}: ${projectStageLabel(item.to)}`,
          meta: item.by || '',
          at: item.at || '',
        })),
      ].sort((left, right) => String(right.at).localeCompare(String(left.at))).slice(0, 1);
      const recentActivityMarkup = recentActivities.length
        ? recentActivities.map((item) => `<div class="drawer-recent-item"><b data-user-content>${esc(item.title)}</b><span data-user-content>${esc([item.meta, item.at ? fmtTime(item.at) : ''].filter(Boolean).join(' · '))}</span></div>`).join('')
        : `<div class="traceability-empty">${esc(t('detail.preview.recentEmpty'))}</div>`;
      $('#tab-body').innerHTML = `<div class="overview-metrics"><div><span>${localizedText('需求范围', 'Requirements')}</span><b>${p.requirements.length}</b></div><div><span>${localizedText('测试用例', 'Test cases')}</span><b>${p.testcases.length}</b></div><div><span>${localizedText('未关闭缺陷', 'Open defects')}</span><b>${p.defects.filter(isActiveProjectDefect).length}</b></div><div><span>${localizedText('已验证证据', 'Verified evidence')}</span><b>${p.evidenceBundles?.filter((item) => item.state === 'ready' && item.integrity === 'verified').length || 0}</b></div></div><section class="detail-card"><div class="detail-card-head"><div><h3>${localizedText('质量状态', 'Quality status')}</h3></div></div><div class="li-sub">${p.qualityTasks?.length || 0} ${localizedText('个质量任务', 'quality tasks')} · ${p.regressionSets?.length || 0} ${localizedText('个回归集', 'regression sets')} · ${p.gates?.filter((item) => item.status === 'pending').length || 0} ${localizedText('个待审批门禁', 'pending gates')}</div></section><section class="detail-card drawer-recent-activity" id="drawer-recent-activity"><div class="detail-card-head"><div><h3>${esc(t('detail.preview.recent'))}</h3></div><span class="badge">${recentActivities.length}</span></div><div class="drawer-recent-list">${recentActivityMarkup}</div></section>`;
      $('#tab-body').setAttribute('aria-busy', 'false');
    } catch (error) {
      if (!isCurrentRequest()) return;
      if (state.drawerProject?.id === id) {
        toast(error.message, 'err');
        return;
      }
      renderDrawerLoadState('error', id, error);
    }
    })();
    const requestRecord = { id, requestToken, promise: request };
    state.drawerPendingRequest = requestRecord;
    try { await request; }
    finally { if (state.drawerPendingRequest === requestRecord) state.drawerPendingRequest = null; }
  }
  function renderTabs() {
    const p = state.drawerProject;
    $('#tabs').innerHTML = TABS.map(([key, label, icon]) => {
      const count = p ? { qualityTasks: p.qualityTasks?.length || 0, requirements: p.requirements.length, testcases: p.testcases.length, defects: p.defects.length, milestones: p.milestones.length, reports: p.reports.length, knowledge: p.knowledge.length, minutes: p.minutes.length, gates: p.gates.filter((g) => g.status === 'pending').length }[key] : null;
      return `<button class="tab ${state.drawerTab === key ? 'active' : ''}" data-tab="${key}" type="button"><span class="tab-icon">${icon}</span><span>${t(label)}</span>${count != null ? `<span class="tab-count">${count}</span>` : ''}</button>`;
    }).join('');
    $$('.tab', $('#tabs')).forEach((tab) => tab.addEventListener('click', () => { state.drawerTab = tab.dataset.tab; renderTabs(); renderTab(state.drawerTab); }));
  }
  function renderTab(tab) {
    const p = state.drawerProject; if (!p) return;
    const [title, subtitle] = (TAB_META[tab] || TAB_META.overview).map(t);
    $('#drawer-section-title').textContent = title;
    $('#drawer-section-subtitle').textContent = subtitle;
    ({ overview: renderOverview, qualityTasks: renderQualityTasks, requirements: renderRequirements, testcases: renderTestcases, defects: renderDefects, milestones: renderMilestones, reports: renderReports, knowledge: renderKnowledge, minutes: renderMinutes, gates: renderGates }[tab])($('#tab-body'), p);
    applyStaticCopy();
  }

  function renderProjectDetailLoadState(status, id, error) {
    const title = $('#project-detail-project-title');
    const meta = $('#project-detail-meta');
    const summary = $('#project-detail-summary');
    const tabs = $('#project-detail-tabs');
    const sectionTitle = $('#project-detail-title');
    const sectionSubtitle = $('#project-detail-subtitle');
    const body = $('#project-detail-body');
    $('#btn-project-detail-chat').disabled = true;
    $('#btn-project-detail-folder').disabled = true;
    $('#btn-project-detail-edit').disabled = true;
    $('#btn-project-detail-delete').disabled = true;
    summary.replaceChildren();
    tabs.replaceChildren();
    meta.textContent = '';
    $('#project-nav-key').textContent = '';
    $('#project-detail-status').textContent = '';
    const headerQualitySignal = $('#overview-latest-quality-signal');
    headerQualitySignal.textContent = '';
    headerQualitySignal.onclick = null;
    delete headerQualitySignal.dataset.overviewTarget;
    delete headerQualitySignal.dataset.overviewScrollTarget;
    sectionTitle.textContent = '';
    sectionSubtitle.textContent = '';
    if (status === 'loading') {
      const card = state.cards.get(id);
      title.textContent = card?.title || t('detail.loadingProject');
      $('#project-nav-title').textContent = title.textContent;
      $('#project-detail-crumb-title').textContent = title.textContent;
      $('#project-detail-meta').textContent = '';
      const metaItems = [
        card?.projectKey || t('detail.projectKeyUnknown'),
        projectStageLabel(card?.status),
        card?.owner ? `${t('detail.ownerLabel')}：${card.owner}` : '',
        card?.product ? `${t('detail.productLabel')}：${card.product}` : '',
      ].filter(Boolean);
      meta.innerHTML = metaItems.map((item, index) => `<span${index === 2 && card?.owner ? ' data-project-owner' : ''}>${esc(item)}</span>`).join('<span aria-hidden="true">·</span>');
      body.setAttribute('aria-busy', 'true');
      body.innerHTML = `<div class="detail-load-state detail-loading" id="detail-loading-skeleton" role="status"><span class="visually-hidden">${esc(t('detail.loadingProject'))}</span><div class="detail-skeleton-line wide"></div><div class="detail-skeleton-line"></div><div class="detail-skeleton-grid"><i></i><i></i><i></i></div><div class="detail-skeleton-line wide"></div></div>`;
      return;
    }
    body.setAttribute('aria-busy', 'false');
    title.textContent = t('detail.projectLoadFailed');
    $('#project-nav-title').textContent = t('detail.projectLoadFailed');
    $('#project-detail-crumb-title').textContent = t('detail.projectLoadFailed');
    state.detailProjectGate = null;
    body.innerHTML = `<section id="detail-load-error" class="detail-load-state" role="alert"><p>${esc(error?.message || t('detail.projectLoadFailed'))}</p><div><button class="btn primary sm" id="detail-load-retry" type="button">${esc(t('detail.retry'))}</button><button class="btn sm" id="detail-load-return" type="button">${esc(t('detail.backToProjects'))}</button></div></section>`;
    $('#detail-load-retry', body).addEventListener('click', () => {
      renderProjectDetailLoadState('loading', id);
      refreshProjectDetail(id);
    });
    $('#detail-load-return', body).addEventListener('click', () => switchView(state.detailReturnView));
  }
  async function refreshProjectDetail(id) {
    const requestToken = ++state.detailRequestToken;
    try {
      const { project: p } = await api(`api/projects/${id}`);
      if (requestToken !== state.detailRequestToken || state.view !== 'project-detail' || state.detailProjectId !== id) return;
      state.detailProject = p;
      updateProjectDetailBackLabel();
      $('#project-detail-project-title').textContent = p.title || t('detail.title');
      $('#project-nav-title').textContent = p.title || t('detail.title');
      $('#project-detail-crumb-title').textContent = p.title || t('detail.title');
      $('#btn-project-detail-chat').disabled = false;
      $('#btn-project-detail-folder').disabled = false;
      $('#btn-project-detail-edit').disabled = false;
      $('#btn-project-detail-delete').disabled = false;
      const stageTitle = projectClosureLabel(p) || projectStageLabel(p.status);
      $('#project-detail-status').textContent = stageTitle;
      $('#project-nav-key').textContent = [p.projectKey || t('detail.projectKeyUnknown'), stageTitle].filter(Boolean).join(' · ');
      $('#project-detail-meta').innerHTML = [
        `<span data-project-key>${esc(p.projectKey || t('detail.projectKeyUnknown'))}</span>`,
        `<span data-project-owner>${esc(`${t('detail.ownerLabel')}：${p.owner || t('detail.valueNotSet')}`)}</span>`,
        p.product ? `<span data-project-product>${esc(`${t('detail.productLabel')}：${p.product}`)}</span>` : '',
        `<button id="overview-upcoming-milestone" class="project-upcoming-milestone" type="button"></button>`,
      ].filter(Boolean).join('<span aria-hidden="true">·</span>');
      const folderLabel = $('#project-detail-folder-label') || $('#btn-project-detail-folder');
      if (folderLabel) folderLabel.textContent = p.workspacePath ? (currentLang() === 'en' ? 'Open project files' : '打开项目文件') : (currentLang() === 'en' ? 'Create project files' : '创建项目文件');
      const stageIndex = Math.max(0, state.columns.findIndex((column) => column.id === p.status));
      const stagePercent = state.columns.length > 1 ? Math.round(stageIndex / (state.columns.length - 1) * 100) : 0;
      $('#project-detail-summary').innerHTML = `<div class="sidebar-stage"><div><span>${currentLang() === 'en' ? 'Project stage' : '项目阶段'}</span><b>${esc(stageTitle)}</b></div><div class="stage-track"><i style="width:${stagePercent}%"></i></div><small>${stageIndex + 1} / ${state.columns.length} ${currentLang() === 'en' ? 'stages' : '阶段'}</small></div><div class="sidebar-facts"><div><span>${currentLang() === 'en' ? 'Last updated' : '最近更新'}</span><b>${esc(fmtTime(p.updatedAt || p.createdAt))}</b></div><div><span>${currentLang() === 'en' ? 'Owner' : '负责人'}</span><b>${esc(p.owner || t('detail.valueNotSet'))}</b></div></div>`;
      renderProjectDetailHeaderLinks(p);
      renderProjectDetailTabs();
      renderProjectDetailTab(state.detailTab);
      renderProjectInspector(p);
      refreshProjectGate(id, requestToken).catch(() => {});
      await refreshProjectActionQueue(id, requestToken);
    } catch (error) {
      if (requestToken !== state.detailRequestToken || state.view !== 'project-detail' || state.detailProjectId !== id) return;
      if (!state.detailProject || state.detailProject.id !== id) renderProjectDetailLoadState('error', id, error);
      else toast(error.message, 'err');
    }
  }
  async function refreshProjectActionQueue(id, requestToken = state.detailRequestToken) {
    const isCurrentRequest = () => requestToken === state.detailRequestToken
      && state.view === 'project-detail'
      && state.detailProjectId === id;
    try {
      const queue = await api(`api/action-queue?projectId=${encodeURIComponent(id)}&limit=50`);
      if (!isCurrentRequest()) return;
      state.detailActionQueue = Array.isArray(queue.items) ? queue.items : [];
      state.detailActionQueueLoaded = true;
      state.detailActionQueueError = false;
    } catch {
      if (!isCurrentRequest()) return;
      state.detailActionQueueError = true;
    }
    if (!isCurrentRequest()) return;
    if (state.detailTab === 'overview') renderProjectActionQueue();
    if (state.detailTab === 'qualityTasks') {
      if (!state.qualityTaskSelectionPinned) state.qualitySelectedTaskId = null;
      renderProjectDetailTab('qualityTasks');
    }
  }
  async function refreshProjectGate(id, requestToken = state.detailRequestToken) {
    const isCurrentRequest = () => requestToken === state.detailRequestToken
      && state.view === 'project-detail'
      && state.detailProjectId === id;
    try {
      const payload = await api(`api/projects/${id}/quality-gate`);
      if (!isCurrentRequest()) return;
      state.detailProjectGate = payload?.gate || null;
    } catch {
      if (!isCurrentRequest()) return;
      state.detailProjectGate = null;
    }
    if (!isCurrentRequest() || !state.detailProject) return;
    renderProjectDetailHeaderLinks(state.detailProject);
    if (state.detailTab === 'overview') renderOverviewGateMetric();
  }
  function projectGateMetric(p) {
    const pendingGateCount = (p.gates || []).filter((item) => item.kind !== 'computed' && item.status === 'pending').length;
    const latestComputedGate = (p.gates || []).filter((item) => item.kind === 'computed' && item.verdict).at(-1);
    const projectGate = state.detailProjectGate;
    const projectGateValue = projectGate?.status === 'blocked'
      ? localizedText('项目级阻断', 'Blocked')
      : projectGate?.status === 'passed' ? localizedText('项目级通过', 'Passed') : '';
    const value = pendingGateCount
      ? `${pendingGateCount} ${localizedText('项待审批', 'pending')}`
      : projectGateValue || latestComputedGate?.verdict || localizedText('待最终评估', 'Awaiting evaluation');
    const note = projectGate?.status === 'blocked' && projectGate.blockers?.length
      ? projectGate.blockers.join(localizedText('、', ', '))
      : projectGate?.status === 'passed'
        ? localizedText('项目级检查通过', 'Project checks passed')
        : latestComputedGate?.verdict
          ? `${localizedText('最近结论', 'Latest verdict')}: ${latestComputedGate.verdict}`
          : localizedText('负责人审批与质量结论', 'Owner approval and quality verdict');
    return { value, note };
  }
  function renderOverviewGateMetric() {
    const metric = $('.delivery-overview-main', $('#project-detail-body'));
    if (!metric || !state.detailProject) return;
    const { value, note } = projectGateMetric(state.detailProject);
    const valueNode = $('b', metric);
    const noteNode = $('em', metric);
    if (valueNode) valueNode.textContent = value;
    if (noteNode) noteNode.textContent = note;
  }
  function renderProjectInspector(p) {
    const el = $('#project-inspector');
    if (!el) return;
    if (!p) { el.innerHTML = ''; return; }
    const en = currentLang() === 'en';
    const empty = en ? 'Not set' : '未填写';
    const todayIso = localDate(new Date());
    const openMilestones = (p.milestones || []).filter((item) => !item.done && item.dueDate);
    const overdueMilestones = openMilestones.filter((item) => String(item.dueDate) < todayIso);
    const closestOverdueMilestone = overdueMilestones
      .sort((left, right) => String(right.dueDate).localeCompare(String(left.dueDate)))[0];
    const pendingGates = (p.gates || []).filter((gate) => gate.kind !== 'computed' && gate.status === 'pending');
    const openDefects = (p.defects || []).filter(isActiveProjectDefect);
    const highDefects = openDefects.filter((item) => ['critical', 'major'].includes(item.severity));
    const { value: gateValue, note: gateNote } = projectGateMetric(p);
    const riskRows = [
      {
        tab: 'activity',
        label: en ? 'Overdue milestones' : '逾期里程碑',
        value: overdueMilestones.length,
        note: overdueMilestones.length
          ? (en ? `Closest: ${closestOverdueMilestone.title}` : `最紧：${closestOverdueMilestone.title}`)
          : (en ? 'None overdue' : '没有逾期'),
        tone: overdueMilestones.length ? 'danger' : '',
      },
      {
        tab: 'delivery',
        label: en ? 'Pending approvals' : '待审批门禁',
        value: pendingGates.length,
        note: pendingGates.length
          ? (en ? 'Owner decision required' : '需要负责人确认')
          : (en ? 'Nothing waiting' : '没有待批'),
        tone: pendingGates.length ? 'warn' : '',
      },
      {
        tab: 'defectsRisks',
        label: en ? 'Open defects' : '未关闭缺陷',
        value: openDefects.length,
        note: highDefects.length
          ? (en ? `${highDefects.length} high priority` : `${highDefects.length} 项高优先级`)
          : (en ? 'No high priority' : '无高优先级'),
        tone: highDefects.length ? 'danger' : '',
      },
    ].map((row) => `<button class="pi-risk ${row.tone}" type="button" data-inspector-go="${row.tab}"><span>${esc(row.label)}</span><b>${row.value}</b><em>${esc(row.note)}</em></button>`).join('');
    el.innerHTML = `<div class="pi-head"><span>${en ? 'Project context' : '项目上下文'}</span><b>${en ? 'Risk summary' : '风险摘要'}</b><small>${esc(projectStageLabel(p.status))} · ${esc(p.owner || empty)}</small></div>
      <div class="pi-risks">${riskRows}</div>
      <div class="pi-row"><span>${en ? 'Delivery gate' : '交付门禁'}</span><b>${esc(gateValue)}</b><small>${esc(gateNote)}</small></div>
      <div class="pi-row"><span>${en ? 'Owner / product' : '负责人 / 产品'}</span><b>${esc(p.owner || empty)} · ${esc(p.product || empty)}</b></div>
      <div class="pi-actions"><button class="btn sm" type="button" data-pi-chat>${en ? 'Open DSH chat' : '打开 DSH 对话'}</button><button class="btn sm" type="button" data-pi-policy>${en ? 'Adjust assistance' : '调整辅助策略'}</button></div>`;
    $$('[data-inspector-go]', el).forEach((button) => button.addEventListener('click', () => navigateProjectDetail(button.dataset.inspectorGo)));
    $('[data-pi-chat]', el)?.addEventListener('click', () => openProject(p.id));
    $('[data-pi-policy]', el)?.addEventListener('click', () => openAssistantPolicy(p));
  }
  function inspectorBack(p) {
    return `<button class="btn sm" type="button" data-inspector-back>← ${esc(localizedText('项目上下文', 'Project context'))}</button>`;
  }
  function renderInspectorRequirement(p, id) {
    const el = $('#project-inspector'); const r = (p.requirements || []).find((item) => item.id === id); if (!el || !r) return;
    const summary = summarizeRequirementCoverage(r, p.testcases || []);
    const en = currentLang() === 'en';
    el.innerHTML = `${inspectorBack(p)}<div class="pi-head"><span>${en ? 'Requirement' : '需求实体'}</span><b>${esc(r.title || '')}</b><code>${esc(r.id)}</code></div>
      <div class="pi-row"><span>${en ? 'Kind' : '类型'}</span><b>${esc((en ? REQ_KIND_EN : REQ_KIND_CN)[r.kind] || r.kind || '')}</b></div>
      <div class="pi-row"><span>${en ? 'Acceptance' : '验收标准'}</span><b>${esc(r.acceptance || (en ? 'Not set' : '未填写'))}</b></div>
      <div class="pi-row"><span>${en ? 'Coverage' : '覆盖状态'}</span><b>${esc(coverageStateLabel(summary.state))} · ${summary.counts.valid} ${en ? 'cases' : '条用例'}</b><small>${summary.counts.draft} ${en ? 'draft' : '草稿'} · ${summary.counts.reviewed} ${en ? 'reviewed' : '已评审'} · ${summary.counts.executed} ${en ? 'executed' : '已执行'}</small></div>
      <div class="pi-metrics"><div><b>${summary.counts.valid}</b><span>${en ? 'Cases' : '用例'}</span></div><div><b>${summary.counts.draft}</b><span>${en ? 'Draft' : '草稿'}</span></div><div><b>${summary.counts.reviewed}</b><span>${en ? 'Reviewed' : '已评审'}</span></div><div><b>${summary.counts.executed}</b><span>${en ? 'Executed' : '已执行'}</span></div></div>
      <div class="pi-actions"><button class="btn sm" type="button" data-inspector-go="traceability">${en ? 'Open traceability' : '打开追溯表'}</button></div>`;
    bindInspectorBack(p);
    $('[data-inspector-go]', el)?.addEventListener('click', () => navigateProjectDetail('traceability', { scrollTarget: `[data-requirement-id="${r.id}"]` }));
  }
  function renderInspectorDefect(p, id) {
    const el = $('#project-inspector'); const d = (p.defects || []).find((item) => item.id === id); if (!el || !d) return;
    const en = currentLang() === 'en';
    const evidence = (d.evidenceRefs || []).join(' · ') || (en ? 'None' : '无');
    el.innerHTML = `${inspectorBack(p)}<div class="pi-head"><span>${en ? 'Defect' : '缺陷实体'}</span><b>${esc(d.title || '')}</b><code>${esc(d.id)}</code></div>
      <div class="pi-row"><span>${en ? 'Severity / status' : '严重级别 / 状态'}</span><b>${esc((en ? SEVERITY_EN : SEVERITY_CN)[d.severity] || d.severity || '')} · ${esc(d.status || '')}</b></div>
      <div class="pi-row"><span>${en ? 'Environment / module' : '环境 / 模块'}</span><b>${esc(d.environment || '—')} · ${esc(d.module || '—')}</b></div>
      <div class="pi-row"><span>${en ? 'Frequency / impact' : '频率 / 影响'}</span><b>${esc(d.frequency || '—')} · ${esc(d.impact || '—')}</b></div>
      <div class="pi-row"><span>${en ? 'Reproduction' : '复现步骤'}</span><b>${esc(d.steps || '—')}</b></div>
      <div class="pi-row"><span>${en ? 'Expected / actual' : '预期 / 实际'}</span><b>${esc(d.expected || '—')} / ${esc(d.actual || '—')}</b></div>
      <div class="pi-row"><span>${en ? 'Evidence' : '证据引用'}</span><b>${esc(evidence)}</b></div>`;
    bindInspectorBack(p);
  }
  function renderInspectorTask(p, id) {
    const el = $('#project-inspector'); const task = (p.qualityTasks || []).find((item) => item.id === id); if (!el || !task) return;
    const en = currentLang() === 'en';
    const risks = (task.risks || []);
    el.innerHTML = `${inspectorBack(p)}<div class="pi-head"><span>${en ? 'Quality task' : '质量任务'}</span><b>${esc(task.title || '')}</b><code>${esc(task.id)}</code></div>
      <div class="pi-row"><span>${en ? 'Stage / version' : '阶段 / 版本'}</span><b>${esc(qualityTaskStageLabel(task.stage))} · v${esc(task.version || 1)}</b></div>
      <div class="pi-row"><span>${en ? 'Acceptance' : '验收标准'}</span><b>${(task.acceptanceCriteria || []).map((item) => esc(typeof item === 'string' ? item : item.condition || item.title || '')).join('；') || (en ? 'Not set' : '未填写')}</b></div>
      <div class="pi-row"><span>${en ? 'Risks' : '风险'}</span><b>${risks.length} · ${risks.filter((risk) => ['high', 'critical'].includes(risk.severity)).length} ${en ? 'high' : '高风险'}</b></div>
      <div class="pi-actions"><button class="btn sm" type="button" data-inspector-go="qualityTasks">${en ? 'Open task' : '打开质量任务'}</button></div>`;
    bindInspectorBack(p);
    $('[data-inspector-go]', el)?.addEventListener('click', () => { state.qualitySelectedTaskId = id; navigateProjectDetail('qualityTasks'); });
  }
  function renderInspectorRisk(p, id) {
    const el = $('#project-inspector'); if (!el) return;
    const task = (p.qualityTasks || []).find((item) => (item.risks || []).some((risk) => risk.id === id));
    const risk = task?.risks?.find((item) => item.id === id); if (!risk) return;
    const en = currentLang() === 'en';
    el.innerHTML = `${inspectorBack(p)}<div class="pi-head"><span>${en ? 'Quality risk' : '质量风险'}</span><b>${esc(risk.title || risk.description || '')}</b><code>${esc(risk.id || '')}</code></div>
      <div class="pi-row"><span>${en ? 'Severity' : '严重级别'}</span><b>${esc((en ? SEVERITY_EN : SEVERITY_CN)[risk.severity] || risk.severity || '')}</b></div>
      <div class="pi-row"><span>${en ? 'Assessment' : '评估'}</span><b>${esc(riskAssessmentLabel(risk.assessmentStatus))}</b></div>
      <div class="pi-row"><span>${en ? 'Disposition' : '处置'}</span><b>${esc(riskDispositionLabel(risk.dispositionStatus))}</b></div>
      <div class="pi-row"><span>${en ? 'Source task' : '来源任务'}</span><b>${esc(task?.title || '')}</b></div>
      <div class="pi-actions"><button class="btn sm" type="button" data-inspector-go="defects">${en ? 'Open defects & risks' : '打开缺陷与风险'}</button></div>`;
    bindInspectorBack(p);
    $('[data-inspector-go]', el)?.addEventListener('click', () => navigateProjectDetail('defectsRisks'));
  }
  function renderInspectorEvidence(p, id) {
    const el = $('#project-inspector'); const b = (p.evidenceBundles || []).find((item) => item.id === id); if (!el || !b) return;
    const en = currentLang() === 'en';
    el.innerHTML = `${inspectorBack(p)}<div class="pi-head"><span>${en ? 'Evidence bundle' : '证据包'}</span><b>${esc(b.id)}</b><code>${esc(b.testRunId || '')}</code></div>
      <div class="pi-row"><span>${en ? 'State / integrity' : '状态 / 完整性'}</span><b>${esc(b.state || '')} · ${esc(b.integrity || '')}</b></div>
      <div class="pi-row"><span>SHA256</span><b class="font-mono">${esc(b.manifestSha256 || b.manifestHash || '—')}</b></div>
      <div class="pi-row"><span>${en ? 'Items' : '文件'}</span><b>${(b.items || []).length}</b></div>
      ${(b.items || []).slice(0, 5).map((item) => `<div class="pi-row"><span>${esc(item.type || 'file')}</span><b>${esc(item.relativePath || item.id)}</b></div>`).join('')}
      <div class="pi-actions"><button class="btn sm" type="button" data-inspector-go="delivery">${en ? 'Open delivery' : '打开交付分区'}</button></div>`;
    bindInspectorBack(p);
    $('[data-inspector-go]', el)?.addEventListener('click', () => navigateProjectDetail('delivery'));
  }
  function bindInspectorBack(p) {
    $('[data-inspector-back]', $('#project-inspector'))?.addEventListener('click', () => renderProjectInspector(p));
  }
  function renderProjectDetailTabs() {
    const p = state.detailProject;
    const tabs = $('#project-detail-tabs');
    const previousScrollLeft = tabs.scrollLeft;
    const counts = p ? {
      traceability: p.requirements.length,
      qualityTasks: p.qualityTasks?.length || 0,
      defectsRisks: p.defects.filter(isActiveProjectDefect).length + (p.qualityTasks || []).reduce((count, task) => count + (task.risks || []).filter(isActiveQualityRisk).length, 0),
      delivery: (p.gates || []).filter((item) => item.status === 'pending').length + p.reports.length,
      activity: p.milestones.length + p.events.length,
    } : {};
    tabs.innerHTML = DETAIL_SECTIONS.map(([key, label, icon]) => {
      const count = counts[key];
      const active = state.detailTab === key;
      return `<button class="tab ${active ? 'active' : ''}" id="detail-tab-${key}" data-detail-tab="${key}" type="button" role="tab" aria-selected="${active}" tabindex="${active ? 0 : -1}" aria-controls="project-detail-body"${active ? ' aria-current="page"' : ''}><span class="tab-icon" aria-hidden="true">${icon}</span><span>${t(label)}</span>${count > 0 ? `<span class="tab-count">${count}</span>` : ''}</button>`;
    }).join('');
    tabs.scrollLeft = previousScrollLeft;
    if (window.matchMedia('(max-width: 767px)').matches) {
      const activeTab = $('.tab.active', tabs);
      if (activeTab) {
        const navBounds = tabs.getBoundingClientRect();
        const tabBounds = activeTab.getBoundingClientRect();
        if (tabBounds.left < navBounds.left) tabs.scrollLeft -= navBounds.left - tabBounds.left;
        else if (tabBounds.right > navBounds.right) tabs.scrollLeft += tabBounds.right - navBounds.right;
      }
    }
    $$('[data-detail-tab]', $('#project-detail-tabs')).forEach((tab) => tab.addEventListener('click', () => {
      const restoreFocus = document.activeElement === tab;
      const detailView = $('#view-project-detail');
      if (detailView) detailView.scrollTop = 0;
      state.detailTab = tab.dataset.detailTab;
      if (state.detailTab === 'defectsRisks') state.detailDefectStatusFilter = 'all';
      if (state.detailTab === 'delivery') state.detailDeliveryFocus = 'all';
      renderProjectDetailTabs();
      renderProjectDetailTab(state.detailTab);
      renderProjectInspector(state.detailProject);
      if (restoreFocus) $$('[data-detail-tab]', $('#project-detail-tabs')).find((item) => item.dataset.detailTab === state.detailTab)?.focus({ preventScroll: true });
    }));
  }
  function renderProjectDetailTab(tab) {
    const p = state.detailProject; if (!p) return;
    const body = $('#project-detail-body');
    body.setAttribute('aria-busy', 'false');
    body.setAttribute('aria-labelledby', `detail-tab-${tab}`);
    if (body.dataset.emptyActionsBound !== 'true') {
      body.dataset.emptyActionsBound = 'true';
      body.addEventListener('click', (event) => {
        if (event.target.closest('[data-open-project-dsh]') && state.detailProjectId) openProject(state.detailProjectId);
      });
    }
    const [title, subtitle] = (DETAIL_META[tab] || DETAIL_META.overview).map(t);
    $('#project-detail-title').textContent = title;
    $('#project-detail-subtitle').textContent = subtitle;
    ({
      overview: renderOverview,
      traceability: renderTraceability,
      qualityTasks: renderQualityTasks,
      defectsRisks: renderDefects,
      delivery: renderDeliverySection,
      activity: renderActivitySection,
    }[tab] || renderOverview)(body, p);
    applyStaticCopy();
  }
  function renderProjectActionQueue() {
    const section = $('#project-action-queue');
    if (!section) return;
    const retry = () => {
      if (!state.detailProjectId) return;
      state.detailActionQueueLoaded = false;
      state.detailActionQueueError = false;
      renderProjectActionQueue();
      refreshProjectActionQueue(state.detailProjectId);
    };
    const items = state.detailActionQueue.filter((item) => item.status !== 'in_progress' && (item.actionRequired || item.status === 'blocked'));
    const monitoring = state.detailActionQueue.filter((item) => item.status === 'in_progress');
    section.dataset.loadState = !state.detailActionQueueLoaded ? (state.detailActionQueueError ? 'error' : 'loading') : 'ready';
    if (!state.detailActionQueueLoaded) {
      section.innerHTML = `<div class="detail-card-head"><div><h3 id="project-action-queue-title">${localizedText('建议下一步', 'Suggested next step')}</h3><p>${localizedText('根据当前项目状态，优先处理最需要关注的一项。', 'Start with the item that needs attention most.')}</p></div></div><div class="action-queue-error" role="${state.detailActionQueueError ? 'alert' : 'status'}">${esc(state.detailActionQueueError ? t('detail.actionQueue.error') : t('detail.actionQueue.loading'))}${state.detailActionQueueError ? ` <button class="btn sm" type="button" data-action-queue-retry>${esc(t('detail.actionQueue.retry'))}</button>` : ''}</div>`;
      $('[data-action-queue-retry]', section)?.addEventListener('click', retry);
      return;
    }
    const visible = state.detailActionExpanded ? items : items.slice(0, 5);
    const restItems = state.detailActionExpanded ? [] : items.slice(5);
    const suggestion = visible[0];
    const otherActions = visible.slice(1);
    const emptyMessage = state.detailActionQueueError ? t('detail.actionQueue.staleEmpty') : t('detail.actionQueue.empty');
    section.innerHTML = `<div class="detail-card-head"><div><h3 id="project-action-queue-title">${localizedText('建议下一步', 'Suggested next step')}</h3><p>${localizedText('根据当前项目状态，优先处理最需要关注的一项。', 'Start with the item that needs attention most.')}</p></div>${items.length ? `<span class="card-counter">${items.length} ${localizedText('项', 'items')}</span>` : ''}</div>
      ${state.detailActionQueueError ? `<div class="action-queue-error" role="alert">${esc(t('detail.actionQueue.stale'))} <button class="btn sm" type="button" data-action-queue-retry>${esc(t('detail.actionQueue.retry'))}</button></div>` : ''}
      ${suggestion ? `<div class="overview-next-step"><span class="overview-next-step-label">${localizedText('优先处理', 'Priority')}</span>${actionItemMarkup(suggestion, { compact: true })}</div>` : `<div class="detail-action-empty">${esc(emptyMessage)}</div>`}
      ${otherActions.length ? `<div class="overview-other-actions"><h4>${localizedText('其他待处理事项', 'Other open actions')} <span>${otherActions.length}</span></h4><div class="detail-action-list">${otherActions.map((item) => actionItemMarkup(item, { compact: true })).join('')}</div></div>` : ''}
      ${restItems.length ? `<details class="overview-other-actions overview-more-actions"><summary>${localizedText('其余待处理事项', 'More open actions')} <span>${restItems.length}</span></summary><div class="detail-action-list">${restItems.map((item) => actionItemMarkup(item, { compact: true })).join('')}</div></details><button class="btn sm detail-action-expand" type="button" data-action-expand>${esc(t('detail.actionQueue.showAll', { n: items.length }))}</button>` : ''}
      ${monitoring.length ? `<div id="project-action-monitoring" class="detail-action-monitoring"><h4>${esc(t('detail.actionQueue.monitoring'))}</h4>${monitoring.map((item) => actionItemMarkup(item, { compact: true })).join('')}</div>` : ''}`;
    $$('.action-item', section).forEach((button) => button.addEventListener('click', () => openActionItem(state.detailActionQueue.find((item) => item.id === button.dataset.actionId))));
    $('[data-action-queue-retry]', section)?.addEventListener('click', retry);
    $('[data-action-expand]', section)?.addEventListener('click', () => { state.detailActionExpanded = true; renderProjectActionQueue(); });
  }
  function renderProjectDetailHeaderLinks(p) {
    const qualitySignal = $('#overview-latest-quality-signal');
    if (!qualitySignal) return;
    const latestSignal = projectQualitySignal(p, state.detailProjectGate);
    const isGateSignal = latestSignal?.kind === 'gate' || latestSignal?.kind === 'project-gate';
    const latestSignalTarget = isGateSignal ? 'delivery' : 'qualityTasks';
    qualitySignal.innerHTML = latestSignal
      ? `<i aria-hidden="true"></i>${isGateSignal ? localizedText('质量门禁', 'Quality gate') : localizedText('最近测试运行', 'Latest test run')} · <span data-user-content>${esc(latestSignal.value)}</span>`
      : `<i aria-hidden="true"></i>${localizedText('暂无质量信号', 'No quality signal')}`;
    qualitySignal.dataset.overviewTarget = latestSignalTarget;
    qualitySignal.dataset.overviewScrollTarget = isGateSignal ? '#quality-gate-summary' : '#project-run-summary';
    qualitySignal.onclick = () => navigateProjectDetail(latestSignalTarget, { scrollTarget: qualitySignal.dataset.overviewScrollTarget });
    const milestoneLink = $('#overview-upcoming-milestone');
    if (!milestoneLink) return;
    const todayIso = localDate(new Date());
    const openMilestones = (p.milestones || []).filter((item) => !item.done && item.dueDate);
    const upcomingMilestone = openMilestones
      .filter((item) => String(item.dueDate) >= todayIso)
      .sort((left, right) => String(left.dueDate).localeCompare(String(right.dueDate)))[0];
    const overdueMilestone = openMilestones
      .filter((item) => String(item.dueDate) < todayIso)
      .sort((left, right) => String(right.dueDate).localeCompare(String(left.dueDate)))[0];
    const milestoneLabel = (() => {
      if (upcomingMilestone) {
        const days = Math.max(0, Math.round((new Date(`${upcomingMilestone.dueDate}T00:00:00`) - new Date(`${todayIso}T00:00:00`)) / 86_400_000));
        return `${localizedText('临近里程碑', 'Next milestone')}：<span data-user-content>${esc(upcomingMilestone.title)}</span> · <span data-user-content>${esc(days === 0 ? localizedText('今天到期', 'due today') : localizedText(`${days} 天后`, `in ${days}d`))}</span>`;
      }
      if (overdueMilestone) {
        const days = Math.round((new Date(`${todayIso}T00:00:00`) - new Date(`${overdueMilestone.dueDate}T00:00:00`)) / 86_400_000);
        return `<span class="milestone-overdue">${localizedText('里程碑已逾期', 'Milestone overdue')}：<span data-user-content>${esc(overdueMilestone.title)}</span> · ${localizedText(`逾期 ${days} 天`, `${days}d overdue`)}</span>`;
      }
      return localizedText('暂无未来里程碑', 'No upcoming milestone');
    })();
    milestoneLink.innerHTML = milestoneLabel;
    milestoneLink.onclick = () => navigateProjectDetail('activity', { scrollTarget: '#detail-activity-schedule' });
  }
  function evidenceStatusLabel(bundle) {
    if (bundle?.state === 'integrity-failed' || bundle?.integrity === 'failed') return localizedText('完整性失败', 'Integrity failed');
    if (bundle?.state === 'ready' && bundle?.integrity === 'verified') return localizedText('已验证', 'Verified');
    if (bundle?.state === 'ready') return localizedText('完整性未验证', 'Integrity unverified');
    return ({ finalizing: localizedText('处理中', 'Finalizing'), expired: localizedText('已过期', 'Expired') }[bundle?.state] || bundle?.state || localizedText('未知', 'Unknown'));
  }
  function renderDeliveryEvidence(body, p, { verifiedOnly = false } = {}) {
    const allBundles = p.evidenceBundles || [];
    const bundles = verifiedOnly ? allBundles.filter((bundle) => bundle.state === 'ready' && bundle.integrity === 'verified') : allBundles;
    const stateLabel = (bundle) => evidenceStatusLabel(bundle);
    body.innerHTML = bundles.length ? bundles.map((bundle) => {
      const verified = bundle.state === 'ready' && bundle.integrity === 'verified';
      const items = verified ? (bundle.items || []).map((item) => {
        const href = `api/projects/${encodeURIComponent(p.id)}/evidence/${encodeURIComponent(bundle.id)}/items/${encodeURIComponent(item.id)}/download`;
        const mimeType = (item.mimeType || 'application/octet-stream').split(';')[0];
        const previewable = ['text/plain', 'image/png', 'image/jpeg'].includes(mimeType);
        const preview = item.type === 'screenshot' ? `<img class="evidence-preview" src="${href}" alt="${localizedText('失败步骤截图', 'Failure step screenshot')}" loading="lazy">` : '';
        return `<div class="evidence-item" data-evidence-item-id="${esc(item.id)}">${preview}<a class="btn sm" href="${href}"${previewable ? ' target="_blank" rel="noopener"' : ' download'}><span>${localizedText(previewable ? '打开' : '下载', previewable ? 'Open' : 'Download')} ${esc(item.relativePath || item.id)} · ${esc(item.mimeType || 'application/octet-stream')}</span></a></div>`;
      }).join('') : '';
      return `<article class="list-item delivery-evidence-bundle" data-evidence-bundle-id="${esc(bundle.id)}"><div class="li-title">${esc(bundle.id)} <span class="badge ${verified ? 'verified' : bundle.state === 'integrity-failed' ? 'danger' : 'warn'}">${esc(stateLabel(bundle))}</span><button class="text-link inspector-row-open" type="button" data-inspector-open="evidence" aria-label="${esc(localizedText(`查看证据包详情：${bundle.id}`, `View evidence bundle details: ${bundle.id}`))}">${localizedText('查看详情', 'View details')}</button></div><div class="li-meta">${bundle.testRunId ? `${localizedText('测试运行', 'Test run')}：${esc(bundle.testRunId)}` : localizedText('未关联测试运行', 'No linked test run')}${bundle.qualityTaskId ? ` · ${localizedText('质量任务', 'Quality task')}：${esc((p.qualityTasks || []).find((task) => task.id === bundle.qualityTaskId)?.title || bundle.qualityTaskId)}` : ''}</div><div class="delivery-evidence-items">${items || `<p class="li-sub">${verified ? localizedText('此证据包没有可下载项目。', 'This bundle has no downloadable items.') : localizedText('当前状态下不提供下载。', 'Downloads are unavailable in this state.')}</p>`}</div></article>`;
    }).join('') : projectDetailEmptyHtml(verifiedOnly ? t('detail.delivery.verifiedEmpty') : localizedText('暂无证据包。', 'No evidence bundles.'));
  }
  function activityScheduleRow(item, { badgeClass, badgeText, includeMilestoneId = false }) {
    const milestoneMarker = includeMilestoneId ? ` data-milestone-id="${item.milestone ? esc(item.id) : ''}"` : '';
    return `<div class="list-item"${milestoneMarker}><div class="li-title"><span data-user-content>${esc(item.title)}</span> <span class="badge ${badgeClass}">${badgeText}</span></div><div class="li-meta"><span data-user-content>${esc(item.date || '')}</span>${item.note ? `<span data-user-content>${esc(item.note)}</span>` : ''}</div></div>`;
  }
  function renderActivitySchedule(body, p) {
    const today = localDate(new Date());
    const milestones = (p.milestones || []).filter((item) => !item.done).map((item) => ({
      id: item.id, title: item.title, date: item.dueDate, type: item.kind, note: item.basis,
      overdue: Boolean(item.dueDate && item.dueDate < today), milestone: true,
    }));
    const events = (p.events || []).filter((item) => item.date >= today).map((item) => ({ ...item, date: item.date, milestone: false }));
    const schedule = [...milestones, ...events].sort((left, right) => String(left.date || '').localeCompare(String(right.date || '')));
    body.innerHTML = `<div class="tab-toolbar"><div><b>${localizedText(`${schedule.length} 个待安排时间节点`, `${schedule.length} upcoming schedule items`)}</b><span>${localizedText('未来日程与未完成里程碑会同步进入日历排期', 'Upcoming events and open milestones stay in the calendar')}</span></div><button class="btn primary sm" id="dl-add" type="button">＋ ${localizedText('新增日程', 'Add event')}</button></div><div class="list">${schedule.map((item) => activityScheduleRow(item, {
      badgeClass: item.overdue ? 'danger' : item.milestone ? '' : 'doc',
      badgeText: item.overdue ? localizedText('逾期', 'Overdue') : item.milestone ? localizedText('里程碑', 'Milestone') : (currentLang() === 'en' ? EVENT_KIND_EN[item.kind] : EVENT_KIND_CN[item.kind]) || localizedText('日程', 'Event'),
      includeMilestoneId: true,
    })).join('') || emptyHtml(localizedText('暂无待安排日程。', 'No upcoming schedule items.'))}</div>`;
    $('#dl-add', body).addEventListener('click', () => openScheduleModal(localDate(new Date()), p.id));
  }
  function renderPastActivitySchedule(body, p) {
    const today = localDate(new Date());
    const pastEvents = (p.events || []).filter((item) => item.date && item.date < today).map((item) => ({ ...item, milestone: false }));
    const completedMilestones = (p.milestones || []).filter((item) => item.done).map((item) => ({
      id: item.id, title: item.title, date: item.dueDate, note: item.basis, milestone: true,
    }));
    const archive = [...pastEvents, ...completedMilestones].sort((left, right) => String(right.date || '').localeCompare(String(left.date || '')));
    body.innerHTML = `<div class="list">${archive.map((item) => activityScheduleRow(item, {
      badgeClass: item.milestone ? 'verified' : 'doc',
      badgeText: item.milestone ? localizedText('已完成里程碑', 'Completed milestone') : (currentLang() === 'en' ? EVENT_KIND_EN[item.kind] : EVENT_KIND_CN[item.kind]) || localizedText('已结束日程', 'Past event'),
    })).join('') || emptyHtml(t('detail.activity.pastScheduleEmpty'))}</div>`;
  }
  function renderDeliverySection(body, p) {
    const renderToken = state.deliveryRenderToken = (state.deliveryRenderToken || 0) + 1;
    const tasks = p.qualityTasks || [];
    const selectedTask = tasks.find((task) => task.id === state.qualitySelectedTaskId) || tasks[0] || null;
    const selectedTaskId = selectedTask?.id || '';
    const isCurrentRender = () => renderToken === state.deliveryRenderToken
      && state.view === 'project-detail'
      && state.detailProjectId === p.id
      && state.detailTab === 'delivery'
      && $('#delivery-quality-task', body)?.value === selectedTaskId;
    if (!state.qualitySelectedTaskId && selectedTask) state.qualitySelectedTaskId = selectedTask.id;
    const options = tasks.map((task) => `<option value="${esc(task.id)}" ${task.id === selectedTask?.id ? 'selected' : ''}>${esc(task.title)} · ${esc(qualityTaskStageLabel(task.stage))}</option>`).join('');
    const computedGates = (p.gates || []).filter((gate) => gate.kind === 'computed' && gate.qualityTaskId === selectedTask?.id);
    const latestGate = computedGates.at(-1);
    const hasWaivableCheck = Boolean(latestGate?.checks?.some((check) => check.status === 'failed' && check.waivable));
    const hasEvidenceBundles = Boolean((p.evidenceBundles || []).length);
    const reportText = latestGate ? `${esc(latestGate.verdict)} · ${(latestGate.checks || []).map((check) => esc(check.explanation)).join('；')}` : localizedText('评估后可查看可追溯交付依据。', 'Evaluate to view traceable delivery evidence.');
    const trendText = computedGates.length ? computedGates.map((gate) => esc(gate.verdict)).join(' → ') : localizedText('暂无门禁趋势。', 'No gate trend yet.');
    body.innerHTML = `<div class="project-workspace-stack"><section class="detail-card delivery-gate-summary" id="quality-gate-summary"><div class="detail-card-head"><div><h3>${localizedText('质量门禁', 'Quality gate')}</h3><p class="field-note">${localizedText('选择质量任务，查看评估结果并记录负责人决策。', 'Select a quality task to review its gate result and record an owner decision.')}</p></div><span class="badge" id="quality-gate-status">${localizedText('正在检查', 'Checking')}</span></div><div class="delivery-gate-controls"><label for="delivery-quality-task">${localizedText('质量任务', 'Quality task')}</label><select id="delivery-quality-task" ${tasks.length ? '' : 'disabled'}>${options || `<option value="">${localizedText('暂无质量任务', 'No quality tasks')}</option>`}</select><button class="btn primary sm" id="gate-evaluate" type="button" ${selectedTask ? '' : 'disabled'}>${localizedText('评估质量门禁', 'Evaluate quality gate')}</button><button class="btn sm" id="gate-exception" type="button" ${selectedTask && hasWaivableCheck ? '' : 'disabled'} title="${selectedTask && hasWaivableCheck ? '' : esc(localizedText('请先评估质量门禁，且存在可豁免的检查项', 'Evaluate the gate first; an exception needs a failed waivable check'))}">${localizedText('添加门禁例外', 'Add gate exception')}</button></div><div class="delivery-gate-result"><div><b>${localizedText('交付报告', 'Delivery report')}</b><p class="li-sub" id="gate-report">${reportText}</p></div><div><b>${localizedText('门禁趋势', 'Gate trends')}</b><p class="li-sub" id="gate-trend">${trendText}</p></div></div></section><section class="project-workspace-group"><div class="project-workspace-group-head"><h3>${esc(t('detail.delivery.gates'))}</h3></div><div id="detail-delivery-gates"></div></section><section class="project-workspace-group"><div class="project-workspace-group-head"><h3>${esc(t('detail.delivery.reports'))}</h3></div><div id="detail-delivery-reports"></div></section><section class="detail-card delivery-evidence" id="detail-delivery-evidence"><div class="detail-card-head"><div><h3>${localizedText('质量证据', 'Quality evidence')}</h3><p class="field-note">${localizedText('仅展示通过完整性校验的可打开或下载产物。', 'Only artifacts that pass integrity checks can be opened or downloaded.')}</p></div>${hasEvidenceBundles ? `<button class="btn sm" id="cleanup-add" type="button">${localizedText('清理过期证据', 'Clean expired evidence')}</button>` : ''}</div><div class="list" id="delivery-evidence-list"></div></section></div>`;
    $('.delivery-gate-summary h3', body).textContent = localizedText('项目级质量门禁', 'Project-wide quality gate');
    $('.delivery-gate-summary .field-note', body).textContent = localizedText('此处结论综合当前项目数据，不代表所选质量任务的单独评估。', 'This result summarizes project-wide data; it is separate from the selected task assessment.');
    $$('.delivery-gate-result > div > b', body)[0].textContent = localizedText('任务级交付报告', 'Task-level delivery report');
    $$('.delivery-gate-result > div > b', body)[1].textContent = localizedText('任务级门禁趋势', 'Task-level gate trend');
    if (!selectedTask) $('.delivery-gate-result', body).outerHTML = `<div class="delivery-gate-no-task">${projectDetailEmptyHtml(localizedText('当前项目还没有质量任务。先登记任务，再运行质量门禁评估。', 'This project has no quality tasks yet. Add a task before evaluating its quality gate.'))}</div>`;
    renderGates($('#detail-delivery-gates', body), p, { pendingOnly: state.detailDeliveryFocus === 'pendingGates' });
    renderReports($('#detail-delivery-reports', body), p);
    renderDeliveryEvidence($('#delivery-evidence-list', body), p, { verifiedOnly: state.detailDeliveryFocus === 'verifiedEvidence' });
    $('#delivery-quality-task', body)?.addEventListener('change', (event) => {
      state.qualitySelectedTaskId = event.target.value || null;
      state.qualityTaskSelectionPinned = true;
      renderDeliverySection(body, p);
    });
    $('#gate-evaluate', body)?.addEventListener('click', async () => {
      const task = tasks.find((item) => item.id === $('#delivery-quality-task', body)?.value);
      if (!task) return toast(localizedText('请先创建质量任务', 'Create a quality task first'), 'err');
      try {
        const result = await api(`api/projects/${p.id}/quality-tasks/${task.id}/gates/evaluate`, { method: 'POST', body: {} });
        const [report, trend] = await Promise.all([api(`api/projects/${p.id}/quality-tasks/${task.id}/reports`), api(`api/projects/${p.id}/quality-tasks/${task.id}/gate-trends`)]);
        if (!isCurrentRender() || task.id !== selectedTaskId) return;
        $('#gate-report', body).textContent = `${report.report.verdict} · ${report.report.checks.map((check) => check.explanation).join('；')}`;
        $('#gate-trend', body).textContent = trend.trend.series.map((point) => point.verdict).join(' → ');
        toast(`${localizedText('门禁结论', 'Gate verdict')}：${result.gate.verdict}`, result.gate.verdict === 'BLOCK' ? 'err' : 'ok');
      } catch (error) { if (isCurrentRender()) toast(error.message, 'err'); }
    });
    $('#gate-exception', body)?.addEventListener('click', async () => {
      try {
        const latest = await api(`api/projects/${p.id}`);
        const gate = (latest.project.gates || []).filter((item) => item.kind === 'computed' && item.qualityTaskId === $('#delivery-quality-task', body)?.value).at(-1);
        const check = gate?.checks?.find((item) => item.status === 'failed' && item.waivable);
        if (!gate || !check) return toast(localizedText('当前没有可豁免的门禁检查项', 'No waivable gate check is available'), 'err');
        const actorLabel = await inputAction(localizedText('请填写这条门禁例外的责任人。', 'Who owns this gate exception?'), { title: localizedText('添加门禁例外', 'Add gate exception'), label: localizedText('责任人', 'Owner') });
        const reason = await inputAction(localizedText('请说明为什么需要暂时豁免这项检查。', 'Why should this check be temporarily waived?'), { title: localizedText('添加门禁例外', 'Add gate exception'), label: localizedText('例外理由', 'Reason') });
        const expiresAt = await inputAction(localizedText('请填写例外失效时间（ISO 格式，例如 2026-10-01T00:00:00Z）。', 'When should this exception expire? Use ISO format, for example 2026-10-01T00:00:00Z.'), { title: localizedText('设置例外有效期', 'Set exception expiry'), label: localizedText('失效时间', 'Expires at'), placeholder: '2026-10-01T00:00:00Z' });
        if (!actorLabel?.trim() || !reason?.trim() || !expiresAt?.trim()) return;
        await api(`api/projects/${p.id}/gates/${gate.id}/exceptions`, { method: 'POST', body: { expectedRevision: gate.revision, checkKey: check.key, actorLabel: actorLabel.trim(), reason: reason.trim(), expiresAt: expiresAt.trim() } });
        toast(localizedText('门禁例外已记录', 'Gate exception recorded'), 'ok');
        await refreshAfterMutation(p.id);
      } catch (error) { toast(error.message, 'err'); }
    });
    $('#cleanup-add', body)?.addEventListener('click', async () => {
      if (!await confirmAction(localizedText('将创建一个清理任务，默认只清理超过 30 天的过期证据。当前项目的有效证据不会被删除。要继续吗？', 'This will create a cleanup job for expired evidence older than 30 days. Valid project evidence will be kept. Continue?'), { title: localizedText('创建证据清理任务', 'Create evidence cleanup job'), confirmLabel: localizedText('创建任务', 'Create job') })) return;
      try { await api(`api/projects/${p.id}/artifact-cleanup`, { method: 'POST', body: {} }); toast(localizedText('清理任务已创建', 'Cleanup job created'), 'ok'); } catch (error) { toast(error.message, 'err'); }
    });
    api(`api/projects/${p.id}/quality-gate`).then(({ gate }) => {
      if (!isCurrentRender()) return;
      const status = $('#quality-gate-status', body);
      if (!status) return;
      const gateLabel = gate.status === 'blocked'
        ? localizedText('阻断', 'Blocked')
        : gate.status === 'not-evaluated' ? localizedText('未评估', 'Not evaluated') : localizedText('通过', 'Passed');
      status.textContent = `${localizedText('项目级', 'Project-wide')} · ${gateLabel}`;
      status.classList.toggle('danger', gate.status === 'blocked');
      status.classList.toggle('warn', gate.status === 'not-evaluated');
      $('#quality-gate-summary', body).dataset.loadState = 'ready';
      const blockerText = gate.blockers?.length
        ? gate.blockers.join('、')
        : gate.status === 'not-evaluated'
          ? localizedText('尚无测试运行，无法评估项目级质量门禁。', 'No test runs are available, so the project-level gate has not been evaluated.')
          : localizedText('当前检查项均已满足。', 'All current checks are satisfied.');
      $('#quality-gate-summary', body).insertAdjacentHTML('beforeend', `<p class="delivery-gate-blockers"><b>${localizedText('项目级检查', 'Project-level checks')}</b> · ${esc(blockerText)}</p>`);
    }).catch(() => {
      if (!isCurrentRender()) return;
      const status = $('#quality-gate-status', body);
      if (!status) return;
      status.textContent = localizedText('门禁状态暂不可用', 'Gate status unavailable');
      status.classList.add('warn');
      $('#quality-gate-summary', body).dataset.loadState = 'error';
    });
  }
  function renderActivitySection(body, p) {
    const activity = [
      ...(p.materials || []).map((item) => ({ kind: 'material', at: item.ts, item })),
      ...(p.history || []).map((item) => ({ kind: 'stage', at: item.at, item })),
    ].sort((left, right) => String(right.at || '').localeCompare(String(left.at || '')));
    const activityRows = activity.map(({ kind, at, item }) => {
      const title = kind === 'stage'
        ? `${item.from ? `${projectStageLabel(item.from)} → ` : ''}${projectStageLabel(item.to)}`
        : item.label || t('detail.activity.untitled');
      const detail = kind === 'stage'
        ? [item.by, at ? fmtDateFull(at) : ''].filter(Boolean).join(' · ')
        : [projectMaterialTypeLabel(item.type), at ? fmtTime(at) : ''].filter(Boolean).join(' · ');
      return `<div class="timeline-row"><i></i><div><b data-user-content>${esc(title)}</b><span data-user-content>${esc(detail)}</span></div></div>`;
    }).join('');
    body.innerHTML = `<div class="project-workspace-stack">
      <section class="project-workspace-group"><div class="project-workspace-group-head"><h3>${esc(t('detail.activity.schedule'))}</h3></div><div id="detail-activity-schedule"></div></section>
      <section class="project-workspace-group" id="detail-activity-past-schedule"><div class="project-workspace-group-head"><h3>${esc(t('detail.activity.pastSchedule'))}</h3></div><div class="list"></div></section>
      <section class="detail-card activity-materials" id="detail-activity-recent"><div class="detail-card-head"><div><h3>${esc(t('detail.activity.recent'))}</h3><p class="field-note">${esc(t('detail.activity.recentSub'))}</p></div><span class="badge">${activity.length}</span></div><div class="case-timeline">${activityRows || projectDetailEmptyHtml(t('detail.activity.recentEmpty'))}</div></section>
      <section class="project-workspace-group"><div class="project-workspace-group-head"><h3>${esc(t('detail.activity.knowledge'))}</h3></div><div id="detail-activity-knowledge"></div></section>
      <section class="project-workspace-group"><div class="project-workspace-group-head"><h3>${esc(t('detail.activity.minutes'))}</h3></div><div id="detail-activity-minutes"></div></section>
    </div>`;
    renderActivitySchedule($('#detail-activity-schedule', body), p);
    renderPastActivitySchedule($('#detail-activity-past-schedule .list', body), p);
    renderKnowledge($('#detail-activity-knowledge', body), p);
    renderMinutes($('#detail-activity-minutes', body), p);
  }
  async function refreshAfterMutation(id) {
    if (state.view === 'project-detail' && state.detailProjectId === id) return refreshProjectDetail(id);
    return refreshDrawer(id);
  }
  function refreshOpenProject(id) {
    if (!id) return;
    if (state.drawerProject?.id === id) refreshDrawer(id).catch(() => {});
    if (state.view === 'project-detail' && state.detailProjectId === id) refreshProjectDetail(id).catch(() => {});
  }
  function activeTestPlan(plans) {
    const sorted = [...(plans || [])].sort((left, right) => Number(right.version || 0) - Number(left.version || 0) || String(right.createdAt || '').localeCompare(String(left.createdAt || '')));
    return sorted.find((plan) => plan.status !== 'superseded') || sorted[0] || null;
  }
  function testPlanStatusLabel(status) {
    return status === 'reviewed' ? localizedText('已评审', 'Reviewed') : status === 'superseded' ? localizedText('已替代', 'Superseded') : localizedText('草稿', 'Draft');
  }
  function manualResultLabel(result) {
    return { passed: localizedText('通过', 'Passed'), failed: localizedText('失败', 'Failed'), blocked: localizedText('阻塞', 'Blocked'), skipped: localizedText('跳过', 'Skipped') }[result] || result;
  }
  function planWorkbenchMarkup(p, task, taskPlans) {
    const activePlan = activeTestPlan(taskPlans);
    const projectCases = p.testcases || [];
    const plannedIds = new Set(activePlan?.testcaseIds || []);
    const localProfiles = (p.executionProfiles || []).filter((profile) => profile.kind !== 'host' && !profile.disabled);
    const planVersionsMarkup = taskPlans.length
      ? `<div class="plan-version-list" aria-label="${localizedText('计划版本列表', 'Plan versions')}"><span class="li-sub">${localizedText('计划版本', 'Plan versions')}</span>${[...taskPlans].sort((left, right) => Number(right.version || 0) - Number(left.version || 0)).map((plan) => `<span class="badge ${plan.status === 'reviewed' ? 'verified' : plan.status === 'draft' ? 'warn' : ''}">v${esc(plan.version || 1)} · ${esc(testPlanStatusLabel(plan.status))}</span>`).join('')}</div>`
      : '';
    const scopeMarkup = projectCases.length
      ? projectCases.map((testcase) => `<label class="plan-case-option"><input type="checkbox" name="plan-case" value="${esc(testcase.id)}" data-plan-case ${plannedIds.has(testcase.id) ? 'checked' : ''}/><span><b data-user-content>${esc(testcase.title || testcase.id)}</b><small>v${esc(testcase.definitionRevision || 1)} · ${esc(testcase.priority || 'P2')} · ${esc(testcase.target || localizedText('未绑定目标', 'No target'))}</small></span></label>`).join('')
      : `<div class="li-sub">${localizedText('还没有测试用例。先新建用例，再选择计划范围。', 'No test cases yet. Create a case before selecting the plan scope.')}</div>`;
    const currentCases = activePlan ? (activePlan.testcaseIds || []).map((id) => projectCases.find((item) => item.id === id)).filter(Boolean) : [];
    const caseRows = currentCases.map((testcase) => `<article class="list-item plan-case-row" data-plan-testcase-id="${esc(testcase.id)}"><div class="li-title"><span data-user-content>${esc(testcase.title || testcase.id)}</span> <span class="badge">v${esc(testcase.definitionRevision || 1)}</span></div><p class="li-sub">${localizedText('优先级', 'Priority')} ${esc(testcase.priority || 'P2')} · ${esc(testcase.target || localizedText('未绑定目标（可人工执行）', 'No target (manual result available)'))}</p><div class="plan-case-actions"><button class="btn sm" type="button" data-plan-edit-case="${esc(testcase.id)}">${localizedText('编辑正文', 'Edit definition')}</button><button class="btn sm" type="button" data-plan-manual-case="${esc(testcase.id)}">${localizedText('记录人工结果', 'Record manual result')}</button></div></article>`).join('');
    const manualRecords = (p.manualExecutions || [])
      .filter((record) => record.qualityTaskId === task.id || (activePlan && (activePlan.testcaseIds || []).includes(record.testcaseId)))
      .slice()
      .sort((left, right) => String(right.executedAt || right.createdAt || '').localeCompare(String(left.executedAt || left.createdAt || '')) || String(right.id || '').localeCompare(String(left.id || '')))
      .slice(0, 6);
    const manualMarkup = manualRecords.length
      ? manualRecords.map((record) => {
        const testcase = projectCases.find((item) => item.id === record.testcaseId);
        const stale = !testcase || record.definitionRevision !== testcase.definitionRevision;
        return `<div class="list-item plan-manual-row" data-manual-result-id="${esc(record.id)}"><div class="li-title"><span data-user-content>${esc(testcase?.title || record.testcaseId)}</span> <span class="badge">${localizedText('人工', 'Manual')}</span><span class="badge ${record.result === 'failed' || record.result === 'blocked' ? 'warn' : 'verified'}">${esc(manualResultLabel(record.result))}</span>${stale ? `<span class="badge warn">${localizedText('旧版本', 'Stale')}</span>` : ''}</div><p class="li-sub">${esc(record.actorLabel || localizedText('未署名', 'Unattributed'))} · ${esc(fmtTime(record.executedAt || record.createdAt))}${record.note ? ` · <span data-user-content>${esc(record.note)}</span>` : ''}</p></div>`;
      }).join('')
      : `<div class="li-sub">${localizedText('暂无人工执行记录。人工结果是自报记录，不计入受控自动化运行。', 'No manual executions yet. Manual results are self-reported and never counted as controlled automation.')}</div>`;
    const reviewed = activePlan?.status === 'reviewed';
    const hasCases = Boolean(activePlan);
    const canPreview = Boolean(reviewed && localProfiles.length);
    const profileOptions = localProfiles.map((profile) => `<option value="${esc(profile.id)}">${esc(profile.name)} · v${esc(profile.currentVersion || profile.version || 1)}</option>`).join('');
    const runNote = !activePlan
      ? localizedText('先创建并评审测试计划，再选择本地执行配置。', 'Create and review a test plan before choosing a local execution profile.')
      : !reviewed
        ? localizedText('当前计划还是草稿。评审后才能生成运行预览。', 'This plan is still a draft. Review it before previewing a run.')
        : !localProfiles.length
          ? localizedText('还没有本地执行配置，请在下方“执行配置”新建。', 'No local execution profile yet. Create one in Execution profiles below.')
          : localizedText('预览会核对计划版本、执行配置、用例定义和目标。', 'The preview checks the plan version, profile, testcase definitions, and targets.');
    return `<section class="detail-card plan-workbench" id="plan-workbench" data-plan-workbench data-task-id="${esc(task.id)}">
      <div class="detail-card-head"><div><h3>${localizedText('测试计划与执行', 'Test plan & execution')}</h3><p class="field-note">${localizedText('在界面完成用例范围、正文、评审、版本和目标核对；受控自动化与人工结果分开记录。', 'Manage scope, definitions, review, versions, and targets here. Controlled automation and manual results stay separate.')}</p></div><button class="btn sm" type="button" data-plan-new-case>＋ ${localizedText('新建用例', 'New case')}</button></div>
      ${planVersionsMarkup}
      <div class="plan-actions plan-review-row">${hasCases ? `<span class="badge ${activePlan.status === 'reviewed' ? 'verified' : 'warn'}">${localizedText('当前计划', 'Current plan')} v${esc(activePlan.version || 1)} · ${esc(testPlanStatusLabel(activePlan.status))}</span>${activePlan.status === 'reviewed' ? `<span class="li-sub">${localizedText('评审人', 'Reviewed by')} ${esc(activePlan.reviewedBy || '')}${activePlan.reviewedAt ? ` · ${esc(fmtTime(activePlan.reviewedAt))}` : ''}</span>` : `<button class="btn sm" type="button" data-plan-review>${localizedText('评审计划', 'Review plan')}</button>`}` : `<span class="badge">${localizedText('尚无测试计划', 'No test plan yet')}</span>`}</div>
      <form class="plan-scope-form" data-plan-scope-form>
        <fieldset class="plan-scope-set"><legend>${localizedText('用例范围', 'Test case scope')}</legend><div class="plan-case-grid">${scopeMarkup}</div></fieldset>
        <div class="plan-actions"><button class="btn primary sm" type="submit">${hasCases ? localizedText('保存范围并创建新版本', 'Save scope as new version') : localizedText('创建初始计划', 'Create initial plan')}</button></div>
      </form>
      ${hasCases ? `<div class="plan-case-list"><h4>${localizedText('当前计划用例', 'Cases in the current plan')}</h4>${caseRows || `<div class="li-sub">${localizedText('当前计划没有用例，请调整范围并保存新版本。', 'This plan has no cases. Adjust the scope and save a new version.')}</div>`}</div>` : ''}
      <div class="plan-run-box"><h4>${localizedText('受控自动化', 'Controlled automation')}</h4><div class="plan-actions"><label class="li-sub" for="plan-profile-select">${localizedText('本地执行配置', 'Local execution profile')}</label><select id="plan-profile-select" name="plan-profile" ${localProfiles.length ? '' : 'disabled'}>${profileOptions || `<option>${localizedText('请先新建执行配置', 'Create an execution profile first')}</option>`}</select><button class="btn primary sm" type="button" data-plan-run-preview ${canPreview ? '' : 'disabled'}>${localizedText('生成运行预览', 'Preview run')}</button></div><p class="field-note">${runNote}</p><div class="plan-preview" id="plan-run-preview" hidden></div></div>
      <div class="plan-manual"><h4>${localizedText('人工执行记录', 'Manual execution records')}</h4>${manualMarkup}</div>
    </section>`;
  }
  function bindPlanWorkbench(body, project, task, taskPlans) {
    const section = $('#plan-workbench', body);
    if (!section) return;
    const activePlan = activeTestPlan(taskPlans);
    const reload = () => refreshAfterMutation(project.id);
    const scopeForm = $('[data-plan-scope-form]', section);
    scopeForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const ids = $$('[data-plan-case]:checked', section).map((input) => input.value);
      if (!ids.length) return toast(localizedText('至少选择一个用例。', 'Select at least one test case.'), 'err');
      const submit = $('button[type="submit"]', scopeForm);
      if (submit) submit.disabled = true;
      try {
        if (activePlan) {
          await api(`api/projects/${project.id}/test-plans/${activePlan.id}/versions`, { method: 'POST', body: { expectedRevision: activePlan.version, testcaseIds: ids } });
          toast(localizedText('已保存为新的计划版本', 'Saved as a new plan version'), 'ok');
        } else {
          await api(`api/projects/${project.id}/test-plans`, { method: 'POST', body: { qualityTaskId: task.id, testcaseIds: ids } });
          toast(localizedText('测试计划已创建', 'Test plan created'), 'ok');
        }
        await reload();
      } catch (error) {
        toast(error.message, 'err');
        if (submit) submit.disabled = false;
      }
    });
    $('[data-plan-review]', section)?.addEventListener('click', async () => {
      if (!activePlan) return;
      const actor = await inputAction(localizedText('请填写评审人标签。该标签由操作者自报。', 'Who reviewed the plan? This label is self-reported.'), { title: localizedText('评审测试计划', 'Review test plan'), label: localizedText('评审人', 'Reviewer') });
      if (actor === null) return;
      if (!actor.trim()) return toast(localizedText('评审人不能为空。', 'Enter a reviewer label.'), 'err');
      try {
        await api(`api/projects/${project.id}/test-plans/${activePlan.id}/review`, { method: 'POST', body: { expectedRevision: activePlan.version, actorLabel: actor.trim() } });
        toast(localizedText('测试计划已评审', 'Test plan reviewed'), 'ok');
        await reload();
      } catch (error) { toast(error.message, 'err'); }
    });
    $('[data-plan-new-case]', section)?.addEventListener('click', () => openNewPlanTestCaseModal(project));
    $$('[data-plan-edit-case]', section).forEach((button) => button.addEventListener('click', () => {
      const testcase = (project.testcases || []).find((item) => item.id === button.dataset.planEditCase);
      if (testcase) openTestCaseEditor(project, testcase);
    }));
    $$('[data-plan-manual-case]', section).forEach((button) => button.addEventListener('click', () => {
      const testcase = (project.testcases || []).find((item) => item.id === button.dataset.planManualCase);
      if (testcase) openManualExecutionModal(project, testcase, activePlan);
    }));
    $('[data-plan-run-preview]', section)?.addEventListener('click', async () => {
      if (!activePlan) return;
      const profileId = $('#plan-profile-select', section)?.value;
      if (!profileId) return toast(localizedText('请选择本地执行配置。', 'Choose a local execution profile.'), 'err');
      const button = $('[data-plan-run-preview]', section);
      if (button) button.disabled = true;
      try {
        const result = await api(`api/projects/${project.id}/test-plans/${activePlan.id}/run-preview`, { method: 'POST', body: { profileId } });
        renderPlanRunPreview(section, project, activePlan, result.preview);
      } catch (error) { toast(error.message, 'err'); }
      finally { if (button) button.disabled = false; }
    });
    bindPlanRunPreview(section, project, activePlan);
  }
  function bindPlanRunPreview(section, project, activePlan) {
    const box = $('#plan-run-preview', section);
    if (!box) return;
    const boxButton = box.querySelector('[data-plan-run-start]');
    if (!boxButton) return;
    boxButton.addEventListener('click', async () => {
      boxButton.disabled = true;
      try {
        const result = await api(`api/projects/${project.id}/test-plans/${activePlan.id}/runs`, { method: 'POST', body: { previewToken: boxButton.dataset.planRunToken } });
        toast(localizedText(`本地运行已排队：${result.run.status}`, `Local run queued: ${result.run.status}`), 'ok');
        await refreshAfterMutation(project.id);
      } catch (error) {
        toast(error.message, 'err');
        boxButton.disabled = false;
      }
    });
  }
  function planTargetStatusLabel(status) {
    return {
      bound: localizedText('目标就绪', 'Target ready'),
      'missing-target': localizedText('未绑定目标', 'Missing target'),
      'invalid-target': localizedText('目标无效', 'Invalid target'),
      'missing-file': localizedText('目标文件不存在', 'Target file missing'),
      'outside-workspace': localizedText('目标超出工作区', 'Outside workspace'),
      changed: localizedText('定义已变化', 'Definition changed'),
    }[status] || status;
  }
  function renderPlanRunPreview(section, project, activePlan, preview) {
    const box = $('#plan-run-preview', section);
    if (!box) return;
    const cases = preview.testcaseTargets || [];
    const rows = cases.map((entry) => {
      const testcase = (project.testcases || []).find((item) => item.id === entry.testcaseId);
      return `<li><b data-user-content>${esc(testcase?.title || entry.testcaseId)}</b> · ${esc(planTargetStatusLabel(entry.status || (entry.target ? 'ready' : 'missing')))}${entry.target ? ` · <code>${esc(entry.target)}</code>` : ''}${entry.reason ? ` · ${esc(entry.reason)}` : ''}</li>`;
    }).join('');
    const unresolved = (preview.unresolvedTestcaseIds || []).length;
    box.hidden = false;
    const regression = preview.regressionSet;
    const regressionInfo = regression
      ? `<p class="field-note">${localizedText('回归集', 'Regression set')} <code>${esc(regression.id)}</code> · v${esc(regression.version)} · ${localizedText('实际用例', 'Actual cases')} ${esc((preview.testcaseIds || []).length)}${(regression.excludedTestcaseIds || []).length ? ` · ${localizedText('已排除', 'Excluded')} ${esc(regression.excludedTestcaseIds.length)}` : ''}${(regression.outOfPlanTestcaseIds || []).length ? ` · ${localizedText('不在当前计划', 'Outside current plan')} ${esc(regression.outOfPlanTestcaseIds.length)}` : ''}</p>`
      : '';
    box.innerHTML = `<div class="plan-actions"><b>${localizedText('运行预览', 'Run preview')} · v${esc(activePlan.version || 1)}</b><span class="badge ${preview.runnable ? 'verified' : 'warn'}">${preview.runnable ? localizedText('可运行', 'Runnable') : localizedText('存在缺口', 'Blocked')}</span></div><p class="field-note">${localizedText('定义摘要', 'Definition digest')} <code>${esc(String(preview.definitionDigest || '').slice(0, 12))}</code>${preview.profileVersion ? ` · ${localizedText('配置版本', 'Profile')} v${esc(preview.profileVersion)}` : ''}${unresolved ? ` · ${unresolved} ${localizedText('个缺口', 'gaps')}` : ''}</p>${regressionInfo}<ul>${rows || `<li>${preview.scopeEmpty ? localizedText('回归集当前没有可执行用例。', 'The regression set has no executable cases.') : localizedText('计划没有逐用例目标记录。', 'No per-case targets were recorded for this plan.')}</li>`}</ul>${preview.runnable ? `<div class="plan-actions"><button class="btn primary sm" type="button" data-plan-run-start data-plan-run-token="${esc(preview.previewToken)}">${localizedText('开始本地运行', 'Start local run')}</button></div>` : `<p class="li-sub">${localizedText('补齐缺失目标并重新生成预览后才能开始运行。', 'Fix missing targets and preview again before starting a run.')}</p>`}`;
    bindPlanRunPreview(section, project, activePlan);
  }
  function openTestCaseEditor(project, testcase) {
    const priorityOptions = ['P0', 'P1', 'P2', 'P3'].map((priority) => `<option value="${priority}" ${priority === (testcase.priority || 'P2') ? 'selected' : ''}>${priority}</option>`).join('');
    const modal = modalShell(localizedText('编辑用例正文', 'Edit testcase definition'), localizedText(`当前为 v${testcase.definitionRevision || 1}；保存后会生成新的正文版本。`, `Current version v${testcase.definitionRevision || 1}; saving creates a new definition version.`), `<form class="plan-modal-form" id="plan-case-edit-form"><div class="field"><label for="pc-title">${localizedText('用例标题', 'Case title')}</label><input id="pc-title" name="title" required value="${esc(testcase.title || '')}"/></div><div class="field"><label for="pc-priority">${localizedText('优先级', 'Priority')}</label><select id="pc-priority" name="priority">${priorityOptions}</select></div><div class="field"><label for="pc-preconditions">${localizedText('前置条件', 'Preconditions')}</label><textarea id="pc-preconditions" name="preconditions" rows="2">${esc(testcase.preconditions || '')}</textarea></div><div class="field"><label for="pc-steps">${localizedText('执行步骤', 'Steps')}</label><textarea id="pc-steps" name="steps" rows="4">${esc(testcase.steps || '')}</textarea></div><div class="field"><label for="pc-expected">${localizedText('预期结果', 'Expected result')}</label><textarea id="pc-expected" name="expected" rows="3">${esc(testcase.expected || '')}</textarea></div><div class="field"><label for="pc-actor">${localizedText('操作者标签（自报，可选）', 'Operator label (self-reported, optional)')}</label><input id="pc-actor" name="actorLabel" value=""/></div><p class="field-note">${localizedText('执行目标由当前用例绑定决定；正文更新后旧计划版本不能继续借用当前运行结论。', 'The execution target stays as currently bound. After a definition change, old plan versions cannot reuse a current run conclusion.')}</p><div class="modal-foot"><button class="btn" type="button" data-plan-modal-cancel>${localizedText('取消', 'Cancel')}</button><button class="btn primary" type="submit">${localizedText('保存正文', 'Save definition')}</button></div></form>`, true);
    $('[data-plan-modal-cancel]', modal).addEventListener('click', closeModal);
    const form = $('#plan-case-edit-form', modal);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const payload = { expectedRevision: testcase.definitionRevision || 1, title: String(data.get('title') || '').trim(), priority: data.get('priority'), preconditions: data.get('preconditions') || '', steps: data.get('steps') || '', expected: data.get('expected') || '' };
      if (String(data.get('actorLabel') || '').trim()) payload.actorLabel = String(data.get('actorLabel')).trim();
      try {
        await api(`api/projects/${project.id}/testcases/${encodeURIComponent(testcase.id)}`, { method: 'PATCH', body: payload });
        closeModal();
        await refreshAfterMutation(project.id);
        toast(localizedText('用例正文已更新', 'Testcase definition updated'), 'ok');
      } catch (error) { toast(error.message, 'err'); }
    });
  }
  function openManualExecutionModal(project, testcase, plan) {
    const modal = modalShell(localizedText('记录人工执行结果', 'Record manual execution'), localizedText(`用例 v${testcase.definitionRevision || 1}。人工结果是自报记录，不是受控自动化运行或证据。`, `Testcase v${testcase.definitionRevision || 1}. Manual results are self-reported, not controlled automation or evidence.`), `<form class="plan-modal-form" id="plan-manual-form"><div class="field"><label for="pm-result">${localizedText('实际结果', 'Actual result')}</label><select id="pm-result" name="result" required><option value="passed">${localizedText('通过', 'Passed')}</option><option value="failed">${localizedText('失败', 'Failed')}</option><option value="blocked">${localizedText('阻塞', 'Blocked')}</option><option value="skipped">${localizedText('跳过', 'Skipped')}</option></select></div><div class="field"><label for="pm-actor">${localizedText('执行人标签（自报）', 'Tester label (self-reported)')}</label><input id="pm-actor" name="actorLabel" required autocomplete="off" spellcheck="false" value=""/></div><div class="field"><label for="pm-note">${localizedText('备注', 'Note')}</label><textarea id="pm-note" name="note" rows="3" maxlength="4000"></textarea></div><div class="field"><label for="pm-evidence">${localizedText('证据 ID（逗号分隔，可选）', 'Evidence IDs (comma-separated, optional)')}</label><input id="pm-evidence" name="evidenceRefs" autocomplete="off" spellcheck="false" value=""/></div><div class="field"><label for="pm-defects">${localizedText('缺陷 ID（逗号分隔，可选）', 'Defect IDs (comma-separated, optional)')}</label><input id="pm-defects" name="defectRefs" autocomplete="off" spellcheck="false" value=""/></div><div class="field plan-attest-field"><label class="plan-attest-label" for="pm-attest"><input id="pm-attest" name="attest" type="checkbox" required/>${localizedText('我确认这是一条人工自报记录（manual-attested），不替代受控自动化或质量门禁证据。', 'I confirm this is a manual-attested record and does not replace controlled automation or gate evidence.')}</label></div><div class="modal-foot"><button class="btn" type="button" data-plan-modal-cancel>${localizedText('取消', 'Cancel')}</button><button class="btn primary" type="submit">${localizedText('保存人工结果', 'Save manual result')}</button></div></form>`, true);
    $('[data-plan-modal-cancel]', modal).addEventListener('click', closeModal);
    const form = $('#plan-manual-form', modal);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const splitRefs = (value) => String(value || '').split(/[\s,，]+/).map((item) => item.trim()).filter(Boolean);
      const actorLabel = String(data.get('actorLabel') || '').trim();
      if (!actorLabel) return toast(localizedText('请填写执行人标签。', 'Enter a tester label.'), 'err');
      try {
        await api(`api/projects/${project.id}/testcases/${encodeURIComponent(testcase.id)}/manual-executions`, { method: 'POST', body: { expectedRevision: testcase.definitionRevision || 1, result: data.get('result'), resultTrust: 'manual-attested', actorLabel, executedAt: new Date().toISOString(), note: String(data.get('note') || ''), evidenceRefs: splitRefs(data.get('evidenceRefs')), defectRefs: splitRefs(data.get('defectRefs')), ...(plan?.id ? { planId: plan.id } : {}) } });
        closeModal();
        await refreshAfterMutation(project.id);
        toast(localizedText('人工执行结果已记录', 'Manual execution recorded'), 'ok');
      } catch (error) { toast(error.message, 'err'); }
    });
  }
  function openNewPlanTestCaseModal(project) {
    const modal = modalShell(localizedText('新建测试用例', 'New test case'), localizedText('先创建一个可执行、预期可判定的用例，然后回到计划工作台选择范围。', 'Create an executable case with a decidable expected result, then select it in the plan workbench.'), `<form class="plan-modal-form" id="plan-new-case-form"><div class="field"><label for="pn-title">${localizedText('用例标题', 'Case title')}</label><input id="pn-title" name="title" required value=""/></div><div class="field"><label for="pn-priority">${localizedText('优先级', 'Priority')}</label><select id="pn-priority" name="priority"><option value="P0">P0</option><option value="P1">P1</option><option value="P2" selected>P2</option><option value="P3">P3</option></select></div><div class="field"><label for="pn-target">${localizedText('执行目标（项目工作区相对路径，可选）', 'Execution target (workspace-relative path, optional)')}</label><input id="pn-target" name="target" placeholder="test/fixtures/runner/pass.fixture.mjs" autocomplete="off" spellcheck="false" value=""/></div><div class="field"><label for="pn-preconditions">${localizedText('前置条件', 'Preconditions')}</label><textarea id="pn-preconditions" name="preconditions" rows="2"></textarea></div><div class="field"><label for="pn-steps">${localizedText('执行步骤', 'Steps')}</label><textarea id="pn-steps" name="steps" rows="4"></textarea></div><div class="field"><label for="pn-expected">${localizedText('预期结果', 'Expected result')}</label><textarea id="pn-expected" name="expected" rows="3"></textarea></div><div class="modal-foot"><button class="btn" type="button" data-plan-modal-cancel>${localizedText('取消', 'Cancel')}</button><button class="btn primary" type="submit">${localizedText('创建用例', 'Create case')}</button></div></form>`, true);
    $('[data-plan-modal-cancel]', modal).addEventListener('click', closeModal);
    const form = $('#plan-new-case-form', modal);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const payload = { title: String(data.get('title') || '').trim(), priority: data.get('priority'), target: String(data.get('target') || '').trim(), preconditions: String(data.get('preconditions') || ''), steps: String(data.get('steps') || ''), expected: String(data.get('expected') || '') };
      try {
        await api(`api/projects/${project.id}/testcases`, { method: 'POST', body: payload });
        closeModal();
        await refreshAfterMutation(project.id);
        toast(localizedText('测试用例已创建', 'Test case created'), 'ok');
      } catch (error) { toast(error.message, 'err'); }
    });
  }
  function renderQualityTasks(body, p) {
    const allTasks = [...(p.qualityTasks || [])];
    const confirmationTaskIds = new Set((state.detailActionQueue || []).filter((item) => item.kind === 'quality_task_confirm').map((item) => item.entityId || item.target?.entityId).filter(Boolean));
    const sortedTasks = allTasks.sort((left, right) => Number(confirmationTaskIds.has(right.id)) - Number(confirmationTaskIds.has(left.id)) || String(right.updatedAt || right.createdAt || '').localeCompare(String(left.updatedAt || left.createdAt || '')));
    const selectedTask = sortedTasks.find((item) => item.id === state.qualitySelectedTaskId) || sortedTasks[0] || null;
    state.qualitySelectedTaskId = selectedTask?.id || null;
    const tasks = selectedTask ? [selectedTask] : [];
    const evidence = p.evidenceBundles || [];
    const analyses = p.failureAnalyses || [];
    const regressions = p.regressionSets || [];
    const testRuns = p.testruns || [];
    const plans = p.testPlans || [];
    const runById = new Map(testRuns.map((run) => [run.id, run]));
    const runTaskId = (run) => qualityTaskIdForRun(p, run?.id);
    const taskRunIds = new Set(selectedTask ? testRuns.filter((run) => runTaskId(run) === selectedTask.id).map((run) => run.id) : []);
    const taskPlans = selectedTask ? plans.filter((plan) => plan.qualityTaskId === selectedTask.id) : [];
    const taskRuns = testRuns.filter((run) => taskRunIds.has(run.id));
    const taskEvidence = selectedTask ? evidence.filter((bundle) => bundle.qualityTaskId === selectedTask.id || taskRunIds.has(bundle.testRunId)) : [];
    const taskAnalyses = selectedTask ? analyses.filter((item) => item.qualityTaskId === selectedTask.id || item.taskId === selectedTask.id || taskRunIds.has(item.testRunId)) : [];
    const taskRegressions = selectedTask ? regressions.filter((item) => item.qualityTaskId === selectedTask.id) : [];
    const projectRuns = testRuns.filter((run) => !runTaskId(run));
    const projectAnalyses = analyses.filter((item) => !item.qualityTaskId && !item.taskId && !taskRunIds.has(item.testRunId) && !runTaskId(runById.get(item.testRunId)));
    const projectEvidence = evidence.filter((bundle) => !bundle.qualityTaskId && !runTaskId(runById.get(bundle.testRunId)));
    const projectRegressions = regressions.filter((item) => !item.qualityTaskId);
    const evidenceState = (item) => evidenceStatusLabel(item);
    const itemText = (item) => {
      if (typeof item === 'string' || typeof item === 'number') return String(item);
      if (!item || typeof item !== 'object') return '';
      return item.condition || item.title || item.area || item.label || item.description || item.reason || item.summary || item.value || item.ref || item.snapshot || item.decision || item.action || JSON.stringify(item);
    };
    const renderItems = (items, empty) => items?.length ? `<ul class="quality-detail-list">${items.map((item) => `<li data-user-content>${esc(itemText(item))}</li>`).join('')}</ul>` : `<div class="li-sub">${empty}</div>`;
    const originText = (task) => task.analysisOrigin === 'agent' ? localizedText('DSH 分析', 'DSH analysis') : localizedText('人工录入', 'Manual');
    const taskDetailMarkup = selectedTask ? (() => {
      const riskItems = (selectedTask.risks || []).map((risk) => ({ ...risk, title: [risk.title || risk.description || risk.reason || localizedText('未命名风险', 'Untitled risk'), riskSeverityLabel(risk.severity), riskAssessmentLabel(risk.assessmentStatus), riskDispositionLabel(risk.dispositionStatus)].filter(Boolean).join(' · ') }));
      const sourceItems = (selectedTask.sources || []).map((source) => ({ title: [source.type, source.ref, source.digest ? `${source.digest.slice(0, 12)}…` : '', source.byteSize === undefined ? '' : `${source.byteSize} B`].filter(Boolean).join(' · ') }));
      const plansMarkup = taskPlans.length ? taskPlans.map((plan) => {
        const names = (plan.testcaseIds || []).map((id) => (p.testcases || []).find((testcase) => testcase.id === id)?.title).filter(Boolean);
        return `<article class="quality-linked-item" data-test-plan-id="${esc(plan.id)}"><b>v${esc(plan.version || 1)} · ${esc(plan.status || 'draft')}</b><span>${esc((plan.testcaseIds || []).length)} ${localizedText('个用例', 'cases')}${names.length ? ` · ${esc(names.slice(0, 3).join('、'))}` : ''}</span></article>`;
      }).join('') : `<div class="li-sub">${localizedText('暂无关联测试计划', 'No linked test plans')}</div>`;
      const runsMarkup = taskRuns.length ? taskRuns.map((run) => `<article class="quality-linked-item" data-test-run-id="${esc(run.id)}"><b>${esc(run.status || localizedText('状态未知', 'Unknown status'))} · ${esc(run.executor || run.mode || '')}</b><span>${esc(run.summary || run.id)}${run.updatedAt || run.createdAt ? ` · ${esc(fmtTime(run.updatedAt || run.createdAt))}` : ''}</span></article>`).join('') : `<div class="li-sub">${localizedText('暂无关联测试运行', 'No linked test runs')}</div>`;
      const evidenceMarkup = taskEvidence.length ? taskEvidence.map((bundle) => `<article class="quality-linked-item" data-quality-evidence-id="${esc(bundle.id)}"><b>${esc(bundle.id)} · ${esc(evidenceState(bundle))}</b><span>${esc(bundle.testRunId || localizedText('未关联运行', 'No linked run'))}</span></article>`).join('') : `<div class="li-sub">${localizedText('暂无关联证据包', 'No linked evidence bundles')}</div>`;
      const analysesMarkup = taskAnalyses.length ? taskAnalyses.map((item) => `<article class="quality-linked-item"><b>${esc(item.summary || item.id)} · ${esc(item.status || 'proposed')}</b><span>${esc(item.failureStep || item.testRunId || '')}</span></article>`).join('') : `<div class="li-sub">${localizedText('暂无关联故障分析', 'No linked failure analyses')}</div>`;
      const regressionMarkup = taskRegressions.length ? taskRegressions.map((set) => `<article class="quality-linked-item"><b>${esc(set.name || set.id)} · ${esc(set.status || 'manual')}</b><span>${(set.cases?.length || set.testCaseIds?.length || 0)} ${localizedText('个用例', 'cases')}</span></article>`).join('') : `<div class="li-sub">${localizedText('暂无关联回归集', 'No linked regression sets')}</div>`;
      return `<article class="list-item quality-task-card quality-task-selected" data-quality-task-id="${esc(selectedTask.id)}"><div class="quality-task-title"><h3 data-user-content>${esc(selectedTask.title)}</h3><span class="badge">v${selectedTask.version || 1}</span></div><div class="li-meta"><span>${localizedText('阶段', 'Stage')}：<b data-user-content data-task-stage="${esc(selectedTask.stage || 'intake')}">${esc(qualityTaskStageLabel(selectedTask.stage))}</b></span><span>${localizedText('结果来源', 'Origin')}：<b>${originText(selectedTask)}</b></span>${selectedTask.updatedAt ? `<span>${localizedText('最近更新', 'Updated')}：${esc(fmtTime(selectedTask.updatedAt))}</span>` : ''}</div><div class="quality-task-fields"><section><h4>${t('detail.task.acceptance')}</h4>${renderItems(selectedTask.acceptanceCriteria, localizedText('暂无验收标准', 'No acceptance criteria'))}</section><section><h4>${t('detail.task.risks')}</h4>${renderItems(riskItems, localizedText('暂无已记录风险', 'No recorded risks'))}</section><section><h4>${t('detail.task.scope')}</h4>${renderItems(selectedTask.testScope, localizedText('暂无测试范围', 'No test scope recorded'))}</section><section><h4>${t('detail.task.sources')}</h4>${renderItems(sourceItems, localizedText('暂无已采集来源', 'No captured sources'))}</section><section class="span-2"><h4>${t('detail.task.decisions')}</h4>${renderItems(selectedTask.decisions, localizedText('暂无分析决策', 'No analysis decisions'))}</section></div><div class="quality-linked-records"><section><h4>${t('detail.task.plans')}</h4><div class="quality-linked-list">${plansMarkup}</div></section><section><h4>${t('detail.task.runs')}</h4><div class="quality-linked-list">${runsMarkup}</div></section><section><h4>${t('detail.task.evidence')}</h4><div class="quality-linked-list">${evidenceMarkup}</div></section><section><h4>${localizedText('故障分析', 'Failure analyses')}</h4><div class="quality-linked-list">${analysesMarkup}</div></section><section><h4>${localizedText('关联回归集', 'Linked regression sets')}</h4><div class="quality-linked-list">${regressionMarkup}</div></section></div></article>`;
    })() : `<article class="detail-card quality-task-empty"><h3>${t('detail.task.empty')}</h3><p>${t('detail.task.selectEmpty')}</p><button class="btn sm" type="button" data-open-project-dsh>${esc(t('detail.empty.continueInDsh'))}</button></article>`;
    const taskListMarkup = sortedTasks.length ? sortedTasks.map((task) => {
      const needsConfirmation = confirmationTaskIds.has(task.id);
      const selected = task.id === selectedTask?.id;
      const activeRisks = (task.risks || []).filter(isActiveQualityRisk);
      const severityOrder = ['critical', 'high', 'major', 'medium', 'minor', 'low', 'trivial'];
      const severityRank = (severity) => {
        const rank = severityOrder.indexOf(severity);
        return rank < 0 ? severityOrder.length : rank;
      };
      const primaryRisk = activeRisks.slice().sort((left, right) => severityRank(left.severity) - severityRank(right.severity))[0];
      const riskTitle = primaryRisk && (primaryRisk.title || primaryRisk.description || primaryRisk.reason || localizedText('未命名风险', 'Untitled risk'));
      const riskSeverity = primaryRisk && ((currentLang() === 'en' ? SEVERITY_EN : SEVERITY_CN)[primaryRisk.severity] || primaryRisk.severity || localizedText('未分级', 'Unrated'));
      const riskMarkup = primaryRisk
        ? `<span class="quality-task-choice-risk"><span class="badge ${['critical', 'high', 'major'].includes(primaryRisk.severity) ? 'danger' : 'warn'}">${esc(riskSeverity)}</span><span data-user-content>${esc(riskTitle)}</span>${activeRisks.length > 1 ? `<small>${esc(localizedText(`另有 ${activeRisks.length - 1} 项`, `+${activeRisks.length - 1} more`))}</small>` : ''}</span>`
        : `<span class="quality-task-choice-risk is-empty">${esc(localizedText('暂无待处置风险', 'No open risks'))}</span>`;
      return `<button class="quality-task-choice${selected ? ' selected' : ''}" type="button" data-quality-task-select="${esc(task.id)}" aria-pressed="${selected}"><span class="quality-task-choice-title" data-user-content>${esc(task.title)}</span><span class="quality-task-choice-meta"><span data-user-content>${esc(qualityTaskStageLabel(task.stage))}</span><span>${esc(fmtTime(task.updatedAt || task.createdAt))}</span></span>${riskMarkup}${needsConfirmation ? `<span class="badge warn">${t('detail.task.needsConfirmation')}</span>` : ''}</button>`;
    }).join('') : `<div class="quality-task-list-empty">${projectDetailEmptyHtml(t('detail.task.empty'))}</div>`;
    const projectRecords = [
      ...projectRuns.map((run) => `<div class="list-item">${esc(`${localizedText('测试运行', 'Test run')} · ${run.status || localizedText('状态未知', 'Unknown status')} · ${run.summary || run.id}`)}</div>`),
      ...projectAnalyses.map((item) => `<article class="list-item" data-project-analysis-id="${esc(item.id)}"><div class="li-title">${localizedText('故障分析', 'Failure analysis')} · ${esc(item.summary || item.id)}</div><div class="li-sub">${esc(item.status || 'proposed')}</div></article>`),
      ...projectEvidence.map((bundle) => `<div class="list-item">${esc(`${localizedText('证据包', 'Evidence bundle')} · ${bundle.id} · ${evidenceState(bundle)}`)}</div>`),
      ...projectRegressions.map((set) => {
        const total = set.cases?.length || set.testCaseIds?.length || 0;
        const included = set.cases ? set.cases.filter((entry) => entry.included !== false).length : total;
        return `<article class="list-item" data-project-regression-id="${esc(set.id)}"><div class="li-title">${esc(set.name || set.id)} · ${esc(set.status || 'manual')} · ${included}/${total} ${localizedText('个用例', 'cases')}</div><div class="li-sub">${localizedText('项目级回归集', 'Project regression set')}</div></article>`;
      }),
    ];
    const projectRunSummary = testRuns.length ? testRuns.map((run) => {
      const taskId = runTaskId(run);
      const taskTitle = tasks.find((task) => task.id === taskId)?.title || allTasks.find((task) => task.id === taskId)?.title;
      return `<article class="quality-linked-item" data-project-test-run-id="${esc(run.id)}"><b>${esc(run.status || localizedText('状态未知', 'Unknown status'))} · ${esc(run.executor || run.mode || '')}</b><span>${esc(run.summary || run.id)}${taskTitle ? ` · ${localizedText('任务', 'Task')}：${esc(taskTitle)}` : ` · ${localizedText('项目级运行', 'Project-level run')}`}${run.updatedAt || run.createdAt ? ` · ${esc(fmtTime(run.updatedAt || run.createdAt))}` : ''}</span></article>`;
    }).join('') : `<div class="li-sub">${esc(t('detail.task.projectRunsEmpty'))}</div>`;
    body.innerHTML = `<div class="tab-toolbar"><div><b>${localizedText('质量任务', 'Quality tasks')}</b><span>${t('detail.task.listSub')}</span></div><button class="btn primary sm" id="qt-add" type="button">＋ ${localizedText('新建质量任务', 'New quality task')}</button></div>
      <div class="quality-workspace"><aside class="detail-card quality-task-list-panel" id="quality-task-list"><div class="quality-task-list-head"><h3>${t('detail.task.list')}</h3><span class="badge">${sortedTasks.length}</span></div><div class="quality-task-choices">${taskListMarkup}</div></aside>
        <main id="quality-task-detail" class="quality-task-detail">${taskDetailMarkup}
          <section class="detail-card quality-regression-tools"><div class="detail-card-head"><div><h3>${localizedText('故障分析与回归集', 'Failure analysis & regression')}</h3><p class="field-note">${localizedText('聚焦当前选中任务的分析与回归动作。', 'Review analysis and regression actions for the selected task.')}</p></div></div>
            <div class="radar-grid"><div class="radar-stat"><b>${taskAnalyses.length}</b><span>${localizedText('关联故障分析', 'Linked analyses')}</span></div><div class="radar-stat"><b>${taskRegressions.length}</b><span>${localizedText('关联回归集', 'Linked regression sets')}</span></div><div class="radar-stat"><b>${taskRuns.length}</b><span>${localizedText('关联测试运行', 'Linked test runs')}</span></div></div>
            <div class="list quality-asset-list"><div class="list-item" data-asset-kind="analyses"><div class="li-title">${localizedText('故障分析', 'Failure analyses')}</div><div class="li-sub">${taskAnalyses.map((item) => `${esc(item.summary || item.id)} · ${esc(item.status || 'proposed')}${item.failureStep ? ` · ${esc(item.failureStep)}` : ''}${item.confidence === null || item.confidence === undefined ? '' : ` · ${Math.round(Number(item.confidence) * 100)}%`}`).join('、') || localizedText('暂无关联故障分析', 'No linked failure analyses')}</div></div><div class="list-item" data-asset-kind="regressions"><div class="li-title">${localizedText('回归集', 'Regression sets')}</div><div class="li-sub">${taskRegressions.map((item) => { const total = item.cases?.length || item.testCaseIds?.length || 0; const included = item.cases ? item.cases.filter((entry) => entry.included !== false).length : total; return `${esc(item.name || item.id)} · ${esc(item.status || 'manual')} · ${included}/${total} ${localizedText('个用例', 'cases')}`; }).join('、') || localizedText('暂无回归集', 'No regression sets')}</div></div><div class="list-item" data-asset-kind="runs"><div class="li-title">${localizedText('修复前后对比', 'Before/after comparison')}</div><div class="li-sub">${localizedText('选择同一测试计划的两个终态运行进行对比。', 'Compare two terminal runs from the same test plan.')}</div></div></div>
          </section>
          <section class="detail-card execution-card"><div class="detail-card-head"><div><h3>${localizedText('执行配置', 'Execution profiles')}</h3><p class="field-note">${localizedText('供当前项目的质量任务选择使用。', 'Available to the current project quality tasks.')}</p></div><button class="btn primary sm" id="ep-add" type="button">＋ ${localizedText('新建执行配置', 'New execution profile')}</button></div><div class="list">${(p.executionProfiles || []).filter((profile) => profile.kind !== 'host').map((profile) => `<div class="list-item"><div class="li-title">${esc(profile.name)} · v${profile.currentVersion || profile.version || 1}</div></div>`).join('') || emptyHtml(localizedText('暂无执行配置', 'No execution profiles'))}</div></section>
        </main></div>
      <section class="detail-card project-run-summary" id="project-run-summary"><div class="detail-card-head"><div><h3>${t('detail.task.projectRunSummary')}</h3><p class="field-note">${t('detail.task.projectRunSummarySub')}</p></div><span class="badge">${testRuns.length}</span></div><div class="quality-linked-list">${projectRunSummary}</div></section>
      <section class="detail-card project-quality-records" id="project-quality-records"><div class="detail-card-head"><div><h3>${t('detail.task.projectRecords')}</h3><p class="field-note">${localizedText('未归属到单个质量任务的项目记录集中显示在这里。', 'Project records that are not assigned to a quality task are shown here.')}</p></div><button class="btn sm" id="reg-add" type="button">＋ ${localizedText('新建回归集', 'New regression set')}</button><span class="badge">${projectRecords.length}</span></div><div class="list">${projectRecords.length ? projectRecords.join('') : `<div class="list-item">${t('detail.task.projectRecordsEmpty')}</div>`}</div></section>`;
    $$('#quality-task-list [data-quality-task-select]', body).forEach((button) => button.addEventListener('click', () => {
      state.qualitySelectedTaskId = button.dataset.qualityTaskSelect;
      state.qualityTaskSelectionPinned = true;
      renderQualityTasks(body, p);
    }));
    const hostProfileVersion = (profile) => profile.versions?.find((item) => item.version === (profile.currentVersion || profile.version)) || profile;
    const hostStatusLabel = (status) => status ? t(`host.${status}`) : t('host.noExecution');
    const hostEvidenceStatus = (execution) => {
      if (!execution) return null;
      const bundle = evidence.find((item) => item.testRunId === execution.testRunId);
      if (bundle?.state === 'ready' && bundle.integrity === 'verified') return { label: t('host.evidenceVerified'), className: 'verified' };
      if (bundle?.state === 'integrity-failed' || bundle?.integrity === 'failed') return { label: t('host.evidenceRejected'), className: 'danger' };
      if (execution.status === 'passed' || bundle) return { label: t('host.evidencePending'), className: 'warn' };
      return null;
    };
    const hostProfiles = (p.executionProfiles || []).filter((profile) => profile.kind === 'host');
    const hostExecutionTaskId = (execution) => execution?.qualityTaskId || execution?.request?.qualityTaskId || execution?.provenance?.qualityTaskId;
    const latestHostExecution = (profile, qualityTaskId) => [...(p.hostExecutions || [])]
      .filter((execution) => execution.profileId === profile.id && hostExecutionTaskId(execution) === qualityTaskId && !execution.supersededBy)
      .sort((left, right) => String(left.updatedAt || '').localeCompare(String(right.updatedAt || '')) || Number(left.revision || 0) - Number(right.revision || 0))
      .at(-1);
    const hostCards = tasks.length ? hostProfiles.flatMap((profile) => tasks.map((task) => {
      const version = hostProfileVersion(profile);
      const execution = latestHostExecution(profile, task.id);
      const targetValue = version.provider === 'mcp' ? '{"serverId":"server_1","toolName":"inspect"}' : (version.targetPolicy?.origins?.[0] || 'https://example.test/');
      const capability = version.capabilities?.[0] || '';
      const running = ['queued', 'running'].includes(execution?.status);
      const terminal = execution && !running;
      const evidenceState = hostEvidenceStatus(execution);
      return `<article class="list-item host-profile-card" data-host-profile-id="${esc(profile.id)}" data-quality-task-id="${esc(task.id)}"><div class="li-title">${esc(version.name || profile.name)} · ${localizedText('质量任务', 'Quality task')}：${esc(task.title || task.id)} · v${esc(version.version || profile.currentVersion || 1)} <span class="badge">${esc(version.provider)}</span></div><div class="li-meta"><span>${localizedText('能力', 'Capability')}：${esc(capability)}</span><span>${localizedText('超时', 'Timeout')}：${Number(version.timeoutMs || 0)}ms</span><span>${localizedText('证据', 'Evidence')}：${Object.entries(version.artifactPolicy || {}).filter(([, enabled]) => enabled).map(([key]) => key).join(', ') || localizedText('无', 'none')}</span></div><div class="host-run-controls"><div class="field"><label>${localizedText('目标', 'Target')}</label><input data-host-target aria-label="${localizedText('目标', 'Target')}" type="text" value="${esc(targetValue)}" placeholder="${esc(version.provider === 'mcp' ? t('host.mcpTargetPlaceholder') : t('host.targetPlaceholder'))}" /></div><select data-host-capability aria-label="${esc(localizedText('宿主能力', 'Host capability'))}">${(version.capabilities || []).map((item) => `<option value="${esc(item)}">${esc(item)}</option>`).join('')}</select><button class="btn primary sm" data-host-preview type="button">${localizedText('预览并执行', 'Preview and run')}</button></div><div class="host-run-status" data-host-status><span class="badge ${running ? 'warn' : terminal && execution.status !== 'passed' ? 'danger' : ''}">${localizedText('状态', 'Status')}：${esc(hostStatusLabel(execution?.status))}</span>${evidenceState ? `<span class="badge ${evidenceState.className}">${esc(evidenceState.label)}</span>` : ''}${execution?.updatedAt ? `<span class="li-meta-inline">${esc(fmtTime(execution.updatedAt))}</span>` : ''}${execution?.errorSummary ? `<span class="li-meta-inline">${esc(execution.errorSummary)}</span>` : ''}${running ? `<button class="btn sm danger" data-host-cancel type="button">${localizedText('取消执行', 'Cancel execution')}</button>` : ''}${terminal ? `<button class="btn sm" data-host-retry type="button">${localizedText('重试', 'Retry')}</button>` : ''}</div></article>`;
    })).join('') : hostProfiles.map((profile) => {
      const version = hostProfileVersion(profile);
      return `<article class="list-item host-profile-card" data-host-profile-id="${esc(profile.id)}"><div class="li-title">${esc(version.name || profile.name)} · v${esc(version.version || profile.currentVersion || 1)} <span class="badge">${esc(version.provider)}</span></div><p class="field-note">${localizedText('请先创建质量任务，再开始 Host 执行。', 'Create a quality task before starting a Host execution.')}</p></article>`;
    }).join('');
    const hostSection = `<section class="detail-card execution-card host-execution-card" id="host-execution-card"><div class="detail-card-head"><div><h3>${localizedText('Host 执行配置', 'Host execution profiles')}</h3><p class="field-note">${localizedText('由宿主能力执行受控目标；结果和证据由服务端确认。', 'Run controlled targets through host capabilities; the server confirms results and evidence.')}</p></div><button class="btn primary sm" id="host-ep-add" type="button">＋ ${localizedText('新建 Host 配置', 'New Host profile')}</button></div><div class="list">${hostCards || emptyHtml(localizedText('暂无 Host 执行配置', 'No Host execution profiles yet'))}</div><p class="field-note host-evidence-note">${localizedText('首页不把 Host 返回当作最终交付结论；证据包必须经过服务端校验。', 'The dashboard does not treat a Host response as a final delivery verdict; evidence must pass server-side verification.')}</p></section>`;
    const selectedTaskCard = $('.quality-task-card[data-quality-task-id]', body);
    const selectedTaskHeading = selectedTaskCard && $('.quality-task-title', selectedTaskCard);
    if (selectedTaskHeading) {
      const inspectTask = document.createElement('button');
      inspectTask.className = 'text-link inspector-row-open';
      inspectTask.type = 'button';
      inspectTask.dataset.inspectorOpen = 'task';
      inspectTask.setAttribute('aria-label', localizedText(`查看质量任务详情：${selectedTask.title}`, `View quality task details: ${selectedTask.title}`));
      inspectTask.textContent = localizedText('查看详情', 'View details');
      selectedTaskHeading.append(inspectTask);
    }
    $('#quality-task-detail', body)?.insertAdjacentHTML('beforeend', hostSection);
    $('.execution-card:not(.host-execution-card) .list', body).innerHTML = (p.executionProfiles || []).filter((profile) => profile.kind !== 'host').map((profile) => `<div class="list-item"><div class="li-title">${esc(profile.name)} · v${profile.currentVersion || profile.version || 1}</div></div>`).join('') || emptyHtml(localizedText('暂无执行配置', 'No execution profiles'));
    if (selectedTask) {
      const planMarkup = planWorkbenchMarkup(p, selectedTask, taskPlans);
      $('.quality-regression-tools', body)?.insertAdjacentHTML('beforebegin', planMarkup);
      bindPlanWorkbench(body, p, selectedTask, taskPlans);
    }
    const runHostExecution = async (profile, qualityTaskId, targetValue, capability, action = 'start', card) => {
      const task = tasks.find((item) => item.id === qualityTaskId);
      if (!task) return toast(localizedText('请先创建质量任务。', 'Create a quality task first.'), 'err');
      const version = hostProfileVersion(profile);
      const execution = action === 'start' ? null : latestHostExecution(profile, qualityTaskId);
      if (action !== 'start' && !execution) return toast(localizedText('当前质量任务没有可用的 Host 执行。', 'No Host execution is available for this quality task.'), 'err');
      const busyKey = `host-${action}:${profile.id}:${qualityTaskId}`;
      if (state.busy.has(busyKey)) return;
      let request;
      if (action === 'start') {
        let target = targetValue.trim();
        if (version.provider === 'mcp') {
          try { target = JSON.parse(target); } catch { return toast(localizedText('MCP target 必须是合法 JSON。', 'MCP target must be valid JSON.'), 'err'); }
        }
        if (!target || (typeof target === 'string' && !target.trim())) return toast(localizedText('请填写执行目标。', 'Enter an execution target.'), 'err');
        request = { profileId: profile.id, provider: version.provider, capability, target, timeoutMs: version.timeoutMs, expectedRevision: task.version };
      }
      state.busy.add(busyKey);
      $$('[data-host-preview], [data-host-retry], [data-host-cancel]', card).forEach((button) => { button.disabled = true; });
      try {
        if (action === 'start') {
          const preview = await api(`api/projects/${p.id}/quality-tasks/${task.id}/host-executions/preview`, { method: 'POST', body: request });
          const availability = preview.preview.adapterAvailable ? localizedText('适配器可用', 'Adapter available') : localizedText('适配器不可用，将记录为未执行', 'Adapter unavailable; it will be recorded as not run');
          if (!await confirmAction(`${localizedText('执行预览结果：', 'Execution preview: ')}${availability}\n${localizedText('即将按当前配置启动 Host 执行，并记录执行结果。要继续吗？', 'The Host execution will start with the current configuration and record its result. Continue?')}`, { title: localizedText('确认开始执行', 'Confirm execution'), confirmLabel: localizedText('开始执行', 'Start execution') })) return;
          await api(`api/projects/${p.id}/quality-tasks/${task.id}/host-executions`, { method: 'POST', body: request });
        } else if (action === 'retry') {
          await api(`api/projects/${p.id}/host-executions/${execution.id}/retry`, { method: 'POST', body: { expectedRevision: execution.revision, qualityTaskRevision: task.version } });
        } else {
          await api(`api/projects/${p.id}/host-executions/${execution.id}/cancel`, { method: 'POST', body: { expectedRevision: execution.revision } });
        }
        await refreshAfterMutation(p.id);
      } catch (error) { toast(error.message, 'err'); }
      finally {
        state.busy.delete(busyKey);
        $$('[data-host-preview], [data-host-retry], [data-host-cancel]', card).forEach((button) => { button.disabled = false; });
      }
    };
    $('#host-ep-add', body)?.addEventListener('click', () => openHostExecutionProfileModal(p));
    $$('.host-profile-card', body).forEach((card) => {
      const profile = hostProfiles.find((item) => item.id === card.dataset.hostProfileId);
      const qualityTaskId = card.dataset.qualityTaskId;
      const targetInput = $('[data-host-target]', card);
      const capabilitySelect = $('[data-host-capability]', card);
      $('[data-host-preview]', card)?.addEventListener('click', () => runHostExecution(profile, qualityTaskId, targetInput.value, capabilitySelect.value, 'start', card));
      $('[data-host-retry]', card)?.addEventListener('click', () => runHostExecution(profile, qualityTaskId, targetInput.value, capabilitySelect.value, 'retry', card));
      $('[data-host-cancel]', card)?.addEventListener('click', () => runHostExecution(profile, qualityTaskId, targetInput.value, capabilitySelect.value, 'cancel', card));
    });
    const assetHead = $('.quality-regression-tools .detail-card-head', body);
    if (assetHead) {
      const actions = document.createElement('div');
      actions.innerHTML = `<button class="btn sm" id="reg-calc" type="button" ${tasks.length ? '' : 'disabled'}>${localizedText('计算回归集', 'Calculate regression set')}</button><button class="btn sm" id="analysis-add" type="button" ${taskRuns.some((run) => run.status === 'failed' && run.resultTrust === 'controlled-local') ? '' : 'disabled'}>＋ ${localizedText('新建故障分析', 'New failure analysis')}</button>`;
      assetHead.append(actions);
      $('#reg-calc', actions).addEventListener('click', async () => {
        const task = tasks[0];
        if (!task) return toast(localizedText('请先创建质量任务', 'Create a quality task first'), 'err');
        const inputDigest = await inputAction(localizedText('可选：填写本次变更摘要，帮助后续识别回归范围。', 'Optional: describe the change to help identify the regression scope.'), { title: localizedText('计算回归集', 'Calculate regression set'), label: localizedText('变更摘要（可选）', 'Change digest (optional)') }) || '';
        const name = await inputAction(localizedText('可选：为计算出的回归集命名。', 'Optional: name the calculated regression set.'), { title: localizedText('命名回归集', 'Name regression set'), label: localizedText('回归集名称（可选）', 'Regression set name (optional)') }) || '';
        try { await api(`api/projects/${p.id}/quality-tasks/${task.id}/regression-sets`, { method: 'POST', body: { name: name.trim(), inputDigest: inputDigest.trim() } }); toast(localizedText('计算回归集已保存', 'Calculated regression set saved'), 'ok'); await refreshAfterMutation(p.id); } catch (error) { toast(error.message, 'err'); }
      });
      $('#analysis-add', actions).addEventListener('click', async () => {
        const failedRun = [...taskRuns].reverse().find((run) => run.status === 'failed' && run.resultTrust === 'controlled-local');
        if (!failedRun) { toast(localizedText('暂无可分析的受控失败运行', 'No controlled failed run is available to analyze'), 'err'); return; }
        const summary = await inputAction(localizedText('请概括这次失败运行中观察到的故障现象。', 'Summarize the failure observed in this run.'), { title: localizedText('新建故障分析', 'New failure analysis'), label: localizedText('故障摘要', 'Failure summary'), placeholder: localizedText('如：登录提交后页面一直停留在加载状态', 'For example: the page remains in a loading state after sign-in') });
        if (!summary?.trim()) return;
        const rootCause = await inputAction(localizedText('如果已有初步判断，可以补充根因；不确定时留空即可。', 'Add a suspected root cause if you have one; otherwise leave it blank.'), { title: localizedText('补充故障分析', 'Add failure analysis'), label: localizedText('根因（可选）', 'Root cause (optional)') }) || '';
        try { await api(`api/projects/${p.id}/test-runs/${failedRun.id}/failure-analysis`, { method: 'POST', body: { category: 'product', summary: summary.trim(), rootCause } }); toast(localizedText('故障分析已创建', 'Failure analysis created'), 'ok'); await refreshAfterMutation(p.id); } catch (error) { toast(error.message, 'err'); }
      });
    }
    const addPromotionAction = (container, analysis) => {
      const button = document.createElement('button');
      button.className = 'btn sm'; button.type = 'button'; button.textContent = localizedText('确认并创建缺陷', 'Confirm and create defect');
      button.addEventListener('click', async () => {
        const actor = await inputAction(localizedText('请填写负责确认这条故障分析的人员。', 'Who is confirming this failure analysis?'), { title: localizedText('登记缺陷', 'Create defect'), label: localizedText('确认人', 'Confirmed by') });
        if (!actor?.trim() || !await confirmAction(localizedText('系统会根据这条故障分析登记一条待处理缺陷，后续仍需人工跟进。要继续吗？', 'This will create an open defect from the analysis for a person to follow up. Continue?'), { title: localizedText('确认登记缺陷', 'Confirm defect creation'), confirmLabel: localizedText('登记缺陷', 'Create defect') })) return;
        try { await api(`api/projects/${p.id}/failure-analyses/${analysis.id}/promote-defect`, { method: 'POST', body: { expectedRevision: analysis.version, actorLabel: actor.trim(), confirmed: true } }); toast(localizedText('已登记为待处理缺陷', 'Created as an open defect'), 'ok'); await refreshAfterMutation(p.id); } catch (error) { toast(error.message, 'err'); }
      });
      container?.append(button);
    };
    taskAnalyses.filter((item) => item.status === 'proposed').forEach((analysis) => addPromotionAction($('.quality-asset-list [data-asset-kind="analyses"]', body), analysis));
    projectAnalyses.filter((item) => item.status === 'proposed').forEach((analysis) => {
      addPromotionAction($$('.project-quality-records [data-project-analysis-id]', body).find((record) => record.dataset.projectAnalysisId === analysis.id), analysis);
    });
    const addRegressionActions = (container, sets) => sets.forEach((set) => {
      const available = (set.cases || set.testCaseIds?.map((testCaseId) => ({ testCaseId, included: true })) || []).find((item) => item.included !== false)?.testCaseId;
      if (!available) return;
      const button = document.createElement('button');
      button.className = 'btn sm'; button.type = 'button'; button.textContent = localizedText('排除回归项', 'Exclude regression case');
      button.addEventListener('click', async () => {
        const reason = await inputAction(localizedText('请说明为什么暂时排除此回归项。', 'Explain why this regression case is being excluded.'), { title: localizedText('排除回归项', 'Exclude regression case'), label: localizedText('排除理由', 'Reason') });
        if (!reason?.trim()) { toast(localizedText('请填写排除理由', 'Enter an exclusion reason'), 'err'); return; }
        const actor = await inputAction(localizedText('请填写执行这次排除操作的人员。', 'Who is performing this exclusion?'), { title: localizedText('记录操作者', 'Record operator'), label: localizedText('操作者', 'Operator') });
        if (!actor?.trim()) return;
        try { await api(`api/projects/${p.id}/regression-sets/${set.id}/exclude`, { method: 'POST', body: { expectedRevision: set.version, testCaseId: available, actor: actor.trim(), reason: reason.trim() } }); toast(localizedText('回归项已排除', 'Regression case excluded'), 'ok'); await refreshAfterMutation(p.id); } catch (error) { toast(error.message, 'err'); }
      });
      container?.append(button);
      if (set.status === 'calculated') {
        const recalculate = document.createElement('button');
        recalculate.className = 'btn sm'; recalculate.type = 'button'; recalculate.textContent = localizedText('重新计算', 'Recalculate');
        recalculate.addEventListener('click', async () => {
          const inputDigest = await inputAction(localizedText('可选：更新本次回归计算使用的变更摘要。', 'Optional: update the change summary used for this regression calculation.'), { title: localizedText('重新计算回归集', 'Recalculate regression set'), label: localizedText('新的变更摘要（可选）', 'New change digest (optional)'), value: set.inputDigest || '' }) || '';
          try { await api(`api/projects/${p.id}/regression-sets/${set.id}/recalculate`, { method: 'POST', body: { expectedRevision: set.version, inputDigest: inputDigest.trim() } }); toast(localizedText('回归集已重新计算', 'Regression set recalculated'), 'ok'); await refreshAfterMutation(p.id); } catch (error) { toast(error.message, 'err'); }
        });
        container?.append(recalculate);
      }
    });
    addRegressionActions($('.quality-asset-list [data-asset-kind="regressions"]', body), taskRegressions);
    projectRegressions.forEach((set) => {
      const record = $$('.project-quality-records [data-project-regression-id]', body).find((item) => item.dataset.projectRegressionId === set.id);
      addRegressionActions(record, [set]);
    });
    $('#reg-add', body)?.addEventListener('click', async () => {
      const name = await inputAction(localizedText('给这组回归用例起一个容易识别的名称。', 'Give this regression set a recognizable name.'), { title: localizedText('新建回归集', 'New regression set'), label: localizedText('回归集名称', 'Regression set name'), placeholder: localizedText('如：登录核心流程回归', 'For example: sign-in core flow') });
      if (!name?.trim()) return;
      try { await api(`api/projects/${p.id}/regression-sets`, { method: 'POST', body: { name: name.trim(), testCaseIds: p.testcases.map((item) => item.id) } }); toast(localizedText('回归集已创建', 'Regression set created'), 'ok'); await refreshAfterMutation(p.id); } catch (error) { toast(error.message, 'err'); }
    });
    const runList = $('.quality-asset-list [data-asset-kind="runs"]', body);
    const runs = taskRuns;
    if (runs.length >= 2 && runList) {
      const compare = document.createElement('button');
      compare.className = 'btn sm'; compare.type = 'button'; compare.textContent = localizedText('对比测试运行', 'Compare test runs');
      compare.addEventListener('click', async () => {
        const before = await inputAction(localizedText('选择用于对照的较早一次测试运行。', 'Choose the earlier test run to use as the baseline.'), { title: localizedText('对比测试运行', 'Compare test runs'), label: localizedText('基线运行 ID', 'Baseline run ID'), value: runs.at(-2).id });
        const after = await inputAction(localizedText('选择要比较的较新一次测试运行。', 'Choose the newer test run to compare.'), { title: localizedText('对比测试运行', 'Compare test runs'), label: localizedText('当前运行 ID', 'Current run ID'), value: runs.at(-1).id });
        if (!before || !after) return;
        try { const result = await api(`api/projects/${p.id}/test-runs/${encodeURIComponent(after)}/compare`, { method: 'POST', body: { otherRunId: before } }); toast(localizedText(`对比完成：${result.comparison.changedCases.length} 个用例发生变化`, `Comparison complete: ${result.comparison.changedCases.length} cases changed`), 'ok'); } catch (error) { toast(error.message, 'err'); }
      });
      runList.append(compare);
    }
    $('#qt-add', body).addEventListener('click', () => openQualityTaskModal(p));
    $('#ep-add', body).addEventListener('click', () => openExecutionProfileModal(p));
  }
  function projectQualitySignal(project, projectGate = null) {
    const storedSignals = [
      ...(project.gates || []).filter((gate) => gate.kind === 'computed' && gate.verdict).map((gate) => ({ kind: 'gate', value: gate.verdict, at: gate.updatedAt || gate.createdAt || gate.calculatedAt || '', source: gate })),
      ...(project.testruns || []).map((run) => ({ kind: 'run', value: run.status || run.summary || t('detail.valueUnknown'), at: run.updatedAt || run.createdAt || '', source: run })),
    ];
    const latestStored = storedSignals.map((signal, index) => ({ ...signal, index })).sort((left, right) => String(left.at).localeCompare(String(right.at)) || left.index - right.index).at(-1) || null;
    if (projectGate?.status === 'blocked') {
      return { kind: 'project-gate', value: 'BLOCK', at: projectGate.evaluatedAt || new Date().toISOString() };
    }
    if (projectGate?.status === 'passed' && !latestStored) {
      return { kind: 'project-gate', value: 'PASS', at: projectGate.evaluatedAt || new Date().toISOString() };
    }
    return latestStored;
  }
  function navigateProjectDetail(tab, { defectFilter = 'all', deliveryFocus = 'all', traceabilityFilter = 'all', scrollTarget = '' } = {}) {
    const detailView = $('#view-project-detail');
    if (detailView) detailView.scrollTop = 0;
    state.detailTab = tab;
    state.detailDefectStatusFilter = defectFilter;
    state.detailDeliveryFocus = deliveryFocus;
    if (tab === 'traceability') {
      state.traceabilitySearch = '';
      state.traceabilityFilter = traceabilityFilter;
    }
    renderProjectDetailTabs();
    renderProjectDetailTab(tab);
    renderProjectInspector(state.detailProject);
    if (scrollTarget) requestAnimationFrame(() => $(scrollTarget, $('#project-detail-body'))?.scrollIntoView({ block: 'start' }));
  }
  function renderOverview(body, p) {
    const options = state.columns.map((column) => `<option data-user-content value="${column.id}" ${p.status === column.id ? 'selected' : ''}>${esc(currentLang() === 'en' ? column.titleEn || column.title : column.title)}</option>`).join('');
    const aiTitle = p.assistant?.enabled === false ? localizedText('自动辅助已关闭', 'Auto assistance off') : langModeCN(p.assistant?.mode || 'full');
    const requirements = p.requirements || [];
    const testcases = p.testcases || [];
    const testRuns = p.testruns || [];
    const coverageRows = requirements.map((requirement) => ({ requirement, summary: summarizeRequirementCoverage(requirement, testcases) }));
    const coveredRequirements = coverageRows.filter(({ summary }) => summary.cases.length > 0).length;
    const linkedTestcaseIds = new Set(coverageRows.flatMap(({ summary }) => summary.cases.map(({ testcase }) => testcase.id)));
    const unlinkedTestcaseCount = testcases.filter((testcase) => !linkedTestcaseIds.has(testcase.id)).length;
    const openDefectCount = (p.defects || []).filter(isActiveProjectDefect).length;
    const verifiedEvidenceCount = (p.evidenceBundles || []).filter((item) => item.state === 'ready' && item.integrity === 'verified').length;
    const gateMetric = projectGateMetric(p);
    const requirementGap = requirements.length - coveredRequirements;
    const requirementGapNote = currentLang() === 'en'
      ? `${requirementGap} ${requirementGap === 1 ? 'requirement' : 'requirements'} without linked cases`
      : `${requirementGap} 项需求未关联用例`;
    const testcaseGapNote = currentLang() === 'en'
      ? `${unlinkedTestcaseCount} ${unlinkedTestcaseCount === 1 ? 'case' : 'cases'} without linked requirements`
      : `${unlinkedTestcaseCount} 个用例未关联需求`;
    const profileWasOpen = $('#project-overview-extra', body)?.open || false;
    const activityItems = [
      ...testRuns.map((run) => ({ at: run.updatedAt || run.createdAt, title: `${localizedText('测试运行', 'Test run')} · ${run.status || localizedText('状态未知', 'Unknown status')}`, detail: run.summary || run.executor || run.id })),
      ...(p.materials || []).map((item) => ({ at: item.ts || item.updatedAt || item.createdAt, title: item.label || localizedText('项目资料已更新', 'Project material updated'), detail: projectMaterialTypeLabel(item.type) })),
      ...(p.history || []).map((item) => ({ at: item.at, title: `${item.from ? projectStageLabel(item.from) : localizedText('创建项目', 'Project created')} → ${projectStageLabel(item.to)}`, detail: item.by === 'ai' ? localizedText('DSH 推进', 'Advanced by DSH') : item.by === 'seed' ? localizedText('系统示例', 'System example') : localizedText('负责人操作', 'Owner action') })),
    ].filter((item) => item.at).sort((left, right) => String(right.at).localeCompare(String(left.at))).slice(0, 5);
    const requirementRows = coverageRows.slice(0, 4).map(({ requirement, summary }, requirementIndex) => {
      const kind = summary.state === 'reviewed' ? 'verified' : summary.state === 'uncovered' ? 'danger' : summary.state === 'needs-check' ? 'warn' : 'doc';
      const requirementTitle = requirement.title || localizedText('未命名需求', 'Untitled requirement');
      const requirementKey = requirement.id || '';
      const linkedCasesText = currentLang() === 'en'
        ? englishCount(summary.cases.length, 'linked case')
        : `${summary.cases.length} 个关联用例`;
      return `<button class="coverage-mini" type="button" data-coverage-requirement-id="${esc(requirementKey)}" aria-label="${esc(`${localizedText('查看需求', 'View requirement')}：${requirementTitle}`)}"><strong data-user-content><span class="coverage-mini-title">${esc(requirementTitle)}</span><small class="coverage-mini-id" title="${esc(requirementKey)}">${esc(`R-${String(requirementIndex + 1).padStart(2, '0')}`)}</small></strong><span class="muted">${linkedCasesText}${summary.counts.draft ? ` · ${summary.counts.draft} ${localizedText('待评审', 'draft')}` : ''}</span><span class="badge ${kind}">${esc(coverageStateLabel(summary.state))}</span></button>`;
    }).join('');
    const qualityTasks = [...(p.qualityTasks || [])].sort((left, right) => String(right.updatedAt || right.createdAt || '').localeCompare(String(left.updatedAt || left.createdAt || ''))).slice(0, 3);
    const qualityTaskRows = qualityTasks.map((task, index) => {
      const openRisks = (task.risks || []).filter(isActiveQualityRisk).length;
      const run = testRuns.filter((item) => item.qualityTaskId === task.id || item.provenance?.qualityTaskId === task.id).sort((left, right) => String(right.updatedAt || right.createdAt || '').localeCompare(String(left.updatedAt || left.createdAt || '')))[0];
      const openRiskText = openRisks
        ? (currentLang() === 'en' ? `${englishCount(openRisks, 'risk')} to review` : `${openRisks} 项风险待确认`)
        : '';
      const detail = [openRiskText, run ? `${localizedText('最近运行', 'Latest run')}: ${run.status || localizedText('状态未知', 'Unknown status')}` : ''].filter(Boolean).join(' · ') || localizedText('暂无风险与运行记录', 'No risks or runs yet');
      return `<button class="list-row overview-quality-task" type="button" data-overview-task="${esc(task.id)}"><span class="list-icon">${String(index + 1).padStart(2, '0')}</span><span class="list-copy"><b data-user-content>${esc(task.title || localizedText('未命名质量任务', 'Untitled quality task'))}</b><span data-user-content>${esc(detail)}</span></span><span class="badge ${openRisks ? 'warn' : ''}" data-user-content>${esc(task.stage ? qualityTaskStageLabel(task.stage) : localizedText('未设置阶段', 'No stage'))}</span></button>`;
    }).join('');
    const roleLabel = (member) => currentLang() === 'en' ? ROLE_EN_LABEL[member.role] || member.role : ROLE_CN[member.role] || member.role;
    const memberRows = p.members.map((member) => `<div class="party-row"><span class="party-avatar" data-user-content>${esc((member.name || '?').slice(0, 1))}</span><div><b data-user-content>${esc(member.name)}</b><span><span data-user-content>${esc(roleLabel(member))}</span>${member.contact ? ` · <span data-user-content>${esc(member.contact)}</span>` : ''}</span></div></div>`).join('') || emptyHtml(localizedText('暂无成员信息', 'No members'));
    const historyRows = (p.history || []).slice(-8).reverse().map((item) => {
      const from = item.from ? projectStageLabel(item.from) : localizedText('创建项目', 'Project created');
      const to = projectStageLabel(item.to);
      const actor = item.by === 'ai' ? localizedText('AI 自动推进', 'Advanced by DSH') : item.by === 'seed' ? localizedText('系统示例', 'System example') : localizedText('负责人操作', 'Owner action');
      return `<div class="timeline-row"><i></i><div><b><span data-user-content>${esc(from)}</span> → <span data-user-content>${esc(to)}</span></b><span>${actor} · ${fmtDateFull(item.at)}</span></div></div>`;
    }).join('') || emptyHtml(localizedText('暂无阶段记录', 'No stage history'));
    const reminderLabel = p.assistant?.reminders === 'off' ? localizedText('关闭', 'Off') : p.assistant?.reminders === 'milestones' ? localizedText('仅里程碑', 'Milestones only') : localizedText('全部', 'All');
    const projectDetailsMarkup = `<div class="project-overview-extra-grid">
        <section class="detail-card case-info-card"><div class="detail-card-head"><div><h3>${localizedText('项目基本信息', 'Project information')}</h3></div><button class="btn sm" id="ov-add-schedule" type="button">＋ ${localizedText('新增日程', 'Add schedule')}</button></div>
          <div class="detail-form-grid"><div class="field span-2"><label for="ov-title">${localizedText('项目名称', 'Project name')}</label><input id="ov-title" value="${esc(p.title)}"/></div><div class="field"><label for="ov-number">${localizedText('项目编号', 'Project key')}</label><input id="ov-number" value="${esc(p.projectKey)}" placeholder="${localizedText('如 PRJ-2026-001', 'e.g. PRJ-2026-001')}"/></div><div class="field"><label for="ov-status">${localizedText('测试阶段', 'Test stage')}</label><select id="ov-status">${options}</select></div><div class="field"><label for="ov-product">${localizedText('被测产品', 'Product under test')}</label><input id="ov-product" value="${esc(p.product)}" placeholder="${localizedText('尚未填写', 'Not set')}"/></div><div class="field"><label for="ov-owner">${localizedText('测试负责人', 'Test owner')}</label><input id="ov-owner" value="${esc(p.owner)}" placeholder="${localizedText('尚未填写', 'Not set')}"/></div><div class="field span-2"><label for="ov-summary">${localizedText('项目摘要 / 测试范围', 'Project summary / test scope')}</label><textarea id="ov-summary" data-user-content rows="4" placeholder="${localizedText('记录测试范围、重点链路和当前进展', 'Describe scope, critical flows, and current progress')}">${esc(p.summary)}</textarea></div></div>
        </section>
        <section class="detail-card ai-detail-card"><div class="detail-card-head"><div><h3>${localizedText('DSH 协作策略', 'DSH assistance policy')}</h3></div><i class="ai-state-dot ${p.assistant?.enabled === false ? 'off' : ''}"></i></div><strong>${aiTitle}</strong><p>${p.assistant?.enabled === false ? localizedText('DSH 只回答问题，不主动登记或推进项目。', 'DSH answers questions only and does not add records or advance the project.') : langModeDesc(p.assistant?.mode || 'full')}</p><div class="policy-facts"><span>${localizedText('自动提取', 'Auto-extract')} <b>${p.assistant?.autoExtract === false ? localizedText('关闭', 'Off') : localizedText('开启', 'On')}</b></span><span>${localizedText('流程提醒', 'Flow reminders')} <b>${reminderLabel}</b></span><span>${localizedText('对话模式', 'Chat mode')} <b>${localizedText('DSH 测试模式', 'DSH test mode')}</b></span></div><button class="btn sm wide" id="ov-policy" type="button">${localizedText('调整协作策略', 'Adjust assistance policy')} <span>→</span></button></section>
        <section class="detail-card"><div class="detail-card-head"><div><h3>${localizedText('项目成员', 'Team members')}</h3></div><span class="card-counter">${p.members.length} ${localizedText('人', 'members')}</span></div><div class="party-list">${memberRows}</div></section>
        <section class="detail-card workspace-card"><div class="detail-card-head"><div><h3>${localizedText('本地项目文件', 'Project workspace')}</h3></div></div><div class="folder-visual"><span aria-hidden="true">▰</span><div><b data-user-content>${p.workspacePath ? esc(p.workspacePath.split('/').pop()) : localizedText('尚未创建项目目录', 'No workspace created')}</b><p data-user-content>${p.workspacePath ? esc(p.workspacePath) : localizedText('自动生成需求、计划、用例、数据、执行、缺陷、报告和归档目录。', 'Creates folders for requirements, plans, cases, data, execution, defects, reports, and archives.')}</p></div></div><button class="btn sm wide" id="ov-workspace" type="button">${p.workspacePath ? localizedText('在 Finder 中打开', 'Open in Finder') : localizedText('创建标准项目目录', 'Create standard workspace')} <span>→</span></button></section>
        <section class="detail-card timeline-card span-2"><div class="detail-card-head"><div><h3>${localizedText('阶段时间线', 'Stage history')}</h3></div></div><div class="case-timeline">${historyRows}</div></section>
      </div><div class="detail-action-bar"><button class="btn sm" id="ov-new-chat" type="button">${localizedText('新建 DSH 对话', 'New DSH chat')}</button>${p.status !== 'closed' ? `<button class="btn sm" id="ov-archive" type="button">${localizedText('归档项目', 'Archive project')}</button>` : ''}<button class="btn sm danger" id="ov-delete" type="button">${localizedText('删除项目记录', 'Delete project record')}</button><span></span><button class="btn primary" id="ov-save" type="button">${localizedText('保存项目信息', 'Save project info')}</button></div>`;
    body.innerHTML = `<div class="overview-metrics">
        <button type="button" class="overview-metric" data-overview-metric="requirements" data-overview-target="traceability" data-overview-traceability-filter="no-linked-cases"><span>${localizedText('需求覆盖', 'Requirement coverage')}</span><b>${coveredRequirements}<small> / ${requirements.length}</small></b><em>${requirementGapNote}</em></button>
        <button type="button" class="overview-metric" data-overview-metric="testcases" data-overview-target="traceability" data-overview-scroll-target="#requirement-matrix"><span>${localizedText('测试用例', 'Test cases')}</span><b>${testcases.length}</b><em>${esc(testcases.length === 0 ? localizedText('尚未登记测试用例', 'No test cases yet') : unlinkedTestcaseCount ? testcaseGapNote : localizedText('全部用例均已关联需求', 'All cases linked to requirements'))}</em></button>
        <button type="button" class="overview-metric" data-overview-metric="open-defects" data-overview-target="defectsRisks" data-overview-filter="open"><span>${localizedText('未关闭缺陷', 'Open defects')}</span><b>${openDefectCount}</b><em>${(p.defects || []).filter((item) => isActiveProjectDefect(item) && ['critical', 'major'].includes(item.severity)).length} ${localizedText('项高优先级待处理', 'high priority to review')}</em></button>
        <div class="overview-metric delivery-overview-metric"><button type="button" class="delivery-overview-main" data-overview-metric="pending-gates" data-overview-target="delivery" data-overview-focus="pendingGates" data-overview-scroll-target="#detail-delivery-gates"><span>${localizedText('交付门禁', 'Delivery gate')}</span><b>${esc(gateMetric.value)}</b><em>${esc(gateMetric.note)}</em></button><button type="button" class="verified-evidence-link" aria-label="${esc(localizedText('已验证证据', 'Verified evidence'))} ${verifiedEvidenceCount}" data-overview-metric="verified-evidence" data-overview-target="delivery" data-overview-focus="verifiedEvidence" data-overview-scroll-target="#detail-delivery-evidence">${localizedText('证据', 'Evidence')} <b>${verifiedEvidenceCount}</b></button></div>
      </div>
      <section id="project-action-queue" class="detail-card project-action-queue" aria-labelledby="project-action-queue-title"></section>
      <div class="overview-main-grid">
        <section class="overview-primary-column">
          <section class="detail-card overview-coverage-panel"><div class="detail-card-head"><div><h3>${localizedText('需求覆盖概览', 'Requirement coverage')}</h3><p>${localizedText('从需求直接看到关联用例、评审状态和缺口。', 'Review linked cases and coverage gaps from each requirement.')}</p></div><button class="btn sm" type="button" data-overview-target="traceability">${localizedText('打开追溯表', 'Open matrix')}　›</button></div><div class="coverage-list">${requirementRows || emptyHtml(localizedText('暂无需求范围。', 'No requirements yet.'))}</div></section>
        </section>
        <aside class="overview-secondary-column"><section class="detail-card overview-quality-panel"><div class="detail-card-head"><div><h3>${localizedText('质量任务', 'Quality tasks')}</h3><p>${localizedText('按本轮变更跟踪风险、范围、运行与证据。', 'Track scope, risks, runs, and evidence for this change.')}</p></div><button class="btn sm" type="button" data-overview-target="qualityTasks">${localizedText('全部', 'All')}　›</button></div><div class="overview-list">${qualityTaskRows || emptyHtml(localizedText('暂无质量任务。', 'No quality tasks yet.'))}</div></section>
          <section class="detail-card overview-activity-panel"><div class="detail-card-head"><div><h3>${localizedText('近期动态', 'Recent activity')}</h3><p>${localizedText('与当前项目有关的变更和决定。', 'Recent project changes and decisions.')}</p></div><button class="btn sm" type="button" data-overview-target="activity">${localizedText('全部', 'All')}　›</button></div><div class="timeline">${activityItems.map((item) => `<div class="timeline-item"><span class="timeline-time">${esc(fmtTime(item.at))}</span><i class="timeline-mark"></i><div class="timeline-copy"><b data-user-content>${esc(item.title)}</b><span data-user-content>${esc(item.detail)}</span></div></div>`).join('') || emptyHtml(localizedText('暂无项目动态。', 'No recent activity yet.'))}</div></section></aside>
      </div>
      <details id="project-overview-extra" class="detail-card project-overview-extra" ${profileWasOpen ? 'open' : ''}><summary><span><b>${localizedText('项目资料与设置', 'Project profile & settings')}</b><small>${localizedText('基本信息、协作策略、成员、项目目录与阶段记录', 'Project information, DSH policy, members, workspace, and stage history')}</small></span><i aria-hidden="true">⌄</i></summary>${projectDetailsMarkup}</details>`;
    renderProjectActionQueue();
    $$('[data-overview-target]', body).forEach((button) => button.addEventListener('click', () => navigateProjectDetail(button.dataset.overviewTarget, {
      defectFilter: button.dataset.overviewFilter || 'all',
      deliveryFocus: button.dataset.overviewFocus || 'all',
      traceabilityFilter: button.dataset.overviewTraceabilityFilter || 'all',
      scrollTarget: button.dataset.overviewScrollTarget || '',
    })));
    $$('.overview-quality-task', body).forEach((button) => button.addEventListener('click', () => {
      state.qualitySelectedTaskId = button.dataset.overviewTask;
      state.qualityTaskSelectionPinned = true;
      navigateProjectDetail('qualityTasks');
    }));
    $$('.coverage-mini[data-coverage-requirement-id]', body).forEach((button) => button.addEventListener('click', () => {
      const requirementId = button.dataset.coverageRequirementId;
      if (!requirementId) return;
      state.traceabilitySearch = '';
      state.traceabilityFilter = 'all';
      state.traceabilityExpandedRequirements.add(requirementId);
      navigateProjectDetail('traceability');
      requestAnimationFrame(() => {
        const row = $$('[data-requirement-id]', $('#project-detail-body')).find((node) => node.dataset.requirementId === requirementId);
        row?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        $('[data-requirement-expand]', row)?.focus({ preventScroll: true });
      });
    }));
    $('#ov-save', body).addEventListener('click', async () => { try {
      await api(`api/projects/${p.id}`, { method: 'PATCH', body: { title: $('#ov-title', body).value.trim(), projectKey: $('#ov-number', body).value.trim(), product: $('#ov-product', body).value.trim(), owner: $('#ov-owner', body).value.trim(), summary: $('#ov-summary', body).value.trim() } });
      if ($('#ov-status', body).value !== p.status) await api(`api/projects/${p.id}/transition`, { method: 'POST', body: { to: $('#ov-status', body).value } });
      toast(localizedText('项目信息已保存', 'Project information saved'), 'ok'); await refreshAfterMutation(p.id);
    } catch (e) { toast(localizedText(`保存项目信息失败：${e.message}`, `Could not save project information: ${e.message}`), 'err'); } });
    $('#ov-add-schedule', body).addEventListener('click', () => openScheduleModal(localDate(new Date()), p.id));
    $('#ov-policy', body).addEventListener('click', () => openAssistantPolicy(p));
    $('#ov-workspace', body).addEventListener('click', () => openWorkspace(p.id));
    $('#ov-new-chat', body).addEventListener('click', async () => { if (!await confirmAction(localizedText('将为当前项目新建一个独立的 DSH 测试模式对话。原对话不会删除，仍可在 DSH 历史中查看。要继续吗？', 'Create a separate DSH test-mode chat for this project? The existing chat will remain available in DSH history.'), { title: localizedText('新建 DSH 对话', 'New DSH chat'), confirmLabel: localizedText('新建对话', 'Create chat') })) return; try { await createFreshDshSession(p); closeDrawer(); await openProject(p.id); toast(localizedText('已新建并绑定 DSH 测试模式对话', 'Created and linked a new DSH test-mode chat'), 'ok'); } catch (error) { toast(error.message, 'err'); } });
    $('#ov-archive', body)?.addEventListener('click', async () => {
      if (!await confirmAction(localizedText('归档只表示项目停止推进，不会标记为质量已验证放行。继续归档这个项目吗？', 'Archiving stops work on the project but does not mark it as quality-verified release. Continue archiving?'), { title: localizedText('归档项目', 'Archive project'), confirmLabel: localizedText('继续归档', 'Continue archiving') })) return;
      const reason = await inputAction(localizedText('请填写归档原因，方便以后回查为什么没有走质量放行。', 'Why is this project being archived instead of quality-released?'), { title: localizedText('归档原因', 'Archive reason'), label: localizedText('归档原因', 'Archive reason'), confirmLabel: localizedText('确认归档', 'Archive') });
      if (reason === null) return;
      if (!reason.trim()) return toast(localizedText('归档必须填写原因。', 'An archive reason is required.'), 'err');
      try {
        await api(`api/projects/${p.id}/transition`, { method: 'POST', body: { to: 'closed', mode: 'archive', reason: reason.trim() } });
        toast(localizedText('项目已归档（未验证）', 'Project archived (unverified)'), 'ok');
        if (state.drawerProject?.id === p.id) await refreshDrawer(p.id);
        if (state.view === 'project-detail' && state.detailProjectId === p.id) await refreshProjectDetail(p.id);
      } catch (error) { toast(error.message, 'err'); }
    });
    $('#ov-delete', body).addEventListener('click', async () => {
      const confirmation = localizedText(`只删除工作台中的项目记录“${p.title}”，本地项目文件夹会保留。删除后项目记录不能直接恢复，确定继续吗？`, `Delete the workbench record for “${p.title}”? Its local project folder will remain, but the record cannot be restored.`);
      if (!await confirmAction(confirmation, { title: localizedText('删除项目记录', 'Delete project record'), confirmLabel: localizedText('删除记录', 'Delete record'), danger: true })) return;
      try {
        await api(`api/projects/${p.id}`, { method: 'DELETE' });
        toast(localizedText('项目记录已删除，文件夹仍保留', 'Project record deleted; the folder is kept'), 'ok');
        if (state.view === 'project-detail') { state.detailProjectId = null; switchView(state.detailReturnView); await refreshBoard(false); } else closeDrawer();
      } catch (error) { toast(localizedText(`删除项目记录失败：${error.message}`, `Could not delete project record: ${error.message}`), 'err'); }
    });
  }
  function renderRequirements(body, p) {
    body.innerHTML = `<div class="list">${p.requirements.map((r) => `<div class="list-item"><div class="li-title">${esc(r.title)} <span class="badge">${REQ_KIND_CN[r.kind] || r.kind}</span></div><div class="li-sub">${esc(r.statement)}</div>${r.acceptance ? `<div class="li-meta">验收：${esc(r.acceptance)}</div>` : ''}${r.links?.map((link) => `<div class="li-sub">覆盖用例：${esc(p.testcases.find((t) => t.id === link.testcaseId)?.title || '未知')} · ${esc(link.purpose)}</div>`).join('') || ''}</div>`).join('') || emptyHtml('暂无需求或测试范围。')}</div>`;
  }
  function coverageStateLabel(state) {
    return t(`traceability.coverage.${state}`);
  }
  function traceabilityFilterLabel(filter) {
    return filter === 'no-linked-cases' ? t('traceability.filter.noLinkedCases') : coverageStateLabel(filter);
  }
  function testcaseStatusLabel(status) {
    return t(`traceability.caseStatus.${status}`) === `traceability.caseStatus.${status}`
      ? t('traceability.caseStatus.unknown')
      : t(`traceability.caseStatus.${status}`);
  }
  const STAGE_SKILL_MATCHERS = {
    // Design-stage matching is a ranking rule over the real catalog, not a fixture list.
    design: [
      [/test.?case|用例/i, 4],
      [/requirement|需求/i, 3],
      [/review|评审/i, 2],
      [/ux|体验|accessibility|无障碍/i, 1],
    ],
  };
  function recommendedStageSkills(status) {
    const catalog = state.skillCatalog?.skills || [];
    if (!catalog.length) return [];
    const matchers = STAGE_SKILL_MATCHERS[status] || [];
    const scored = catalog.map((skill) => {
      const text = `${skill.name} ${skill.title || ''} ${skill.description || ''}`;
      let score = matchers.reduce((sum, [pattern, weight]) => sum + (pattern.test(text) ? weight : 0), 0);
      if (skill.categoryId === 'type') score += 1;
      if (skill.installed) score += 1;
      return { skill, score };
    }).filter((item) => item.score > 0);
    scored.sort((a, b) => b.score - a.score || String(a.skill.title || a.skill.name).localeCompare(String(b.skill.title || b.skill.name), currentLang() === 'en' ? 'en' : 'zh'));
    const picks = scored.slice(0, 3).map((item) => item.skill);
    if (picks.length < 3) {
      const rest = catalog.filter((skill) => !picks.includes(skill) && skill.categoryId === 'type');
      picks.push(...rest.slice(0, 3 - picks.length));
    }
    return picks;
  }
  function stageSkillAction(skill) {
    if (skill.installed) return `<button class="btn sm" type="button" data-insert-skill="${esc(skill.name)}">${esc(localizedText('插入对话', 'Insert in chat'))}</button>`;
    if (skill.availableInRepository === true) return `<button class="btn sm" type="button" data-install-stage-skill="${esc(skill.name)}">${esc(localizedText('安装', 'Install'))}</button>`;
    if (skill.siteUrl) return `<a class="btn sm" href="${esc(skill.siteUrl)}" target="_blank" rel="noreferrer">${esc(localizedText('查看详情', 'View details'))}</a>`;
    return `<span class="skill-unavailable">${esc(localizedText('暂不可用', 'Unavailable'))}</span>`;
  }
  function renderStageSkills(p) {
    if (!STAGE_SKILL_MATCHERS[p?.status]) return '';
    const skills = recommendedStageSkills(p.status);
    const loading = state.skillLoading || (!skills.length && !state.skillCatalog.catalogUnavailable && !state.skillCatalogRequested);
    if (!state.skillLoading && !skills.length && !state.skillCatalogRequested) {
      state.skillCatalogRequested = true;
      loadSkillCatalog();
    }
    const body = loading
      ? `<p class="stage-skills-note">${esc(localizedText('正在读取实际技能目录…', 'Reading the real skill catalog…'))}</p>`
      : skills.length
        ? `<div class="stage-skills-grid">${skills.map((skill) => `<article class="stage-skill"><div><b>${esc(skill.title || skill.name)}</b><code>/${esc(skill.name)}</code><p>${esc(skill.description || '')}</p></div>${stageSkillAction(skill)}</article>`).join('')}</div>`
        : `<p class="stage-skills-note">${esc(localizedText('技能目录暂不可用；可打开 Skills 目录重试或浏览。', 'The skill catalog is unavailable. Open the Skills catalog to retry or browse.'))}</p>`;
    return `<section class="stage-skills" data-stage-skills aria-label="${esc(localizedText('本阶段推荐技能', 'Recommended skills for this stage'))}">
      <div class="stage-skills-head"><div><b>${esc(`${projectStageLabel(p.status)} · ${localizedText('推荐技能', 'Recommended skills')}`)}</b><span>${esc(localizedText('从实际技能目录中匹配当前阶段最相关的 3 个 DSH 技能。', 'The three most relevant DSH skills for this stage, matched from the real catalog.'))}</span></div><button class="text-btn" type="button" data-manage-skills>${esc(localizedText('管理 Skills', 'Manage skills'))}</button></div>
      ${body}
    </section>`;
  }
  function bindStageSkillActions(scope, p) {
    $$('[data-insert-skill]', scope).forEach((button) => button.addEventListener('click', () => insertStageSkill(p.id, button.dataset.insertSkill)));
    $$('[data-install-stage-skill]', scope).forEach((button) => button.addEventListener('click', async () => {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      await installSkill(button.dataset.installStageSkill);
      refreshStageSkills();
    }));
    $('[data-manage-skills]', scope)?.addEventListener('click', () => switchView('skills'));
  }
  function refreshStageSkills() {
    const current = $('[data-stage-skills]');
    if (!current || !state.detailProject) return;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = renderStageSkills(state.detailProject);
    const next = wrapper.firstElementChild;
    if (!next) return;
    current.replaceWith(next);
    bindStageSkillActions(next, state.detailProject);
  }
  async function insertStageSkill(projectId, name) {
    await openProject(projectId);
    const input = $('#chat-input');
    if (!input || input.disabled) {
      toast(localizedText('请从 DSH 侧边栏打开工作台后使用技能', 'Open the workbench from the DSH sidebar to use skills'), 'err');
      return;
    }
    input.value = `/${name} `;
    input.focus();
    autoGrow(input);
    renderSlashSuggestions();
  }
  function renderTraceability(body, p) {
    body.innerHTML = `${renderStageSkills(p)}<div class="traceability-toolbar">
        <label class="traceability-search"><span>${esc(t('traceability.searchLabel'))}</span><input id="requirement-search" type="search" value="${esc(state.traceabilitySearch)}" placeholder="${esc(t('traceability.searchPlaceholder'))}"/></label>
        <label class="traceability-filter"><span>${esc(t('traceability.filterLabel'))}</span><select id="coverage-filter">
          <option value="all">${esc(t('traceability.filter.all'))}</option>
          <option value="no-linked-cases">${esc(t('traceability.filter.noLinkedCases'))}</option>
          <option value="uncovered">${esc(t('traceability.filter.uncovered'))}</option>
          <option value="review-pending">${esc(t('traceability.filter.reviewPending'))}</option>
          <option value="reviewed">${esc(t('traceability.filter.reviewed'))}</option>
          <option value="needs-check">${esc(t('traceability.filter.needsCheck'))}</option>
        </select></label>
        <span class="traceability-result-count" id="requirement-result-count"></span>
      </div>
      <div id="requirement-matrix"></div>
      <section id="unlinked-testcases" class="unlinked-testcases"></section>`;
    $('#requirement-search', body).value = state.traceabilitySearch;
    $('#coverage-filter', body).value = state.traceabilityFilter;
    $('#requirement-search', body).addEventListener('input', (event) => {
      state.traceabilitySearch = event.currentTarget.value;
      renderTraceabilityMatrix(body, p);
    });
    $('#coverage-filter', body).addEventListener('change', (event) => {
      state.traceabilityFilter = event.currentTarget.value;
      renderTraceabilityMatrix(body, p);
    });
    bindTraceabilityControls(body);
    bindStageSkillActions(body, p);
    renderTraceabilityMatrix(body, p);
    renderUnlinkedTestcases(body, p);
  }
  function requirementSummaryText(summary) {
    const { counts } = summary;
    return [
      counts.draft ? `<span>${esc(t('traceability.count.draft'))} ${counts.draft}</span>` : '',
      counts.reviewed ? `<span>${esc(t('traceability.count.reviewed'))} ${counts.reviewed}</span>` : '',
      counts.executed ? `<span>${esc(t('traceability.count.executed'))} ${counts.executed}</span>` : '',
      counts.unknown ? `<span class="traceability-anomaly">${esc(t('traceability.count.unknown'))} ${counts.unknown}</span>` : '',
      counts.brokenLinks ? `<span class="traceability-anomaly">${esc(t('traceability.count.brokenLinks'))} ${counts.brokenLinks}</span>` : '',
    ].filter(Boolean).join('');
  }
  function testcaseCoverageMarkup(testcase, purposes = [], { linked = false, requirements = [] } = {}) {
    const expanded = state.traceabilityExpandedTestcases.has(testcase.id);
    const status = testcase.status;
    const knownStatus = ['draft', 'reviewed', 'executed'].includes(status);
    const kind = enumLabel(TC_KIND_CN, TC_KIND_EN, testcase.kind, testcase.kind || t('traceability.value.unknown'));
    const priority = testcase.priority || t('traceability.value.unknown');
    const risks = Array.isArray(testcase.risks) ? testcase.risks : [];
    const linkedAttribute = linked ? `data-linked-testcase-id="${esc(testcase.id)}"` : `data-unlinked-testcase-id="${esc(testcase.id)}"`;
    const purposeMarkup = linked ? `<div class="traceability-purposes"><b>${esc(t('traceability.purposes'))}</b><ul>${purposes.map((purpose) => `<li data-user-content>${esc(purpose)}</li>`).join('')}</ul></div>` : '';
    const relatedRequirementsMarkup = linked && requirements.length ? `<div class="traceability-case-related-requirements"><b>${esc(t('traceability.case.relatedRequirements'))}</b><div>${requirements.map((requirement) => {
      const title = requirement.title || t('traceability.value.untitled');
      return `<button class="text-link" type="button" data-open-linked-requirement="${esc(requirement.id)}" aria-label="${esc(t('traceability.case.openRequirement', { title }))}">${esc(title)}</button>`;
    }).join('')}</div></div>` : '';
    return `<article class="traceability-case" ${linkedAttribute}>
      <div class="traceability-case-head"><button class="traceability-case-toggle" type="button" data-testcase-expand aria-expanded="${expanded}" aria-label="${esc(t(expanded ? 'traceability.collapseCase' : 'traceability.expandCase', { title: testcase.title }))}"><span class="disclosure-mark" aria-hidden="true">${expanded ? '−' : '+'}</span><span><b data-user-content>${esc(testcase.title || t('traceability.value.untitled'))}</b><small data-user-content>${esc(testcase.id)}</small></span></button><span class="coverage-badge case-status ${knownStatus ? status : 'unknown'}">${esc(testcaseStatusLabel(status))}</span></div>
      ${purposeMarkup}
      ${relatedRequirementsMarkup}
      ${expanded ? `<div class="traceability-case-details"><dl class="traceability-case-facts"><div><dt>${esc(t('traceability.case.kind'))}</dt><dd>${esc(kind)}</dd></div><div><dt>${esc(t('traceability.case.priority'))}</dt><dd>${esc(priority)}</dd></div><div><dt>${esc(t('traceability.case.preconditions'))}</dt><dd data-user-content>${esc(testcase.preconditions || t('traceability.value.none'))}</dd></div><div><dt>${esc(t('traceability.case.steps'))}</dt><dd class="traceability-long-text" data-user-content>${esc(testcase.steps || t('traceability.value.none'))}</dd></div><div><dt>${esc(t('traceability.case.expected'))}</dt><dd class="traceability-long-text" data-user-content>${esc(testcase.expected || t('traceability.value.none'))}</dd></div><div><dt>${esc(t('traceability.case.risks'))}</dt><dd data-user-content>${risks.length ? risks.map((risk) => `<span class="badge">${esc(risk)}</span>`).join(' ') : esc(t('traceability.value.none'))}</dd></div></dl><div class="traceability-case-footer"><label><span>${esc(t('traceability.case.status'))}</span><select data-testcase-status data-testcase-id="${esc(testcase.id)}" aria-label="${esc(t('traceability.case.statusFor', { title: testcase.title }))}">${knownStatus ? '' : `<option value="" selected>${esc(t('traceability.caseStatus.unknown'))}</option>`}<option value="draft" ${status === 'draft' ? 'selected' : ''}>${esc(t('traceability.caseStatus.draft'))}</option><option value="reviewed" ${status === 'reviewed' ? 'selected' : ''}>${esc(t('traceability.caseStatus.reviewed'))}</option><option value="executed" ${status === 'executed' ? 'selected' : ''}>${esc(t('traceability.caseStatus.executed'))}</option></select></label><span class="case-result-note">${esc(t('traceability.noCaseResult'))}</span><button class="text-link" type="button" data-open-project-runs>${esc(t('traceability.caseRunSummary'))}</button></div></div>` : ''}
    </article>`;
  }
  function bindTraceabilityControls(body) {
    if (body.dataset.traceabilityEvents === 'bound') return;
    body.dataset.traceabilityEvents = 'bound';
    body.addEventListener('click', (event) => {
      const linkedRequirementButton = event.target.closest('[data-open-linked-requirement]');
      if (linkedRequirementButton) {
        const requirementId = linkedRequirementButton.dataset.openLinkedRequirement;
        state.traceabilitySearch = '';
        state.traceabilityFilter = 'all';
        state.traceabilityExpandedRequirements.add(requirementId);
        $('#requirement-search', body).value = '';
        $('#coverage-filter', body).value = 'all';
        renderTraceabilityMatrix(body, state.detailProject);
        renderUnlinkedTestcases(body, state.detailProject);
        const row = $$('[data-requirement-id]', body).find((node) => node.dataset.requirementId === requirementId);
        row?.scrollIntoView({ block: 'center', behavior: 'auto' });
        $('[data-requirement-expand]', row)?.focus({ preventScroll: true });
        return;
      }
      const clearFiltersButton = event.target.closest('[data-clear-requirement-filters]');
      if (clearFiltersButton) {
        state.traceabilitySearch = '';
        state.traceabilityFilter = 'all';
        $('#requirement-search', body).value = '';
        $('#coverage-filter', body).value = 'all';
        renderTraceabilityMatrix(body, state.detailProject);
        return;
      }
      if (event.target.closest('[data-open-project-runs]')) {
        navigateProjectDetail('qualityTasks', { scrollTarget: '#project-run-summary' });
        return;
      }
      const requirementButton = event.target.closest('[data-requirement-expand]');
      if (requirementButton) {
        const requirementId = requirementButton.closest('[data-requirement-id]')?.dataset.requirementId;
        if (state.traceabilityExpandedRequirements.has(requirementId)) state.traceabilityExpandedRequirements.delete(requirementId);
        else state.traceabilityExpandedRequirements.add(requirementId);
        renderTraceabilityMatrix(body, state.detailProject);
        [...body.querySelectorAll('[data-requirement-expand]')]
          .find((button) => button.closest('[data-requirement-id]')?.dataset.requirementId === requirementId)
          ?.focus({ preventScroll: true });
        return;
      }
      const testcaseButton = event.target.closest('[data-testcase-expand]');
      if (!testcaseButton) return;
      const card = testcaseButton.closest('[data-linked-testcase-id], [data-unlinked-testcase-id]');
      const testcaseId = card?.dataset.linkedTestcaseId || card?.dataset.unlinkedTestcaseId;
      if (state.traceabilityExpandedTestcases.has(testcaseId)) state.traceabilityExpandedTestcases.delete(testcaseId);
      else state.traceabilityExpandedTestcases.add(testcaseId);
      renderTraceabilityMatrix(body, state.detailProject);
      renderUnlinkedTestcases(body, state.detailProject);
      [...body.querySelectorAll('[data-testcase-expand]')]
        .find((button) => button.closest('[data-linked-testcase-id], [data-unlinked-testcase-id]')?.dataset.linkedTestcaseId === testcaseId
          || button.closest('[data-unlinked-testcase-id]')?.dataset.unlinkedTestcaseId === testcaseId)
        ?.focus({ preventScroll: true });
    });
    body.addEventListener('change', async (event) => {
      const select = event.target.closest('[data-testcase-status]');
      if (!select) return;
      if (!select.value) return;
      const project = state.detailProject;
      if (!project) return;
      const testcase = (project.testcases || []).find((item) => item.id === select.dataset.testcaseId);
      const previousStatus = testcase?.status || '';
      const nextStatus = select.value;
      try {
        await api(`api/projects/${project.id}/testcases/${encodeURIComponent(select.dataset.testcaseId)}/status`, { method: 'POST', body: { status: nextStatus } });
      } catch (error) {
        select.value = previousStatus;
        toast(error.message, 'err');
        return;
      }
      if (testcase) testcase.status = nextStatus;
      toast(t('traceability.statusSaved'), 'ok');
      await refreshAfterMutation(project.id);
    });
  }
  function renderTraceabilityMatrix(body, p) {
    const rawQuery = state.traceabilitySearch.trim();
    const query = rawQuery.toLocaleLowerCase();
    const all = (p.requirements || []).map((requirement, index) => ({
      requirement,
      index,
      summary: summarizeRequirementCoverage(requirement, p.testcases || []),
    }));
    const hasRiskInfo = all.some(({ requirement }) => Boolean(requirement.priority || requirement.riskLevel || requirement.risk || requirement.kind === 'risk'));
    const filtered = all.filter(({ requirement, summary }) => {
      if (state.traceabilityFilter === 'no-linked-cases' && summary.cases.length > 0) return false;
      if (state.traceabilityFilter !== 'all' && state.traceabilityFilter !== 'no-linked-cases' && summary.state !== state.traceabilityFilter) return false;
      if (!query) return true;
      const indexedText = [requirement.title, requirement.id, requirement.statement, requirement.acceptance,
        ...summary.cases.flatMap(({ testcase, purposes }) => [testcase.title, ...purposes])].join(' ').toLocaleLowerCase();
      return indexedText.includes(query);
    });
    const count = $('#requirement-result-count', body);
    if (count) count.textContent = t('traceability.requirementCount', { visible: filtered.length, total: all.length });
    const matrix = $('#requirement-matrix', body);
    if (!matrix) return;
    if (!all.length) {
      matrix.innerHTML = `<div id="requirement-empty-project" class="traceability-empty">${projectDetailEmptyHtml(t('traceability.noRequirements'))}</div>`;
      return;
    }
    if (!filtered.length) {
      const conditions = [
        rawQuery ? `${t('traceability.activeSearch')}：${rawQuery}` : '',
        state.traceabilityFilter !== 'all' ? `${t('traceability.activeFilter')}：${traceabilityFilterLabel(state.traceabilityFilter)}` : '',
      ].filter(Boolean);
      matrix.innerHTML = `<div id="requirement-empty-filter" class="traceability-empty"><p>${esc(t('traceability.noFilterResults'))}</p><p class="traceability-empty-conditions">${esc(conditions.join(' · '))}</p><button type="button" class="btn sm" data-clear-requirement-filters>${esc(t('traceability.clearFilters'))}</button></div>`;
      return;
    }
    matrix.innerHTML = `<div class="traceability-table-wrap"><table class="traceability-table"><thead><tr><th scope="col">${esc(t('traceability.column.requirement'))}</th><th scope="col">${esc(t('traceability.column.acceptance'))}</th><th scope="col">${esc(t('traceability.column.coverage'))}</th><th scope="col">${esc(t('traceability.column.testcases'))}</th>${hasRiskInfo ? `<th scope="col">${esc(t('traceability.column.risk'))}</th>` : ''}</tr></thead><tbody>${filtered.map(({ requirement, index, summary }) => {
      const requirementId = String(requirement.id || `requirement-${index}`);
      const expanded = state.traceabilityExpandedRequirements.has(requirementId);
      const detailsId = `requirement-details-${index}`;
      const requirementTitle = requirement.title || t('traceability.value.untitled');
      const riskValue = requirement.priority || requirement.riskLevel || requirement.risk || (requirement.kind === 'risk' ? t('traceability.riskKind') : '');
      const linkedCasesMarkup = summary.cases.map(({ testcase, purposes }) => {
        const relatedRequirements = (p.requirements || []).filter((candidate) => (candidate.links || []).some((link) => link?.testcaseId === testcase.id));
        return testcaseCoverageMarkup(testcase, purposes, { linked: true, requirements: relatedRequirements });
      }).join('');
      return `<tr class="requirement-row" data-requirement-id="${esc(requirementId)}" data-coverage-state="${summary.state}">
        <td data-label="${esc(t('traceability.column.requirement'))}"><button class="requirement-toggle" type="button" data-requirement-expand aria-label="${esc(t(expanded ? 'traceability.collapseRequirement' : 'traceability.expandRequirement', { title: requirementTitle }))}" aria-expanded="${expanded}" aria-controls="${detailsId}"><span class="disclosure-mark" aria-hidden="true">${expanded ? '−' : '+'}</span><span><b data-user-content>${esc(requirementTitle)}</b><small data-user-content title="${esc(requirementId)}">${esc(`R-${String(index + 1).padStart(2, '0')}`)}</small></span></button><span class="badge">${esc(t(`traceability.reqKind.${requirement.kind}`) === `traceability.reqKind.${requirement.kind}` ? requirement.kind || '' : t(`traceability.reqKind.${requirement.kind}`))}</span></td>
        <td data-label="${esc(t('traceability.column.acceptance'))}"><div class="requirement-statement" data-user-content>${esc(requirement.statement || t('traceability.value.none'))}</div><div class="requirement-acceptance"><b>${esc(t('traceability.acceptance'))}</b><p data-user-content>${esc(requirement.acceptance || t('traceability.value.none'))}</p></div></td>
        <td data-label="${esc(t('traceability.column.coverage'))}"><span class="coverage-badge ${summary.state}">${esc(coverageStateLabel(summary.state))}</span>${summary.counts.brokenLinks || summary.counts.unknown ? `<span class="coverage-anomaly-count">${summary.counts.brokenLinks ? `${esc(t('traceability.count.brokenLinks'))} ${summary.counts.brokenLinks}` : ''}${summary.counts.unknown ? ` ${esc(t('traceability.count.unknown'))} ${summary.counts.unknown}` : ''}</span>` : ''}</td>
        <td data-label="${esc(t('traceability.column.testcases'))}"><div class="coverage-case-count">${summary.cases.length} ${esc(currentLang() === 'en' && summary.cases.length === 1 ? 'case' : t('traceability.count.cases'))}</div><div class="coverage-counts">${requirementSummaryText(summary)}</div></td>
        ${hasRiskInfo ? `<td data-label="${esc(t('traceability.column.risk'))}">${esc(riskValue || t('traceability.value.none'))}</td>` : ''}
      </tr><tr class="requirement-detail-row" id="${detailsId}" ${expanded ? '' : 'hidden'}><td colspan="${hasRiskInfo ? 5 : 4}"><div class="requirement-linked-cases">${linkedCasesMarkup || `<div class="traceability-empty">${esc(t('traceability.noLinkedCases'))}</div>`}${summary.counts.brokenLinks ? `<div class="traceability-anomaly" role="status">${esc(t('traceability.brokenLinksMessage', { n: summary.counts.brokenLinks }))}</div>` : ''}</div></td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  function renderUnlinkedTestcases(body, p) {
    const section = $('#unlinked-testcases', body);
    if (!section) return;
    const linkedIds = new Set((p.requirements || []).flatMap((requirement) => (requirement.links || []).map((link) => link?.testcaseId).filter((id) => typeof id === 'string')));
    const unlinked = (p.testcases || []).filter((testcase) => testcase?.id && !linkedIds.has(testcase.id));
    const emptyMessage = !(p.testcases || []).length
      ? projectDetailEmptyHtml(t('traceability.noTestcases'))
      : esc(t('traceability.noUnlinkedCases'));
    section.innerHTML = `<div class="unlinked-testcases-head"><div><h3>${esc(t('traceability.unlinkedTitle'))}</h3><p>${esc(t('traceability.unlinkedSub'))}</p></div><span class="card-counter">${unlinked.length}</span></div><div class="traceability-case-list">${unlinked.length ? unlinked.map((testcase) => testcaseCoverageMarkup(testcase)).join('') : `<div class="traceability-empty">${emptyMessage}</div>`}</div>`;
  }
  function renderTestcases(body, p) {
    body.innerHTML = `<div class="list">${p.testcases.map((t) => `<div class="list-item"><div class="li-title">${esc(t.title)} <span class="badge">${TC_KIND_CN[t.kind] || t.kind}</span> <span class="badge">${esc(t.priority)}</span></div>${t.trace ? `<div class="li-meta"><span>追踪 ${esc(t.trace)}</span></div>` : ''}${t.risks?.length ? `<div class="li-meta">风险：${t.risks.map((r) => `<code>${esc(r)}</code>`).join(' ')}</div>` : ''}<div class="li-sub">${esc(t.preconditions || '')}${t.steps ? `<div class="tc-steps">步骤：${esc(t.steps)}</div>` : ''}${t.expected ? `<div class="tc-steps">预期：${esc(t.expected)}</div>` : ''}</div><div class="li-meta"><select class="status-select" data-id="${t.id}"><option value="draft" ${t.status === 'draft' ? 'selected' : ''}>草稿</option><option value="reviewed" ${t.status === 'reviewed' ? 'selected' : ''}>已评审</option><option value="executed" ${t.status === 'executed' ? 'selected' : ''}>已执行</option></select></div></div>`).join('') || emptyHtml('暂无测试用例，告诉 AI 需求即可生成。')}</div>`;
    $$('.status-select', body).forEach((select) => select.addEventListener('change', async () => { try { await api(`api/projects/${p.id}/testcases/${select.dataset.id}/status`, { method: 'POST', body: { status: select.value } }); toast('用例状态已更新', 'ok'); } catch (e) { toast(e.message, 'err'); } }));
  }
  function renderDefects(body, p) {
    const allDefects = p.defects || [];
    const defects = allDefects.map((defect, index) => ({ defect, index }))
      .filter(({ defect }) => state.detailDefectStatusFilter === 'all'
        || (state.detailDefectStatusFilter === 'open' ? isActiveProjectDefect(defect) : !isActiveProjectDefect(defect)))
      .sort((left, right) => Number(!isActiveProjectDefect(left.defect)) - Number(!isActiveProjectDefect(right.defect)) || left.index - right.index)
      .map(({ defect }) => defect);
    const risks = (p.qualityTasks || []).flatMap((task) => (task.risks || []).map((risk) => ({ ...risk, taskId: task.id, taskTitle: task.title })))
      .map((risk, index) => ({ risk, index }))
      .sort((left, right) => Number(isActiveQualityRisk(right.risk)) - Number(isActiveQualityRisk(left.risk)) || left.index - right.index)
      .map(({ risk }) => risk);
    const evidenceBundles = p.evidenceBundles || [];
    const evidenceStateLabel = (bundle) => evidenceStatusLabel(bundle);
    const defectsMarkup = defects.map((defect) => {
      const severity = currentLang() === 'en' ? SEVERITY_EN[defect.severity] : SEVERITY_CN[defect.severity];
      const evidenceMarkup = (defect.evidenceRefs || []).map((ref) => {
        const bundle = evidenceBundles.find((item) => item.id === ref);
        if (!bundle) return `<span class="defect-evidence-unavailable" data-user-content>${esc(ref)} · ${esc(t('detail.defects.evidenceUnavailable'))}</span>`;
        const label = `${ref} · ${evidenceStateLabel(bundle)}`;
        return `<button class="text-link defect-evidence-link" type="button" data-open-defect-evidence="${esc(ref)}" aria-label="${esc(t('detail.defects.evidence'))}: ${esc(label)}"><span data-user-content>${esc(ref)}</span><span>${esc(evidenceStateLabel(bundle))}</span></button>`;
      }).join('');
      const detailMarkup = [
        defect.steps ? `<div class="tc-steps">${localizedText('复现', 'Reproduction')}：<span data-user-content>${esc(defect.steps)}</span></div>` : '',
        defect.expected ? `<div class="tc-steps">${localizedText('预期', 'Expected')}：<span data-user-content>${esc(defect.expected)}</span></div>` : '',
        defect.actual ? `<div class="tc-steps">${localizedText('实际', 'Actual')}：<span data-user-content>${esc(defect.actual)}</span></div>` : '',
        evidenceMarkup ? `<div class="defect-evidence"><b>${esc(t('detail.defects.evidence'))}</b>${evidenceMarkup}</div>` : '',
      ].filter(Boolean).join('');
      return `<article class="list-item" data-defect-id="${esc(defect.id)}">
        <div class="li-title"><span data-user-content>${esc(defect.title)}</span> <span class="badge ${defect.severity === 'critical' || defect.severity === 'major' ? 'danger' : ''}">${esc(severity || defect.severity || localizedText('未分级', 'Unrated'))}</span><button class="text-link inspector-row-open" type="button" data-inspector-open="defect" aria-label="${esc(localizedText(`查看缺陷详情：${defect.title}`, `View defect details: ${defect.title}`))}">${localizedText('查看详情', 'View details')}</button></div>
        <div class="li-sub">${defect.environment ? `<span>${localizedText('环境', 'Environment')}：<span data-user-content>${esc(defect.environment)}</span></span>` : ''}${defect.module ? `<span> · ${localizedText('模块', 'Module')}：<span data-user-content>${esc(defect.module)}</span></span>` : ''}${defect.frequency ? `<span> · ${localizedText('复现频率', 'Frequency')}：<span data-user-content>${esc(defect.frequency)}</span></span>` : ''}</div>
        ${defect.impact ? `<div class="li-meta">${localizedText('影响', 'Impact')}：<span data-user-content>${esc(defect.impact)}</span></div>` : ''}
        ${detailMarkup ? `<details class="defect-details" data-defect-details="${esc(defect.id)}"><summary>${esc(t('detail.defects.expandDetails'))}</summary><div class="defect-details-content">${detailMarkup}</div></details>` : ''}
        <div class="li-meta"><select class="status-select" data-id="${esc(defect.id)}" aria-label="${esc(localizedText(`${defect.title || '未命名缺陷'} 的状态`, `Status for ${defect.title || 'Untitled defect'}`))}"><option value="open" ${defect.status === 'open' ? 'selected' : ''}>${localizedText('待处理', 'Open')}</option><option value="fixing" ${defect.status === 'fixing' ? 'selected' : ''}>${localizedText('修复中', 'Fixing')}</option><option value="verify" ${defect.status === 'verify' ? 'selected' : ''}>${localizedText('待验证', 'Ready to verify')}</option><option value="verified" ${defect.status === 'verified' ? 'selected' : ''}>${localizedText('已验证', 'Verified')}</option><option value="closed" ${defect.status === 'closed' ? 'selected' : ''}>${localizedText('已关闭', 'Closed')}</option></select></div>
      </article>`;
    }).join('');
    const risksMarkup = risks.map((risk) => {
      const riskTitle = risk.title || risk.description || risk.reason || localizedText('未命名风险', 'Untitled risk');
      const severity = currentLang() === 'en' ? SEVERITY_EN[risk.severity] : SEVERITY_CN[risk.severity];
      return `<article class="list-item quality-risk-item" data-quality-risk-id="${esc(risk.id || '')}"><div class="li-title"><span data-user-content>${esc(riskTitle)}</span> <span class="badge ${['critical', 'high'].includes(risk.severity) ? 'danger' : 'warn'}">${esc(severity || risk.severity || localizedText('未分级', 'Unrated'))}</span><button class="text-link inspector-row-open" type="button" data-inspector-open="risk" aria-label="${esc(localizedText(`查看风险详情：${riskTitle}`, `View risk details: ${riskTitle}`))}">${localizedText('查看详情', 'View details')}</button></div><div class="li-meta"><span>${localizedText('来源任务', 'Task')}: <button class="text-link risk-task-link" type="button" data-open-quality-task="${esc(risk.taskId)}" aria-label="${esc(localizedText(`查看质量任务：${risk.taskTitle || '未命名任务'}`, `View quality task: ${risk.taskTitle || 'Untitled task'}`))}">${esc(risk.taskTitle || localizedText('未命名任务', 'Untitled task'))}</button></span>${risk.assessmentStatus ? `<span>${localizedText('评估', 'Assessment')}: ${esc(riskAssessmentLabel(risk.assessmentStatus))}</span>` : ''}${risk.dispositionStatus ? `<span>${localizedText('处置', 'Disposition')}: ${esc(riskDispositionLabel(risk.dispositionStatus))}</span>` : ''}</div>${risk.description && risk.title ? `<div class="li-sub" data-user-content>${esc(risk.description)}</div>` : ''}</article>`;
    }).join('');
    body.innerHTML = `<div class="project-workspace-stack"><section class="project-workspace-group"><div class="project-workspace-group-head"><h3>${localizedText('缺陷记录', 'Defects')}</h3><span class="badge">${defects.length}</span></div><div class="list" id="defect-records">${defectsMarkup || projectDetailEmptyHtml(localizedText('暂无缺陷记录。', 'No defect records.'))}</div></section><section class="project-workspace-group"><div class="project-workspace-group-head"><h3>${localizedText('质量任务风险', 'Quality task risks')}</h3><span class="badge">${risks.length}</span></div><div class="list" id="quality-risk-records">${risksMarkup || projectDetailEmptyHtml(localizedText('暂无质量风险。', 'No quality risks.'))}</div></section></div>`;
    const defectGroupHead = $('.project-workspace-group-head', body);
    const statusFilter = document.createElement('label');
    statusFilter.className = 'defect-status-filter';
    statusFilter.innerHTML = `<span>${esc(t('detail.defects.statusFilter'))}</span><select id="defect-status-filter"><option value="all">${esc(t('detail.defects.allStatuses'))}</option><option value="open">${esc(t('detail.defects.openOnly'))}</option><option value="closed">${esc(t('detail.defects.closedOnly'))}</option></select>`;
    $('#defect-status-filter', statusFilter).value = state.detailDefectStatusFilter;
    defectGroupHead.insertBefore(statusFilter, $('.badge', defectGroupHead));
    $('#defect-status-filter', body).addEventListener('change', (event) => {
      state.detailDefectStatusFilter = event.currentTarget.value;
      renderDefects(body, p);
    });
    $$('[data-open-quality-task]', body).forEach((button) => button.addEventListener('click', () => {
      state.qualitySelectedTaskId = button.dataset.openQualityTask;
      state.qualityTaskSelectionPinned = true;
      navigateProjectDetail('qualityTasks', { scrollTarget: '#quality-task-detail' });
    }));
    $$('[data-open-defect-evidence]', body).forEach((button) => button.addEventListener('click', () => {
      const evidenceId = button.dataset.openDefectEvidence;
      state.detailTab = 'delivery';
      state.detailDeliveryFocus = 'all';
      renderProjectDetailTabs();
      renderProjectDetailTab('delivery');
      setTimeout(() => {
        const bundle = $$('[data-evidence-bundle-id]', body).find((item) => item.dataset.evidenceBundleId === evidenceId);
        if (!bundle) return;
        bundle.tabIndex = -1;
        bundle.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        bundle.focus({ preventScroll: true });
      }, 0);
    }));
    $$('.status-select', body).forEach((select) => select.addEventListener('change', async () => {
      const defect = defects.find((item) => item.id === select.dataset.id);
      if (!defect) return;
      try {
        await api(`api/projects/${p.id}/defects/${select.dataset.id}/status`, { method: 'POST', body: { status: select.value } });
        defect.status = select.value;
        toast('缺陷状态已更新', 'ok');
        await refreshAfterMutation(p.id);
      } catch (error) {
        select.value = defect.status;
        toast(error.message, 'err');
      }
    }));
  }
  function renderMilestones(body, p) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const milestones = [...p.milestones].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const events = [...p.events].sort((a, b) => a.date.localeCompare(b.date));
    body.innerHTML = `<div class="tab-toolbar"><div><b>共 ${milestones.length + events.length} 个时间节点</b><span>日程和里程碑会同步进入日历排期</span></div><button class="btn primary sm" id="dl-add" type="button">＋ 新增日程</button></div>
      <section class="record-section"><div class="record-section-head"><h3>里程碑与截止日</h3><span class="record-section-count">${milestones.length}</span></div><div class="list">${milestones.map((m) => { const days = Math.round((new Date(m.dueDate + 'T00:00:00') - today) / 86400000); const badge = m.done ? '<span class="badge">已完成</span>' : days < 0 ? `<span class="badge danger">逾期 ${-days} 天</span>` : days <= 7 ? `<span class="badge warn">${days === 0 ? '今天' : days + '天后'}到期</span>` : `<span class="badge">${days} 天后</span>`; return `<div class="list-item" data-milestone-id="${esc(m.id)}"><div class="li-title">${esc(m.title)} ${badge}</div><div class="li-meta"><span>截止日 ${esc(m.dueDate)}</span><span>${MS_KIND_CN[m.kind] || m.kind}</span>${m.basis ? `<span>依据 ${esc(m.basis)}</span>` : ''}</div></div>`; }).join('') || emptyHtml('暂无里程碑')}</div></section>
      <section class="record-section"><div class="record-section-head"><h3>会议与工作日程</h3><span class="record-section-count">${events.length}</span></div><div class="list">${events.map((event) => `<div class="list-item"><div class="li-title">${esc(event.title)} <span class="badge doc">${EVENT_KIND_CN[event.kind] || '日程'}</span></div><div class="li-meta"><span>${esc(event.date)}</span>${event.note ? `<span>${esc(event.note)}</span>` : ''}</div></div>`).join('') || emptyHtml('暂无日程')}</div></section>`;
    $('#dl-add', body).addEventListener('click', () => openScheduleModal(localDate(new Date()), p.id));
  }
  function renderReports(body, p) {
    const reports = p.reports || [];
    body.innerHTML = `<div class="list">${reports.map((doc) => `<div class="list-item" data-doc-id="${esc(doc.id)}"><div class="li-title"><span data-user-content>${esc(doc.title)}</span> <span class="badge doc">${currentLang() === 'en' ? REPORT_EN[doc.docType] || doc.docType : REPORT_CN[doc.docType] || doc.docType}</span> <span class="badge">v${doc.versions?.length || 0}</span></div><div class="li-meta">${localizedText('状态', 'Status')}：${doc.status === 'draft' ? localizedText('草稿', 'Draft') : esc(doc.status)}</div><div class="li-actions"><button class="btn sm" data-view-doc type="button">${localizedText('查看最新版本', 'View latest version')}</button></div></div>`).join('') || projectDetailEmptyHtml(localizedText('暂无报告记录。', 'No report records yet.'))}</div>`;
    $$('[data-view-doc]', body).forEach((button) => button.addEventListener('click', () => { const item = button.closest('.list-item'); const doc = p.reports.find((d) => d.id === item.dataset.docId); const old = $('.doc-view', item); if (old) return old.remove(); const view = document.createElement('div'); view.className = 'doc-view'; view.textContent = doc?.versions.at(-1)?.content || '暂无内容'; item.appendChild(view); }));
  }
  function renderKnowledge(body, p) {
    body.innerHTML = `<div class="list">${(p.knowledge || []).map((item) => `<div class="list-item"><div class="li-title"><span data-user-content>${esc(item.title)}</span> <span class="badge" data-user-content>${esc(item.source)}</span></div><div class="li-sub" data-user-content>${esc(item.summary)}</div><div class="li-meta">${fmtDateFull(item.at)}</div></div>`).join('') || projectDetailEmptyHtml(localizedText('暂无测试知识沉淀。', 'No testing knowledge yet.'))}</div>`;
  }
  function renderMinutes(body, p) {
    body.innerHTML = `<div class="list">${[...(p.minutes || [])].reverse().map((item) => `<div class="list-item"><div class="li-title" data-user-content>${esc(item.title)}</div><div class="li-sub" data-user-content>${esc(item.content)}</div><div class="li-meta">${fmtDateFull(item.at)}</div></div>`).join('') || projectDetailEmptyHtml(localizedText('暂无会议或讨论纪要。', 'No meeting notes yet.'))}</div>`;
  }
  function renderGates(body, p, { pendingOnly = false } = {}) {
    const gates = (p.gates || []).filter((gate) => !pendingOnly || (gate.kind !== 'computed' && gate.status === 'pending'));
    const gateCards = gates.map((gate) => {
      const computed = gate.kind === 'computed';
      const verdict = gate.verdict || gate.status || '';
      const badgeClass = computed
        ? verdict === 'BLOCK' ? 'danger' : verdict === 'WARN' ? 'warn' : verdict === 'PASS' ? 'verified' : ''
        : gate.status === 'pending' ? 'gate' : gate.status === 'approved' ? 'doc' : 'danger';
      const badgeText = computed
        ? `${localizedText('自动评估', 'Automated evaluation')} · ${verdict || localizedText('状态未知', 'Unknown status')}`
        : gate.status === 'pending' ? localizedText('待负责人审批', 'Awaiting owner approval') : gate.status === 'approved' ? localizedText('已通过', 'Approved') : localizedText('已驳回', 'Rejected');
      const badge = `<span class="badge ${badgeClass}">${esc(badgeText)}</span>`;
      const taskTitle = (p.qualityTasks || []).find((task) => task.id === gate.qualityTaskId)?.title;
      const explanation = (gate.checks || []).map((check) => check.explanation).filter(Boolean).join(localizedText('；', '; '));
      const summary = gate.summary || explanation;
      const taskMeta = taskTitle ? `<div class="li-meta">${localizedText('质量任务', 'Quality task')}：<span data-user-content>${esc(taskTitle)}</span></div>` : '';
      const audit = !computed && gate.decision
        ? `<div class="gate-audit"><span>${localizedText('审批人', 'Approver')}：${localizedText('未记录', 'Not recorded')}</span><span>${esc(gate.decidedAt ? fmtDateFull(gate.decidedAt) : '')}</span>${gate.decisionNote ? `<span class="gate-audit-note">${localizedText('意见', 'Note')}：${esc(gate.decisionNote)}</span>` : ''}</div>`
        : '';
      const actions = !computed && gate.status === 'pending' ? `<div class="gate-decision"><label class="gate-decision-field"><span>${localizedText('审批意见', 'Approval note')}</span><textarea data-decision-note rows="2" placeholder="${esc(localizedText('通过可留空；驳回必须说明原因。', 'Optional when approving; required when rejecting.'))}"></textarea></label><div class="gate-decision-actions"><button class="btn sm" data-decision="reject" type="button"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>${localizedText('驳回', 'Reject')}</button><button class="btn primary" data-decision="approve" type="button"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4 10-10"/></svg>${localizedText('通过门禁', 'Approve gate')}</button></div><p class="gate-decision-hint">${localizedText('通过后会记录决定并允许流程继续。审批决定不可撤回。', 'Approval records the decision and lets the workflow continue. It cannot be undone.')}</p></div>` : '';
      const gateTypeLabel = (currentLang() === 'en' ? GATE_EN : GATE_CN)[gate.type] || gate.type || localizedText('质量门禁', 'Quality gate');
      return `<div class="list-item" data-gate-id="${esc(gate.id)}"${gate.qualityTaskId ? ` data-quality-task-id="${esc(gate.qualityTaskId)}"` : ''}><div class="li-title"><span data-user-content>${esc(gate.title || localizedText('质量评估', 'Quality evaluation'))}</span> ${badge} <span class="badge">${esc(gateTypeLabel)}</span></div>${taskMeta}<div class="li-sub" data-user-content>${esc(summary || '')}</div>${actions}${audit}</div>`;
    }).join('');
    body.innerHTML = `<div class="list">${gateCards || projectDetailEmptyHtml(pendingOnly ? localizedText('暂无待审批门禁。', 'No pending approval gates.') : localizedText('暂无质量门禁记录。', 'No quality gate records.'))}</div>`;
    $$('[data-decision]', body).forEach((button) => button.addEventListener('click', async () => {
      const item = button.closest('.list-item');
      const noteField = $('[data-decision-note]', item);
      const note = noteField?.value.trim() || '';
      const decision = button.dataset.decision;
      if (decision === 'reject' && !note) {
        toast(localizedText('驳回需要填写审批意见', 'A rejection needs an approval note'), 'err');
        noteField?.focus();
        return;
      }
      const confirmMessage = decision === 'approve'
        ? localizedText(`通过后会记录审批决定，并允许流程继续。${note ? `审批意见：${note}` : ''}`, `Approving records the decision and allows the workflow to continue.${note ? ` Note: ${note}` : ''}`)
        : localizedText(`驳回只记录决定，不会自动阻止阶段流转。${note ? `审批意见：${note}` : ''}`, `Rejecting records the decision but does not automatically block stage transitions.${note ? ` Note: ${note}` : ''}`);
      if (!await confirmAction(confirmMessage, {
        title: decision === 'approve' ? localizedText('通过质量门禁', 'Approve quality gate') : localizedText('驳回质量门禁', 'Reject quality gate'),
        confirmLabel: decision === 'approve' ? localizedText('确认通过', 'Approve') : localizedText('确认驳回', 'Reject'),
        danger: decision === 'reject',
      })) return;
      try {
        await api(`api/projects/${p.id}/gates/${item.dataset.gateId}/decide`, { method: 'POST', body: { decision, note } });
        toast(localizedText('门禁已处理', 'Gate decision recorded'), 'ok');
        await refreshAfterMutation(p.id);
      } catch (error) { toast(error.message, 'err'); }
    }));
  }

  function openQualityTaskModal(project) {
    const modal = modalShell(localizedText('新建质量任务', 'New quality task'), localizedText('先登记任务名称，后续可由 DSH 分析或人工录入补全质量信息。', 'Start with a task name. Add quality details later through DSH analysis or manual entry.'), `<div class="field"><label for="qt-title">${localizedText('任务名称', 'Task name')}</label><input id="qt-title" placeholder="${localizedText('如：支付回调风险', 'For example: payment callback risks')}"/></div><div class="modal-foot"><button class="btn" id="qt-cancel" type="button">${localizedText('取消', 'Cancel')}</button><button class="btn primary" id="qt-ok" type="button">${localizedText('创建任务', 'Create task')}</button></div>`);
    $('#qt-cancel', modal).addEventListener('click', closeModal);
    $('#qt-ok', modal).addEventListener('click', async () => {
      const title = $('#qt-title', modal).value.trim();
      if (!title) return toast(localizedText('请填写任务名称', 'Enter a task name'), 'err');
      try {
        const { task } = await api(`api/projects/${project.id}/quality-tasks`, { method: 'POST', body: { title } });
        state.qualitySelectedTaskId = task.id;
        state.qualityTaskSelectionPinned = true;
        closeModal(); await refreshAfterMutation(project.id); toast(localizedText('质量任务已创建', 'Quality task created'), 'ok');
      }
      catch (error) { toast(error.message, 'err'); }
    });
    setTimeout(() => $('#qt-title', modal).focus(), 30);
  }

  function openExecutionProfileModal(project) {
    const modal = modalShell(localizedText('新建执行配置', 'New execution profile'), localizedText('仅允许执行项目工作区内的精确测试文件。', 'Only exact test files inside the project workspace can run.'), `<div class="field"><label for="ep-name">${localizedText('配置名称', 'Profile name')}</label><input id="ep-name" value="unit"/></div><div class="field"><label for="ep-executor">${localizedText('执行器', 'Executor')}</label><select id="ep-executor"><option value="node-test">Node Test</option><option value="playwright">Playwright</option></select></div><div class="field"><label for="ep-targets">${localizedText('精确文件（每行一个）', 'Exact test files (one per line)')}</label><textarea id="ep-targets" rows="3">test/fixtures/runner/pass.fixture.mjs</textarea></div><div class="modal-foot"><button class="btn" id="ep-cancel" type="button">${localizedText('取消', 'Cancel')}</button><button class="btn primary" id="ep-ok" type="button">${localizedText('保存配置', 'Save profile')}</button></div>`);
    $('#ep-cancel', modal).addEventListener('click', closeModal);
    $('#ep-ok', modal).addEventListener('click', async () => {
      const targetFiles = $('#ep-targets', modal).value.split('\n').map((value) => value.trim()).filter(Boolean);
      try { await api(`api/projects/${project.id}/execution-profiles`, { method: 'POST', body: { name: $('#ep-name', modal).value.trim(), executor: $('#ep-executor', modal).value, cwdRelative: '.', targetFiles, networkIntent: 'none' } }); closeModal(); await refreshAfterMutation(project.id); toast(localizedText('执行配置已保存', 'Execution profile saved'), 'ok'); }
      catch (error) { toast(error.message, 'err'); }
    });
  }

  function openHostExecutionProfileModal(project) {
    const capabilities = { 'browser-use': ['navigate', 'interact', 'inspect'], 'computer-use': ['navigate', 'interact', 'inspect'], mcp: ['tool-call'] };
    const modal = modalShell(t('host.createTitle'), t('host.createSub'), `<div class="field"><label for="hep-name">${t('host.name')}</label><input id="hep-name" value="browser host"/></div><div class="modal-grid"><div class="field"><label for="hep-provider">${t('host.provider')}</label><select id="hep-provider"><option value="browser-use">browser-use</option><option value="computer-use">computer-use</option><option value="mcp">mcp</option></select></div><div class="field"><label for="hep-capability">${t('host.capability')}</label><select id="hep-capability"></select></div><div class="field span-2" id="hep-origins-wrap"><label for="hep-origins">${t('host.origins')}</label><textarea id="hep-origins" rows="2">https://example.test</textarea></div><div class="field span-2 hidden" id="hep-mcp-wrap"><label for="hep-mcp">${t('host.mcpTargets')}</label><textarea id="hep-mcp" rows="2" placeholder="${esc(t('host.mcpTargetPlaceholder'))}">server_1:inspect</textarea></div><div class="field"><label for="hep-timeout">${t('host.timeout')}</label><input id="hep-timeout" type="number" min="1000" max="1800000" value="120000"/></div><div class="field"><label>${t('host.artifacts')}</label><div class="artifact-checks"><label><input id="hep-logs" type="checkbox" checked/> ${t('host.logs')}</label><label><input id="hep-screenshots" type="checkbox" checked/> ${t('host.screenshots')}</label><label><input id="hep-trace" type="checkbox" checked/> ${t('host.trace')}</label></div></div></div><div class="modal-foot"><button class="btn" id="hep-cancel" type="button">${t('modal.cancel')}</button><button class="btn primary" id="hep-ok" type="button">${t('host.save')}</button></div>`, true);
    const renderProviderFields = () => {
      const provider = $('#hep-provider', modal).value;
      $('#hep-capability', modal).innerHTML = (capabilities[provider] || []).map((capability) => `<option value="${capability}">${capability}</option>`).join('');
      $('#hep-origins-wrap', modal).classList.toggle('hidden', provider === 'mcp');
      $('#hep-mcp-wrap', modal).classList.toggle('hidden', provider !== 'mcp');
    };
    $('#hep-provider', modal).addEventListener('change', renderProviderFields);
    renderProviderFields();
    $('#hep-cancel', modal).addEventListener('click', closeModal);
    $('#hep-ok', modal).addEventListener('click', async () => {
      const provider = $('#hep-provider', modal).value;
      const targetPolicy = provider === 'mcp'
        ? { mcpTargets: $('#hep-mcp', modal).value.split(/\r?\n|,/).map((value) => value.trim()).filter(Boolean).map((value) => { const [serverId, ...toolParts] = value.split(':'); return { serverId: serverId.trim(), toolNames: [toolParts.join(':').trim()] }; }) }
        : { origins: $('#hep-origins', modal).value.split(/\r?\n|,/).map((value) => value.trim()).filter(Boolean) };
      if (provider !== 'mcp' && !targetPolicy.origins.length) return toast(t('host.noTarget'), 'err');
      if (provider === 'mcp' && targetPolicy.mcpTargets.some((target) => !target.serverId || !target.toolNames[0])) return toast(t('host.noTarget'), 'err');
      try {
        await api(`api/projects/${project.id}/execution-profiles`, { method: 'POST', body: {
          name: $('#hep-name', modal).value.trim(), kind: 'host', provider, capabilities: [$('#hep-capability', modal).value], targetPolicy,
          artifactPolicy: { logs: $('#hep-logs', modal).checked, screenshots: $('#hep-screenshots', modal).checked, trace: $('#hep-trace', modal).checked }, timeoutMs: Number($('#hep-timeout', modal).value),
        } });
        closeModal(); await refreshAfterMutation(project.id); toast(currentLang() === 'en' ? 'Host profile saved' : 'Host 配置已保存', 'ok');
      } catch (error) { toast(error.message, 'err'); }
    });
  }

  // ---------- modals and workspaces ----------
  let modalTrigger = null;
  let modalSequence = 0;
  let modalDismiss = null;
  function closeModal() {
    const activeModal = $('#modal-root .modal');
    if (!activeModal) {
      modalDismiss = null;
      return;
    }
    const dismiss = modalDismiss;
    modalDismiss = null;
    const restoreTarget = modalTrigger;
    $('#modal-root').innerHTML = '';
    document.body.classList.remove('modal-open');
    modalTrigger = null;
    if (restoreTarget?.isConnected && !restoreTarget.closest('.modal')) restoreTarget.focus();
    dismiss?.();
  }
  function confirmAction(message, options = {}) {
    return new Promise((resolve) => {
      let settled = false;
      const isEnglish = currentLang() === 'en';
      const title = options.title || (isEnglish ? 'Confirm action' : '确认操作');
      const confirmLabel = options.confirmLabel || (isEnglish ? 'Continue' : '继续');
      const confirmClass = options.danger ? 'btn danger' : 'btn primary';
      const settle = (value) => {
        if (settled) return;
        settled = true;
        modalDismiss = null;
        closeModal();
        resolve(value);
      };
      const modal = modalShell(
        esc(title),
        '',
        `<p class="confirm-message">${esc(message).replace(/\r?\n/g, '<br/>')}</p><div class="modal-foot"><button class="btn" data-confirm-cancel type="button">${esc(isEnglish ? 'Cancel' : '取消')}</button><button class="${confirmClass}" data-confirm-ok type="button">${esc(confirmLabel)}</button></div>`,
      );
      modalDismiss = () => {
        if (settled) return;
        settled = true;
        resolve(false);
      };
      $('[data-confirm-cancel]', modal).addEventListener('click', () => settle(false));
      $('[data-confirm-ok]', modal).addEventListener('click', () => settle(true));
    });
  }
  function inputAction(message, options = {}) {
    return new Promise((resolve) => {
      let settled = false;
      const isEnglish = currentLang() === 'en';
      const title = options.title || (isEnglish ? 'Provide information' : '补充信息');
      const labelText = options.label || (isEnglish ? 'Value' : '内容');
      const inputId = `modal-input-${modalSequence + 1}`;
      const settle = (value) => {
        if (settled) return;
        settled = true;
        modalDismiss = null;
        closeModal();
        resolve(value);
      };
      const modal = modalShell(
        esc(title),
        '',
        `<p class="confirm-message">${esc(message).replace(/\r?\n/g, '<br/>')}</p><div class="field input-dialog-field"><label for="${inputId}">${esc(labelText)}</label><input id="${inputId}" value="${esc(options.value || '')}" placeholder="${esc(options.placeholder || '')}"${options.type ? ` type="${esc(options.type)}"` : ''}/></div><div class="modal-foot"><button class="btn" data-input-cancel type="button">${esc(isEnglish ? 'Cancel' : '取消')}</button><button class="btn primary" data-input-ok type="button">${esc(options.confirmLabel || (isEnglish ? 'Save' : '确定'))}</button></div>`,
      );
      const field = $(`#${inputId}`, modal);
      modalDismiss = () => {
        if (settled) return;
        settled = true;
        resolve(null);
      };
      $('[data-input-cancel]', modal).addEventListener('click', () => settle(null));
      $('[data-input-ok]', modal).addEventListener('click', () => settle(field.value));
      field.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); settle(field.value); }
      });
    });
  }
  function modalShell(title, subtitle, body, wide = false) {
    if (!$('#modal-root .modal')) modalTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const titleId = `modal-title-${++modalSequence}`;
    $('#modal-root').innerHTML = `<div class="modal-backdrop"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="${titleId}" tabindex="-1"><button class="modal-close" type="button" aria-label="${esc(t('modal.close'))}">×</button><h3 id="${titleId}">${title}</h3>${subtitle ? `<p class="modal-sub">${subtitle}</p>` : ''}${body}</div></div>`;
    const backdrop = $('.modal-backdrop');
    const modal = $('.modal');
    backdrop.addEventListener('click', (event) => { if (event.target === event.currentTarget) closeModal(); });
    $('.modal-close', modal).addEventListener('click', closeModal);
    modal.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') { event.preventDefault(); closeModal(); return; }
      if (event.key !== 'Tab') return;
      const focusable = $$('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])', modal).filter((el) => el.offsetParent !== null);
      if (!focusable.length) { event.preventDefault(); modal.focus(); return; }
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    document.body.classList.add('modal-open');
    // Modal markup is created after the page-level language pass. Reapply the
    // dynamic copy pass here so every newly opened modal follows the active language.
    applyStaticCopy();
    setTimeout(() => {
      const first = $$('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])', modal).find((el) => el !== $('.modal-close', modal) && el.offsetParent !== null);
      (first || modal).focus();
    }, 0);
    return modal;
  }
  function openCommandPalette() {
    const modal = modalShell(localizedText('搜索与跳转', 'Search & jump'), localizedText('搜索项目、页面或动作', 'Search projects, pages, or actions'), `
      <div class="cmd-palette-search"><input id="cmd-input" type="search" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="cmd-results" aria-label="${esc(localizedText('搜索项目、页面或动作', 'Search projects, pages, or actions'))}" placeholder="${esc(localizedText('输入项目名、页面或动作…', 'Type a project, page, or action…'))}"/></div>
      <div id="cmd-results" class="cmd-results" role="listbox" aria-label="${esc(localizedText('搜索结果', 'Search results'))}"></div>
      <div class="cmd-foot"><span><kbd>↑</kbd><kbd>↓</kbd>${esc(localizedText('选择', 'Select'))}</span><span><kbd>Enter</kbd>${esc(localizedText('打开', 'Open'))}</span><span><kbd>Esc</kbd>${esc(localizedText('关闭', 'Close'))}</span></div>`);
    modal.id = 'cmd-palette';
    const input = $('#cmd-input', modal);
    const results = $('#cmd-results', modal);
    const pages = [
      ['dashboard', localizedText('测试首页', 'Home'), localizedText('今日待办与项目概览', 'Today and overview')],
      ['board', localizedText('项目看板', 'Board'), localizedText('拖拽调整阶段', 'Move projects between stages')],
      ['calendar', localizedText('日历排期', 'Calendar'), localizedText('日程与里程碑', 'Schedules and milestones')],
      ['skills', localizedText('QA Skills 管理', 'QA Skills manager'), localizedText('技能目录与安装', 'Skill catalog and install')],
    ];
    const actions = [
      ['new', localizedText('新建', 'New'), localizedText('项目或迭代', 'Project or iteration')],
      ['settings', localizedText('设置与语言', 'Settings and language'), localizedText('外观、语言与技能管理', 'Appearance, language, skills')],
    ];
    const allProjects = [...state.cards.values()].sort((a, b) => String(b.lastActivityAt || '').localeCompare(String(a.lastActivityAt || '')));
    const paint = () => {
      const q = (input.value || '').trim().toLowerCase();
      const pageRows = pages.filter(([, title]) => !q || title.toLowerCase().includes(q)).map(([view, title, sub]) => `<button class="cmd-row" type="button" role="option" aria-selected="false" data-cmd-view="${view}"><span>${esc(title)}</span><small>${esc(sub)}</small></button>`);
      const actionRows = actions.filter(([, title]) => !q || title.toLowerCase().includes(q)).map(([action, title, sub]) => `<button class="cmd-row" type="button" role="option" aria-selected="false" data-cmd-action="${action}"><span>${esc(title)}</span><small>${esc(sub || localizedText('动作', 'Action'))}</small></button>`);
      const projectRows = allProjects.filter((p) => !q || `${p.title} ${p.projectKey}`.toLowerCase().includes(q)).slice(0, 8).map((p) => `<button class="cmd-row" type="button" role="option" aria-selected="false" data-cmd-project="${esc(p.id)}"><span>${esc(p.title)}</span><small>${esc(p.projectKey || '')} · ${esc(columnOf(p)?.title || p.status)}</small></button>`);
      const sections = [];
      if (pageRows.length) sections.push(`<div class="cmd-group"><b>${esc(localizedText('页面', 'Pages'))}</b>${pageRows.join('')}</div>`);
      if (actionRows.length) sections.push(`<div class="cmd-group"><b>${esc(localizedText('动作', 'Actions'))}</b>${actionRows.join('')}</div>`);
      if (projectRows.length) sections.push(`<div class="cmd-group"><b>${esc(localizedText('项目', 'Projects'))}</b>${projectRows.join('')}</div>`);
      results.innerHTML = sections.join('') || `<div class="cmd-empty">${esc(localizedText('没有匹配结果', 'No matches'))}</div>`;
      $$('[data-cmd-view]', results).forEach((button) => button.addEventListener('click', () => { closeModal(); switchView(button.dataset.cmdView); }));
      $$('[data-cmd-action]', results).forEach((button) => button.addEventListener('click', () => {
        const action = button.dataset.cmdAction; closeModal();
        if (action === 'new') openNewProject('project');
        else openSettings();
      }));
      $$('[data-cmd-project]', results).forEach((button) => button.addEventListener('click', () => { closeModal(); openProjectDetail(button.dataset.cmdProject, state.view); }));
    };
    let activeIndex = 0;
    const rows = () => $$('.cmd-row', results);
    const highlight = () => {
      const items = rows();
      items.forEach((row, index) => {
        row.id = `cmd-option-${index}`;
        row.classList.toggle('cmd-active', index === activeIndex);
        row.setAttribute('aria-selected', String(index === activeIndex));
      });
      if (items[activeIndex]) input.setAttribute('aria-activedescendant', items[activeIndex].id);
      else input.removeAttribute('aria-activedescendant');
      items[activeIndex]?.scrollIntoView({ block: 'nearest' });
    };
    input.addEventListener('input', () => { activeIndex = 0; paint(); highlight(); });
    input.addEventListener('keydown', (event) => {
      const items = rows();
      if (!items.length) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        activeIndex = (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        highlight();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        (items[activeIndex] || items[0]).click();
      }
    });
    paint();
    highlight();
    setTimeout(() => input.focus(), 30);
  }
  async function openActionDesk() {
    state.actionDeskFilter = 'all';
    const modal = modalShell(t('action.deskTitle'), t('action.deskSub'), `
      <div class="action-desk-tools"><div class="triage-filter" role="tablist" aria-label="行动台筛选"><button class="active" data-action-desk-filter="all" type="button" role="tab" aria-selected="true">${esc(t('action.deskFilterAll'))}</button><button data-action-desk-filter="action" type="button" role="tab" aria-selected="false">${esc(t('action.deskFilterAction'))}</button><button data-action-desk-filter="monitor" type="button" role="tab" aria-selected="false">${esc(t('action.deskFilterMonitor'))}</button></div><span id="action-desk-count" class="action-desk-count"></span></div>
      <div id="action-desk-list" class="action-desk-list"></div>`, true);
    modal.id = 'action-desk-modal';
    bindTablistKeys($('.action-desk-tools .triage-filter', modal), '[data-action-desk-filter]');
    const visibleQueue = () => state.actionQueue.filter((item) => state.actionDeskFilter === 'all' || (state.actionDeskFilter === 'action' ? item.actionRequired : !item.actionRequired));
    const render = () => {
      const list = $('#action-desk-list', modal);
      if (!list) return;
      setTabSelection(modal, '[data-action-desk-filter]', 'actionDeskFilter', state.actionDeskFilter);
      const queue = visibleQueue();
      const count = $('#action-desk-count', modal); if (count) count.textContent = `${queue.length} ${localizedText('项', 'items')}`;
      if (!state.actionQueueLoaded) {
        list.innerHTML = state.actionQueueError
          ? emptyHtml(t('action.queueUnavailable'))
          : `<div class="action-queue-error" role="status">${esc(t('action.queueLoading'))}</div>`;
      } else {
        const emptyKey = state.actionDeskFilter === 'action' ? 'action.deskEmptyAction' : state.actionDeskFilter === 'monitor' ? 'action.deskEmptyMonitor' : 'action.empty';
        list.innerHTML = queue.length ? queue.map((item) => actionItemMarkup(item)).join('') : emptyHtml(t(emptyKey));
      }
      $$('.action-item', list).forEach((el) => el.addEventListener('click', () => {
        const item = state.actionQueue.find((entry) => entry.id === el.dataset.actionId);
        closeModal();
        openActionItem(item);
      }));
    };
    $$('[data-action-desk-filter]', modal).forEach((button) => button.addEventListener('click', () => { state.actionDeskFilter = button.dataset.actionDeskFilter; render(); }));
    render();
    if (!state.actionQueueLoaded) {
      await refreshActionQueue({ render: false });
      if ($('#action-desk-modal') === modal) render();
    }
  }
  async function openDshCapabilities() {
    if (!state.activeProject) return toast('请先选择项目', 'err');
    if (!state.dshEmbedded) return toast('请从 DSH 侧边栏打开“质量工作台”后使用技能与命令', 'err');
    try {
      await initializeDshChat({ initialize: true });
      const modal = modalShell('DSH 技能与命令', `已绑定“${esc(state.activeProject.title)}”的独立 DSH 会话；点击能力即可插入输入框。`, `
        <div class="capability-toolbar"><div class="capability-tabs"><button class="active" data-cap-tab="skill" type="button">技能 ${state.dsh.skills.length}</button><button data-cap-tab="command" type="button">命令 ${state.dsh.commands.length}</button></div><input id="cap-search" class="capability-search" type="search" placeholder="搜索名称、用途或说明…"/></div>
        <div id="cap-list" class="capability-list"></div>
        <p class="capability-footnote">技能通过 DSH 原生会话运行，可继续调用 DSH 工具并按权限策略请求确认；命令直接作用于本项目会话。输入框中也可以直接键入“/”检索。</p>
        <div class="modal-foot"><button class="btn" id="cap-close" type="button">关闭</button></div>`, true);
      modal.classList.add('capability-modal');
      let tab = 'skill';
      const render = () => {
        const query = $('#cap-search', modal).value.trim().toLowerCase();
        const source = tab === 'skill' ? state.dsh.skills : state.dsh.commands;
        const rows = source.filter((item) => !query || item.name.toLowerCase().includes(query) || item.description?.toLowerCase().includes(query) || item.whenToUse?.toLowerCase().includes(query));
        $('#cap-list', modal).innerHTML = rows.map((item) => `<button class="capability-row" data-pick-cap="${esc(item.name)}" type="button"><code>/${esc(item.name)}</code><span>${esc(item.whenToUse || item.description || item.input?.hint || '无说明')}</span><em>${tab === 'skill' ? (item.modelInvocable === false ? '仅手动' : 'DSH 技能') : (item.input?.hint || 'DSH 命令')}</em></button>`).join('') || emptyHtml('没有匹配的能力');
        $$('[data-pick-cap]', modal).forEach((button) => button.addEventListener('click', () => { chooseCapability(button.dataset.pickCap); closeModal(); }));
      };
      $$('[data-cap-tab]', modal).forEach((button) => button.addEventListener('click', () => { tab = button.dataset.capTab; $$('[data-cap-tab]', modal).forEach((el) => el.classList.toggle('active', el === button)); render(); }));
      $('#cap-search', modal).addEventListener('input', render);
      $('#cap-close', modal).addEventListener('click', closeModal);
      render();
      setTimeout(() => $('#cap-search', modal).focus(), 30);
    } catch (error) { toast(error.message, 'err'); }
  }
  function openScheduleModal(date = state.selectedDate, preferredProjectId = '') {
    const projects = sortedCards().filter((card) => card.status !== 'closed');
    if (!projects.length) { toast('请先创建一个测试项目或迭代', 'err'); return; }
    const requestedProjectId = preferredProjectId || state.activeProjectId;
    const selectedProjectId = projects.some((card) => card.id === requestedProjectId) ? requestedProjectId : projects[0].id;
    const projectOptions = projects.map((card) => `<option value="${card.id}" ${card.id === selectedProjectId ? 'selected' : ''}>${esc(card.title)}</option>`).join('');
    const modal = modalShell('新建日程', '关联到具体项目，保存后会同步显示在首页提醒和项目档案中。', `
      <div class="schedule-type-switch"><button class="active" data-schedule-type="event" type="button">工作日程</button><button data-schedule-type="milestone" type="button">里程碑 / 截止日</button></div>
      <div class="modal-grid schedule-form">
        <div class="field span-2"><label>关联项目 *</label><select id="sc-case">${projectOptions}</select></div>
        <div class="field span-2"><label>事项名称 *</label><input id="sc-title" placeholder="如：用例评审会、版本发布"/></div>
        <div class="field"><label>日期 *</label><input id="sc-date" type="date" value="${esc(date)}"/></div>
        <div class="field"><label>类型</label><select id="sc-kind"></select></div>
        <div class="field span-2"><label id="sc-note-label">备注</label><textarea id="sc-note" rows="3" placeholder="地点、参加人、准备事项等"></textarea></div>
      </div>
      <div class="modal-foot"><button class="btn" id="sc-cancel" type="button">取消</button><button class="btn primary" id="sc-ok" type="button">保存日程</button></div>`);
    let type = 'event';
    const renderKinds = () => {
      const source = type === 'milestone' ? (currentLang() === 'en' ? MS_KIND_EN : MS_KIND_CN) : (currentLang() === 'en' ? EVENT_KIND_EN : EVENT_KIND_CN);
      $('#sc-kind', modal).innerHTML = Object.entries(source).map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
      $('#sc-note-label', modal).textContent = type === 'milestone' ? '依据 / 计算说明' : '备注';
      $('#sc-note', modal).placeholder = type === 'milestone' ? '如：发布排期、评审范围' : '地点、参加人、准备事项等';
      $('#sc-ok', modal).textContent = type === 'milestone' ? '保存里程碑' : '保存日程';
      applyStaticCopy();
    };
    renderKinds();
    $$('[data-schedule-type]', modal).forEach((button) => button.addEventListener('click', () => {
      type = button.dataset.scheduleType;
      $$('[data-schedule-type]', modal).forEach((el) => el.classList.toggle('active', el === button));
      renderKinds();
    }));
    $('#sc-cancel', modal).addEventListener('click', closeModal);
    $('#sc-ok', modal).addEventListener('click', async () => {
      const title = $('#sc-title', modal).value.trim();
      const pickedDate = $('#sc-date', modal).value;
      if (!title || !pickedDate) return toast('请填写事项名称和日期', 'err');
      try {
        await api(`api/projects/${$('#sc-case', modal).value}/schedule`, { method: 'POST', body: { type, title, date: pickedDate, kind: $('#sc-kind', modal).value, note: $('#sc-note', modal).value.trim() } });
        state.selectedDate = pickedDate;
        const picked = new Date(pickedDate + 'T00:00:00');
        state.calendarCursor = new Date(picked.getFullYear(), picked.getMonth(), 1);
        closeModal();
        await refreshBoard(false);
        toast(type === 'milestone' ? '里程碑已登记' : '日程已添加', 'ok');
      } catch (error) { toast(error.message, 'err'); }
    });
    setTimeout(() => $('#sc-title', modal).focus(), 30);
  }
  function openNewProject(initialKind = 'project') {
    const L = localizedText;
    const startKind = initialKind === true || initialKind === 'iteration' ? 'iteration' : 'project';
    const modal = modalShell(
      startKind === 'iteration' ? L('新建测试迭代', 'New test iteration') : L('新建测试项目', 'New test project'),
      L('创建独立项目空间或挂靠迭代，并按需启用 DSH 全流程辅助。', 'Create a standalone project or an iteration, with optional DSH assistance.'),
      `
      <div class="form-modal-body">
        <div class="create-kind-switch" role="tablist" aria-label="${L('创建类型', 'Create type')}">
          <button class="${startKind === 'project' ? 'active' : ''}" data-create-kind="project" type="button" role="tab" aria-selected="${startKind === 'project'}">${L('测试项目', 'Test project')}</button>
          <button class="${startKind === 'iteration' ? 'active' : ''}" data-create-kind="iteration" type="button" role="tab" aria-selected="${startKind === 'iteration'}">${L('测试迭代', 'Test iteration')}</button>
        </div>
        <div class="modal-grid"><div class="field span-2"><label id="nc-title-label" for="nc-title">${L('项目名称 *', 'Project name *')}</label><input id="nc-title" placeholder="${L('如：电商中台订单服务测试项目', 'e.g. Order service test project')}"/></div>
        <div class="field"><label id="nc-number-label" for="nc-number">${L('项目编号', 'Project key')}</label><input id="nc-number" placeholder="PRJ-2026-001"/></div>
        <div class="field"><label for="nc-product">${L('被测产品', 'Product under test')}</label><input id="nc-product" placeholder="${L('如 电商中台 · 订单域', 'e.g. Commerce platform · Orders')}"/></div>
        <div class="field span-2"><label for="nc-owner">${L('测试负责人', 'Test owner')}</label><input id="nc-owner" placeholder="${L('如 张测试', 'e.g. Alex Tester')}"/></div>
        <div class="field span-2"><label>${L('成员', 'Members')}</label><div id="nc-members" class="member-editor"></div><button class="text-btn member-add" id="nc-add-member" type="button">＋ ${L('添加成员', 'Add member')}</button></div><div class="field span-2"><label for="nc-summary">${L('项目摘要 / 测试范围', 'Project summary / test scope')}</label><textarea id="nc-summary" rows="3" placeholder="${L('测试范围、重点链路、风险…', 'Scope, critical paths, risks…')}"></textarea></div></div>
        <div class="field"><label>${L('DSH 辅助模式', 'DSH assistance mode')}</label><div class="mode-options"><button class="mode-option active" data-mode="full" type="button"><b>${L('全流程辅助', 'Full assistance')}</b><span>${L('主动提取、登记并提醒', 'Extract, record and remind')}</span></button><button class="mode-option" data-mode="manual" type="button"><b>${L('按需协作', 'On demand')}</b><span>${L('明确要求时才执行', 'Act only when asked')}</span></button></div></div>
        <label class="switch-row"><span class="switch-copy"><b>${L('自动提取测试要素', 'Auto-extract test facts')}</b><span>${L('从对话识别需求、用例、缺陷、里程碑与日程', 'Find requirements, cases, defects, milestones and schedule items in chat')}</span></span><input id="nc-extract" type="checkbox" checked/></label>
        <label class="switch-row"><span class="switch-copy"><b>${L('全流程提醒', 'Workflow reminders')}</b><span>${L('在首页提示临期、逾期与待审批事项', 'Show due, overdue and pending approvals on the home page')}</span></span><input id="nc-reminders" type="checkbox" checked/></label>
        <label class="switch-row"><span class="switch-copy"><b>${L('创建本地项目文件夹', 'Create local project folder')}</b><span>${L('自动生成需求、计划、用例、数据、执行、缺陷、报告和归档目录', 'Create folders for requirements, plans, cases, data, runs, defects, reports and archive')}</span></span><input id="nc-workspace" type="checkbox" checked/></label>
      </div><div class="form-scroll-hint">${L('向下滚动查看提醒与文件夹设置', 'Scroll for reminders and workspace options')}</div><div class="modal-foot"><button class="btn" id="nc-cancel" type="button">${L('取消', 'Cancel')}</button><button class="btn primary" id="nc-ok" type="button">${L('创建项目', 'Create project')}</button></div>`, true);
    modal.id = 'new-project-modal';
    modal.classList.add('form-modal');
    const formBody = $('.form-modal-body', modal);
    const scrollHint = $('.form-scroll-hint', modal);
    const syncScrollHint = () => {
      if (!formBody || !scrollHint) return;
      const remaining = formBody.scrollHeight - formBody.clientHeight;
      scrollHint.classList.toggle('hidden', remaining <= 4 || formBody.scrollTop >= remaining - 4);
    };
    formBody?.addEventListener('scroll', syncScrollHint, { passive: true });
    requestAnimationFrame(syncScrollHint);
    const addMemberRow = (name = '', role = 'qa') => {
      const rows = $('#nc-members', modal);
      const row = document.createElement('div');
      row.className = 'member-row';
      row.innerHTML = `<input class="member-name" type="text" aria-label="${esc(L('成员姓名', 'Member name'))}" placeholder="${esc(L('姓名', 'Name'))}" value="${esc(name)}"/><select class="member-role" aria-label="${esc(L('成员角色', 'Member role'))}">${Object.entries(ROLE_CN).map(([value, label]) => `<option value="${value}" ${value === role ? 'selected' : ''}>${esc(currentLang() === 'en' ? ROLE_EN_LABEL[value] : label)}</option>`).join('')}</select><button class="icon-btn member-remove" type="button" aria-label="${esc(L('移除成员', 'Remove member'))}">×</button>`;
      $('.member-remove', row).addEventListener('click', () => row.remove());
      rows.append(row);
    };
    $('#nc-add-member', modal).addEventListener('click', () => addMemberRow());
    addMemberRow();
    let mode = 'full';
    let kind = startKind;
    const applyKind = () => {
      const iteration = kind === 'iteration';
      $('h3', modal).textContent = iteration ? L('新建测试迭代', 'New test iteration') : L('新建测试项目', 'New test project');
      $('#nc-title-label', modal).textContent = iteration ? L('迭代名称 *', 'Iteration name *') : L('项目名称 *', 'Project name *');
      $('#nc-number-label', modal).textContent = iteration ? L('迭代编号', 'Iteration key') : L('项目编号', 'Project key');
      $('#nc-title', modal).placeholder = iteration ? L('如：订单域 3 月迭代（v1.2.0）', 'e.g. Orders March iteration (v1.2.0)') : L('如：电商中台订单服务测试项目', 'e.g. Order service test project');
      $('#nc-number', modal).placeholder = iteration ? 'ITER-2026-03' : 'PRJ-2026-001';
      $('#nc-ok', modal).textContent = iteration ? L('创建迭代', 'Create iteration') : L('创建项目', 'Create project');
      setTabSelection(modal, '[data-create-kind]', 'createKind', kind);
    };
    applyKind();
    bindTablistKeys($('.create-kind-switch', modal), '[data-create-kind]');
    $$('[data-create-kind]', modal).forEach((button) => button.addEventListener('click', () => { kind = button.dataset.createKind; applyKind(); }));
    $$('.mode-option', modal).forEach((button) => button.addEventListener('click', () => { mode = button.dataset.mode; $$('.mode-option', modal).forEach((el) => el.classList.toggle('active', el === button)); }));
    $('#nc-cancel', modal).addEventListener('click', closeModal);
    $('#nc-ok', modal).addEventListener('click', async () => {
      const title = $('#nc-title', modal).value.trim();
      if (!title) return toast(L('请填写名称', 'Enter a name'), 'err');
      const members = $$('.member-row', $('#nc-members')).map((row) => ({ name: $('.member-name', row).value.trim(), role: $('.member-role', row).value })).filter((member) => member.name);
      try {
        const result = await api('api/projects', { method: 'POST', body: { title, kind, projectKey: $('#nc-number', modal).value.trim(), product: $('#nc-product', modal).value.trim(), owner: $('#nc-owner', modal).value.trim(), summary: $('#nc-summary', modal).value.trim(), members, assistant: { enabled: true, mode, autoExtract: $('#nc-extract', modal).checked, reminders: $('#nc-reminders', modal).checked ? 'all' : 'off' }, createWorkspace: $('#nc-workspace', modal).checked } });
        closeModal(); toast(kind === 'iteration' ? L('迭代已创建', 'Iteration created') : L('项目与文件夹已创建', 'Project and folder created'), 'ok'); await openProject(result.project.id);
      } catch (error) { toast(error.message, 'err'); }
    });
    setTimeout(() => $('#nc-title', modal).focus(), 30);
  }
  function openAssistantPolicy(p = state.activeProject) {
    if (!p) return;
    const assistant = { enabled: true, mode: 'full', autoExtract: true, reminders: 'all', ...(p.assistant || {}) };
    const modal = modalShell('DSH 辅助策略', `仅作用于“${p.title}”，随时可以关闭或切换。`, `
      <label class="switch-row"><span class="switch-copy"><b>启用本项目 DSH 辅助</b><span>关闭后仍可对话，但不会自动调用登记工具</span></span><input id="ap-enabled" type="checkbox" ${assistant.enabled !== false ? 'checked' : ''}/></label>
      <div class="field" style="margin-top:14px"><label>工作模式</label><div class="mode-options">${['full', 'manual'].map((mode) => `<button class="mode-option ${assistant.mode === mode ? 'active' : ''}" data-mode="${mode}" type="button"><b>${MODE_CN[mode]}</b><span>${MODE_DESC[mode]}</span></button>`).join('')}</div></div>
      <label class="switch-row"><span class="switch-copy"><b>自动提取测试要素</b><span>登记需求、用例、缺陷、里程碑、日程和报告</span></span><input id="ap-extract" type="checkbox" ${assistant.autoExtract !== false ? 'checked' : ''}/></label>
      <div class="field" style="margin-top:14px"><label>提醒策略</label><select id="ap-reminders"><option value="all">里程碑与流程提醒</option><option value="milestones">仅里程碑提醒</option><option value="off">关闭首页提醒</option></select></div>
      <div class="field-note" style="margin-top:12px">对话模型不在此处设置；工作台只使用本项目 DSH 会话的模型，可在对话顶部从 DSH 模型目录切换。</div>
      <div class="modal-foot"><button class="btn" id="ap-cancel" type="button">取消</button><button class="btn primary" id="ap-save" type="button">保存策略</button></div>`);
    let mode = assistant.mode;
    $('#ap-reminders', modal).value = assistant.reminders || 'all';
    $$('.mode-option', modal).forEach((button) => button.addEventListener('click', () => { mode = button.dataset.mode; $$('.mode-option', modal).forEach((el) => el.classList.toggle('active', el === button)); }));
    $('#ap-cancel', modal).addEventListener('click', closeModal);
    $('#ap-save', modal).addEventListener('click', async () => {
      try {
        await api(`api/projects/${p.id}`, { method: 'PATCH', body: { assistant: { enabled: $('#ap-enabled', modal).checked, mode, autoExtract: $('#ap-extract', modal).checked, reminders: $('#ap-reminders', modal).value } } });
        closeModal(); toast('DSH 辅助策略已保存', 'ok'); await loadChat(p.id, false);
      } catch (error) { toast(error.message, 'err'); }
    });
  }
  async function openWorkspace(projectId) {
    try { const result = await api(`api/projects/${projectId}/workspace/open`, { method: 'POST', body: {} }); toast(`已打开：${result.path.split('/').pop()}`, 'ok'); }
    catch (error) { toast(error.message, 'err'); }
  }
  async function createFreshDshSession(p) {
    if (!state.dshEmbedded) throw new Error('请从 DSH 侧边栏打开“质量工作台”');
    if (!p.workspacePath) {
      const workspace = await api(`api/projects/${p.id}/workspace`, { method: 'POST', body: {} });
      p.workspacePath = workspace.path;
    }
    const qaPreset = await getQaPreset();
    const created = await dshRpc('session/create', { request: { cwd: p.workspacePath, agentPreset: qaPreset.id } });
    await dshRpc('session/rename', { request: { sessionId: created.sessionId, title: `质量｜${p.title}` } }).catch(() => {});
    const archivedSessionIds = Array.isArray(p.dshSessionHistory) ? [...p.dshSessionHistory] : [];
    if (p.dshSessionId && !archivedSessionIds.includes(p.dshSessionId)) archivedSessionIds.push(p.dshSessionId);
    await api(`api/projects/${p.id}`, { method: 'PATCH', body: { dshSessionId: created.sessionId, dshSessionHistory: archivedSessionIds } });
    p.dshSessionId = created.sessionId;
    p.dshSessionHistory = archivedSessionIds;
    if (state.activeProjectId === p.id) state.dsh = { projectId: p.id, sessionId: '', historySessionIds: [], skills: [], commands: [], models: null, qaPreset, busy: false, turnToken: state.dsh.turnToken + 1, attachments: state.dsh.attachments || [], attachmentProjectId: p.id };
    return created.sessionId;
  }
  function openSettings() {
    const info = state.appInfo || DEFAULT_APP_INFO;
    const outdated = Boolean(info.isOutdated) || compareVersions(info.currentVersion, info.latestVersion) < 0;
    const websiteUrl = currentLang() === 'en' ? info.websiteEnUrl : info.websiteZhUrl;
    const theme = readThemePreference();
    const presetStatus = state.dshEmbedded ? t('settings.presetInstalled') : t('settings.presetPluginOnly');
    const modal = modalShell(t('settings.title'), t('settings.sub'), `
      <section class="settings-section settings-language" aria-labelledby="settings-language-title">
        <div class="settings-section-head"><div><h4 id="settings-language-title">${esc(t('settings.language'))}</h4><p>${esc(t('settings.languageTip'))}</p></div><div class="language-picker" role="group" aria-label="${esc(t('settings.language'))}"><button class="language-option ${currentLang() === 'zh' ? 'active' : ''}" data-settings-lang="zh" aria-pressed="${currentLang() === 'zh'}" type="button">中文</button><button class="language-option ${currentLang() === 'en' ? 'active' : ''}" data-settings-lang="en" aria-pressed="${currentLang() === 'en'}" type="button">English</button></div></div>
      </section>
      <section class="settings-section settings-appearance" aria-labelledby="settings-appearance-title">
        <div class="settings-section-head"><div><h4 id="settings-appearance-title">${esc(t('settings.appearance'))}</h4><p>${esc(t('settings.appearanceTip'))}</p></div></div>
        <p class="settings-inline-note">${esc(localizedText('主题只改变外观，不改变项目数据、DSH 模型、技能或测试模式。', 'Themes change appearance only; project data, DSH models, skills, and test mode stay the same.'))}</p>
        <div class="theme-options" role="radiogroup" aria-label="${esc(t('settings.appearance'))}">
          <button class="theme-option ${theme === 'light' ? 'active' : ''}" id="st-theme-light" data-theme-option="light" role="radio" aria-checked="${theme === 'light'}" type="button"><span class="theme-option-icon" aria-hidden="true"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg></span><strong>${esc(t('settings.themeLight'))}</strong><small>${esc(t('settings.themeLightTip'))}</small></button>
          <button class="theme-option ${theme === 'dark' ? 'active' : ''}" id="st-theme-dark" data-theme-option="dark" role="radio" aria-checked="${theme === 'dark'}" type="button"><span class="theme-option-icon" aria-hidden="true"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.5 14.3A8.5 8.5 0 0 1 9.7 3.5a8.5 8.5 0 1 0 10.8 10.8Z"/></svg></span><strong>${esc(t('settings.themeDark'))}</strong><small>${esc(t('settings.themeDarkTip'))}</small></button>
          <button class="theme-option ${theme === 'system' ? 'active' : ''}" id="st-theme-system" data-theme-option="system" role="radio" aria-checked="${theme === 'system'}" type="button"><span class="theme-option-icon" aria-hidden="true"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg></span><strong>${esc(t('settings.themeSystem'))}</strong><small>${esc(t('settings.themeSystemTip'))}</small></button>
        </div>
      </section>
      <section class="settings-section" aria-labelledby="settings-presets-title">
        <div class="settings-section-head"><div><h4 id="settings-presets-title">${esc(t('settings.presets'))}</h4><p>${esc(t('settings.presetsTip'))}</p></div></div>
        <dl class="about-grid preset-grid">
          <div class="about-item" id="st-qa-preset"><dt>${esc(t('settings.qaPreset'))}</dt><dd><code>qa</code><span class="about-status">${esc(presetStatus)}</span></dd><p class="field-note">${esc(t('settings.qaPresetTip'))}</p></div>
          <div class="about-item" id="st-quality-control"><dt>${esc(t('settings.qualityControlPreset'))}</dt><dd><code>quality-control</code><span class="about-status">${esc(presetStatus)}</span></dd><p class="field-note">${esc(t('settings.qualityControlPresetTip'))}</p></div>
        </dl>
      </section>
      <section class="settings-section about-section" aria-labelledby="settings-about-title">
        <div class="settings-section-head"><div><h4 id="settings-about-title">${esc(t('settings.about'))}</h4><p>${esc(t('settings.aboutTip'))}</p></div></div>
        <dl class="about-grid">
          <div class="about-item"><dt>${esc(t('settings.currentVersion'))}</dt><dd><code>v${esc(info.currentVersion)}</code><span class="about-status ${outdated ? 'outdated' : ''}">${esc(outdated ? t('settings.outdated') : t('settings.current'))}</span></dd></div>
          ${outdated ? `<div class="about-item"><dt>${esc(t('settings.latestVersion'))}</dt><dd><code>v${esc(info.latestVersion)}</code><span class="about-status latest">${esc(t('settings.latest'))}</span></dd></div>` : ''}
          <div class="about-item"><dt>${esc(t('settings.compatibleDsh'))}</dt><dd><code>${esc(info.dshVersion)}</code></dd></div>
          <div class="about-item"><dt>${esc(t('settings.repository'))}</dt><dd><a href="${esc(info.repositoryUrl)}" target="_blank" rel="noreferrer">github.com/naodeng/dsh-qa</a></dd></div>
          <div class="about-item about-item-wide"><dt>${esc(t('settings.website'))}</dt><dd><a href="${esc(websiteUrl)}" target="_blank" rel="noreferrer">${esc(websiteUrl)}</a></dd></div>
        </dl>
      </section>
      <div class="modal-foot"><button class="btn" id="st-full" type="button">${esc(t('settings.full'))}</button><button class="btn primary" id="st-close" type="button">${esc(t('settings.done'))}</button></div>`, true);
    modal.id = 'settings-modal';
    if (state.settingsFull) { modal.classList.add('settings-full'); $('#st-full', modal).textContent = t('settings.window'); modal.scrollTop = 0; }
    $$('[data-settings-lang]', modal).forEach((button) => button.addEventListener('click', () => {
      const next = button.dataset.settingsLang;
      if (next === currentLang()) return;
      setLang(next);
      applyLang();
      openSettings();
    }));
    $$('[data-theme-option]', modal).forEach((button) => button.addEventListener('click', () => {
      const next = setThemePreference(button.dataset.themeOption);
      $$('[data-theme-option]', modal).forEach((option) => {
        const active = option.dataset.themeOption === next;
        option.classList.toggle('active', active);
        option.setAttribute('aria-checked', String(active));
      });
    }));
    $('#st-close', modal).addEventListener('click', closeModal);
    $('#st-full', modal).addEventListener('click', () => {
      const full = modal.classList.toggle('settings-full');
      state.settingsFull = full;
      $('#st-full', modal).textContent = full ? t('settings.window') : t('settings.full');
      modal.scrollTop = 0;
    });
  }
  function renderReleasePage(modal = $('#release-modal')) {
    if (!modal) return;
    const releases = [...(state.appInfo?.releases || [])];
    const totalPages = Math.max(1, Math.ceil(releases.length / RELEASE_PAGE_SIZE));
    state.releasePage = clamp(state.releasePage, 1, totalPages);
    const start = (state.releasePage - 1) * RELEASE_PAGE_SIZE;
    const page = releases.slice(start, start + RELEASE_PAGE_SIZE);
    const list = $('#release-list', modal);
    if (!list) return;
    list.innerHTML = page.length ? page.map((release) => {
      const summary = localizedReleaseSummary(release);
      return `<article class="release-row"><div class="release-row-head"><strong class="release-version">v${esc(release.version)}</strong><time class="release-date" datetime="${esc(release.date || '')}">${esc(releaseDate(release.date))}</time></div><p class="release-summary">${esc(summary || t('release.empty'))}</p>${release.detailUrl ? `<a class="release-link" href="${esc(release.detailUrl)}" target="_blank" rel="noreferrer">${esc(t('release.details'))} ↗</a>` : ''}</article>`;
    }).join('') : state.appInfoStatus === 'error'
      ? `<div id="release-error" class="release-empty release-error" role="alert"><p>${esc(t('release.error'))}</p><button id="release-retry" class="btn primary sm" type="button">${esc(t('release.retry'))}</button></div>`
      : `<div class="release-empty">${esc(state.appInfoStatus === 'empty' ? t('release.empty') : t('release.loading'))}</div>`;
    const pageLabel = $('#release-page-label', modal);
    if (pageLabel) pageLabel.textContent = t('release.page', { page: state.releasePage, total: totalPages });
    const previous = $('#release-prev', modal);
    const next = $('#release-next', modal);
    if (previous) previous.disabled = state.releasePage <= 1;
    if (next) next.disabled = state.releasePage >= totalPages;
    const retry = $('#release-retry', modal);
    if (retry) retry.addEventListener('click', async () => { await loadAppInfo(); if ($('#release-modal') === modal) renderReleasePage(modal); });
  }
  function localizedReleaseSummary(release) {
    const key = currentLang() === 'en' ? 'summaryEn' : 'summaryZh';
    return release?.[key] || t(currentLang() === 'en' ? 'release.missingEn' : 'release.missingZh');
  }
  async function openReleaseHistory() {
    markVersionSeen();
    state.releasePage = 1;
    const modal = modalShell(t('release.title'), t('release.sub'), `
      <div id="release-list" class="release-list"><div class="release-empty">${esc(t('release.loading'))}</div></div>
      <div class="release-pagination"><button id="release-prev" class="btn" type="button">${esc(t('release.previous'))}</button><span id="release-page-label" aria-live="polite"></span><button id="release-next" class="btn" type="button">${esc(t('release.next'))}</button></div>
      <div class="modal-foot"><button class="btn primary" id="release-close" type="button">${esc(t('settings.done'))}</button></div>`, true);
    modal.id = 'release-modal';
    $('#release-prev', modal).addEventListener('click', () => { state.releasePage -= 1; renderReleasePage(modal); });
    $('#release-next', modal).addEventListener('click', () => { state.releasePage += 1; renderReleasePage(modal); });
    $('#release-close', modal).addEventListener('click', closeModal);
    renderReleasePage(modal);
    if (state.appInfoStatus === 'idle' || state.appInfoStatus === 'loading') {
      await loadAppInfo();
      if ($('#release-modal') === modal) renderReleasePage(modal);
    }
  }

  // ---------- state updates and SSE ----------
  function updateCard(card) {
    state.cards.set(card.id, card);
    if ($('#board .col')) { appendCardEl(card); updateColCounts(); }
    renderRailCases(); renderCaseList(); renderDashboard();
    if (card.id === state.activeProjectId) { updateChatHead({ ...(state.activeProject || {}), ...card }); renderProjectRadar({ ...(state.activeProject || {}), ...card }); }
  }
  function removeCard(id) {
    state.cards.delete(id);
    $$(`.card[data-id="${id}"]`).forEach((el) => el.remove());
    if (state.activeProjectId === id) {
      state.activeProjectId = null;
      state.activeProject = null;
      state.dsh.turnToken += 1;
      state.dsh.busy = false;
      activeAttachmentUpload?.abort();
      state.dsh.attachments = [];
      state.dsh.attachmentProjectId = '';
      renderChatAttachments();
      updateChatHead(null);
      initializeDshChat({ initialize: false });
    }
    renderRailCases(); renderCaseList(); renderDashboard(); updateColCounts();
  }
  function scheduleActionQueueRefresh() {
    clearTimeout(state.actionQueueRefreshTimer);
    state.actionQueueRefreshTimer = setTimeout(() => { state.actionQueueRefreshTimer = null; refreshActionQueue(); }, 300);
  }
  async function refreshActionQueue({ render = true } = {}) {
    try {
      const queue = await api('api/action-queue?limit=50');
      state.actionQueue = Array.isArray(queue.items) ? queue.items : [];
      state.actionQueueLoaded = true;
      state.actionQueueError = false;
      if (render) renderDashboard();
      return queue;
    } catch (error) {
      state.actionQueueError = true;
      if (render) renderActionQueue();
      return null;
    }
  }
  function connectSSE() {
    state.sseReconnectTimer = null;
    const events = new EventSource('api/events');
    events.addEventListener('hello', () => { refreshBoard(false); });
    events.addEventListener('project.updated', (event) => {
      const update = JSON.parse(event.data);
      updateCard(update.project);
      refreshOpenProject(update.project?.id);
      scheduleRefresh();
    });
    events.addEventListener('project.created', (event) => { const card = JSON.parse(event.data).project; state.cards.set(card.id, card); renderRailCases(); renderCaseList(); renderDashboard(); scheduleRefresh(); });
    events.addEventListener('project.deleted', (event) => { removeCard(JSON.parse(event.data).projectId); scheduleRefresh(); });
    const qualityRefresh = (event) => {
      const update = JSON.parse(event.data);
      scheduleActionQueueRefresh();
      if (state.drawerProject?.id === update.projectId) refreshDrawer(update.projectId).catch(() => {});
      if (state.view === 'project-detail' && state.detailProjectId === update.projectId) refreshProjectDetail(update.projectId).catch(() => {});
    };
    events.addEventListener('quality.task.updated', qualityRefresh);
    events.addEventListener('quality.test-run.updated', qualityRefresh);
    events.addEventListener('quality.host-execution.updated', qualityRefresh);
    events.addEventListener('quality.evidence.updated', (event) => {
      const update = JSON.parse(event.data);
      scheduleActionQueueRefresh();
      const seen = state.evidenceRevisions.get(update.entityId) || 0;
      if (Number(update.revision || 0) <= seen) return;
      state.evidenceRevisions.set(update.entityId, Number(update.revision));
      if (state.drawerProject?.id === update.projectId) refreshDrawer(update.projectId).catch(() => {});
      if (state.view === 'project-detail' && state.detailProjectId === update.projectId) refreshProjectDetail(update.projectId).catch(() => {});
    });
    events.addEventListener('quality.gate.updated', (event) => {
      const update = JSON.parse(event.data);
      scheduleActionQueueRefresh();
      if (state.drawerProject?.id === update.projectId) refreshDrawer(update.projectId).catch(() => {});
      if (state.view === 'project-detail' && state.detailProjectId === update.projectId) refreshProjectDetail(update.projectId).catch(() => {});
    });
    events.addEventListener('feed', (event) => { state.feed.unshift(JSON.parse(event.data).entry); state.feed = state.feed.slice(0, 100); renderFeed(); renderDashboardFeed(); });
    events.addEventListener('stats', (event) => { state.stats = JSON.parse(event.data); renderMetrics(); });
    events.onerror = () => {
      events.close();
      if (!state.sseReconnectTimer) state.sseReconnectTimer = setTimeout(() => connectSSE(), 1500);
    };
  }
  async function refreshBoard(loadInitialProject = true) {
    try {
      const board = await api('api/board');
      state.columns = board.columns; state.cards = new Map(board.projects.map((card) => [card.id, card])); state.feed = board.feed; state.stats = board.stats; state.schedule = board.schedule || []; state.reminders = board.reminders || [];
      renderBoard(); renderRailCases(); renderCaseList(); renderDashboard(); renderFeed();
      applyStaticCopy();
      await refreshActionQueue();
      if (state.activeProjectId && !state.cards.has(state.activeProjectId)) { state.activeProjectId = null; state.activeProject = null; }
      if (loadInitialProject && !state.activeProjectId && state.cards.size) await loadChat(sortedCards()[0].id, false);
    } catch (error) { toast(error.message, 'err'); }
  }

  // ---------- bindings and init ----------
  function applyStaticCopy() {
    syncProjectDetailActions();
    const copy = {
      'service-status': ['DSH · 测试模式', 'DSH · Test Mode'],
      'today-label': ['', ''],
    };
    const text = {
      '.welcome-row > div:first-child > p:last-child': ['需要你关注的里程碑、排期和测试进展已经整理好了。', 'Milestones, schedules and test progress are ready for you.'],
      '#view-dashboard .attention-panel h2': ['需要你处理', 'Needs your attention'],
      '#view-dashboard .attention-panel p': ['按风险和截止时间排序的 QA 分诊队列', 'A QA triage queue sorted by risk and due date'],
      '#view-dashboard .case-overview-panel h2': ['在办项目', 'Active projects'],
      '#view-dashboard .case-overview-panel p': ['按最近活动排序，点击进入 DSH 测试空间', 'Sorted by recent activity. Click to open the DSH test space.'],
      '#view-dashboard .ai-control-panel h2': ['DSH 全流程辅助', 'DSH Full Assistance'],
      '#view-dashboard .ai-control-panel p': ['需求、用例、缺陷、里程碑与报告提醒都由你决定是否启用。', 'You decide which requirements, cases, defects, milestones and report reminders are enabled.'],
      '#view-dashboard .activity-panel h2': ['最近动态', 'Recent activity'],
      '#view-dashboard .activity-panel p': ['测试材料与 DSH 操作留痕', 'Test materials and DSH actions'],
      '#chat-head .chat-kicker': ['DSH 测试模式', 'DSH Test Mode'],
      '#context-panel .context-head b': ['项目雷达', 'Project radar'],
      '#context-panel .context-head span:not(.live-dot)': ['随对话实时更新', 'Updates live with the chat'],
      '.context-section-title': ['材料动态', 'Materials'],
      '#view-board .page-head h1': ['项目看板', 'Project kanban'],
      '#view-board .page-head p:last-of-type': ['拖动项目卡片调整阶段；门禁与最终发布仍由负责人确认。', 'Drag cards to change stages; gates and final release stay with the test owner.'],
      '#full-calendar-title': ['日历排期', 'Calendar'],
      '#view-calendar .page-head p:last-of-type': ['选中日期即可新增会议、发布、评审或里程碑截止日。', 'Select a date to add meetings, releases, reviews or milestone due dates.'],
    };
    for (const [selector, values] of Object.entries(text)) { const el = $(selector); if (el) el.textContent = currentLang() === 'en' ? values[1] : values[0]; }
    if ($('#chat-head-title') && !state.activeProject) {
      $('#chat-head-title').textContent = currentLang() === 'en' ? 'Select a project to start' : '选择一个项目开始';
    }
    if (currentLang() === 'en') {
      const replacements = new Map([
        ['请从 DSH 打开', 'Open from DSH'], ['请从 DSH 侧边栏打开', 'Open from the DSH sidebar'], ['正在连接 DSH 测试模式、模型与原生能力…', 'Connecting to DSH Test Mode, model and native capabilities…'], ['DSH 测试模式正在连接本项目的 DSH 测试模式会话…', 'DSH Test Mode is connecting to this project session…'], ['当前处于独立项目管理模式；对话、模型、技能与命令请从 DSH 侧边栏进入', 'Standalone project mode; open the DSH sidebar for chat, models, skills and commands'], ['当前是独立项目管理模式；对话、模型、技能与命令请从 DSH 侧边栏进入', 'Standalone project mode; open the DSH sidebar for chat, models, skills and commands'],
        ['描述需求或下一步测试任务，DSH 测试模式会按本项目策略协作…', 'Describe a requirement or next testing task; DSH Test Mode will follow this project policy…'], ['模型可能出错；严重级别、截止日期与发布动作请由测试负责人复核。', 'Models can make mistakes; the test owner should review severity, due dates and release actions.'], ['技能通过 DSH 原生会话运行，可继续调用 DSH 工具并按权限策略请求确认；命令直接作用于本项目会话。输入框中也可以直接键入“/”检索。', 'Skills run through the native DSH session and may request permission; commands act on this project session. Type “/” in the input to search.'],
        ['帮我梳理这份需求并设计测试用例', 'Help me break down this requirement and design test cases'], ['根据当前用例检查覆盖缺口', 'Check coverage gaps in the current test cases'], ['分析本项目缺陷并给出根因建议', 'Analyze project defects and suggest root causes'], ['整理下一步测试任务', 'Organize the next testing tasks'], ['梳理本Project测试范围并列出下一步', 'Outline this project’s test scope and list next steps'], ['/qa-testcase-generator 为需求生成测试用例', '/qa-testcase-generator Generate test cases from a requirement'], ['/qa-defect-analysis 分析缺陷并给根因建议', '/qa-defect-analysis Analyze defects and suggest root causes'], ['/plan 为本项目制定测试执行计划', '/plan Create a test execution plan for this project'], ['为需求生成测试用例', 'Generate test cases from a requirement'], ['分析缺陷并给根因建议', 'Analyze defects and suggest root causes'], ['为本项目制定测试执行计划', 'Create a test execution plan for this project'],
        ['全流程辅助', 'Full assistance'], ['调整辅助策略', 'Adjust assistance policy'], ['项目详情', 'Project details'], ['项目文件夹', 'Project folder'], ['技能与命令', 'Skills & commands'], ['材料动态', 'Materials'], ['项目雷达', 'Project radar'], ['随对话实时更新', 'Updates live with the chat'], ['测试模式', 'Test Mode'], ['正在读取…', 'Loading…'], ['正在读取 DSH 模型…', 'Loading DSH models…'],
        ['删除', 'Delete'], ['取消', 'Cancel'], ['保存', 'Save'], ['关闭', 'Close'], ['今天', 'Today'], ['立即添加', 'Add now'], ['新建日程', 'New schedule'], ['新建项目', 'New project'], ['新建迭代', 'New iteration'],
        ['DSH 技能与命令', 'DSH skills & commands'], ['已绑定', 'Bound to'], ['的独立 DSH 会话；点击能力即可插入输入框。', "'s standalone DSH session; click a capability to insert it into the input."], ['技能', 'Skills'], ['命令', 'Commands'], ['搜索名称、用途或说明…', 'Search names, use cases or descriptions…'], ['没有匹配的能力', 'No matching capabilities'], ['仅手动', 'Manual only'], ['DSH 技能', 'DSH skill'], ['DSH 命令', 'DSH command'], ['无说明', 'No description'],
        ['新建日程', 'New schedule'], ['关联到具体项目，保存后会同步显示在首页提醒和项目档案中。', 'Link it to a project; it will appear in reminders and the project profile after saving.'], ['工作日程', 'Work event'], ['里程碑 / 截止日', 'Milestone / due date'], ['关联项目 *', 'Project *'], ['事项名称 *', 'Item name *'], ['如：用例评审会、版本发布', 'e.g. test-case review, release'], ['日期 *', 'Date *'], ['类型', 'Type'], ['依据 / 计算说明', 'Basis / calculation note'], ['备注', 'Notes'], ['地点、参加人、准备事项等', 'Location, attendees, preparation notes'], ['如：发布排期、评审范围', 'e.g. release schedule, review scope'], ['保存日程', 'Save schedule'], ['保存里程碑', 'Save milestone'], ['请填写事项名称和日期', 'Please enter an item name and date'], ['里程碑已登记', 'Milestone recorded'], ['日程已添加', 'Schedule added'],
        ['创建独立项目空间，并按需启用 DSH 全流程辅助。', 'Create an independent project space and enable DSH assistance as needed.'], ['迭代挂靠在测试项目下，共享产品与负责人信息。', 'Attach the iteration to a test project and share its product and owner.'], ['迭代名称 *', 'Iteration name *'], ['项目名称 *', 'Project name *'], ['如：订单域 3 月迭代（v1.2.0）', 'e.g. Orders domain March iteration (v1.2.0)'], ['如：电商中台订单服务测试项目', 'e.g. E-commerce order service test project'], ['如 PRJ-2026-001', 'e.g. PRJ-2026-001'], ['如 电商中台 · 订单域', 'e.g. E-commerce platform · Orders'], ['如 张测试', 'e.g. Alex Chen'], ['成员（每行：姓名:角色）', 'Members (one name:role per line)'], ['项目摘要 / 测试范围', 'Project summary / test scope'], ['测试范围、重点链路、风险…', 'Scope, critical flows, risks…'], ['全流程辅助', 'Full assistance'], ['主动提取、登记并提醒', 'Proactively extract, record and remind'], ['按需协作', 'On demand'], ['明确要求时才执行', 'Act only when explicitly requested'], ['自动提取测试要素', 'Auto-extract test elements'], ['从对话识别需求、用例、缺陷、里程碑与日程', 'Identify requirements, cases, defects, milestones and schedules from chat'], ['全流程提醒', 'Full-process reminders'], ['在首页提示临期、逾期与待审批事项', 'Show upcoming, overdue and pending approval items on the dashboard'], ['创建本地项目文件夹', 'Create local project folder'], ['自动生成需求、计划、用例、数据、执行、缺陷、报告和归档目录', 'Generate requirement, plan, case, data, execution, defect, report and archive folders'], ['创建迭代', 'Create iteration'], ['创建项目', 'Create project'], ['请填写名称', 'Please enter a name'], ['项目与文件夹已创建', 'Project and folder created'],
        ['DSH 辅助策略', 'DSH assistance policy'], ['仅作用于', 'Applies only to'], ['，随时可以关闭或切换。', '; you can turn it off or switch it at any time.'], ['启用本项目 DSH 辅助', 'Enable DSH assistance for this project'], ['关闭后仍可对话，但不会自动调用登记工具', 'Chat remains available when off, but registration tools will not be called automatically'], ['工作模式', 'Work mode'], ['登记需求、用例、缺陷、里程碑、日程和报告', 'Record requirements, cases, defects, milestones, schedules and reports'], ['提醒策略', 'Reminder policy'], ['里程碑与流程提醒', 'Milestones and process reminders'], ['仅里程碑提醒', 'Milestones only'], ['关闭首页提醒', 'Disable dashboard reminders'], ['对话模型不在此处设置；工作台只使用本项目 DSH 会话的模型，可在对话顶部从 DSH 模型目录切换。', 'The chat model is not configured here; this workbench uses the model from the project DSH session, which you can switch from the DSH model menu above the chat.'], ['保存策略', 'Save policy'], ['DSH 辅助策略已保存', 'DSH assistance policy saved'],
        ['当前', 'Current'],
        ['项目详情', 'Project details'], ['项目文件夹', 'Project folder'], ['项目文件', 'Project files'], ['打开项目文件', 'Open project files'], ['创建项目文件', 'Create project files'], ['创建标准项目目录', 'Create standard project folder'], ['在 Finder 中打开', 'Open in Finder'],
        ['项目与迭代', 'Projects & iterations'], ['搜索项目', 'Search projects'], ['全部', 'All'], ['项目', 'Project'], ['迭代', 'Iteration'], ['项目概览', 'Project overview'], ['项目档案', 'Project profile'], ['项目基本信息', 'Project information'], ['对象类型', 'Object type'], ['项目编号', 'Project key'], ['被测产品', 'Product under test'], ['测试负责人', 'Test owner'], ['测试阶段', 'Test stage'], ['测试进度', 'Test progress'], ['测试用例', 'Test cases'], ['测试报告', 'Test reports'], ['缺陷', 'Defects'], ['需求范围', 'Requirements'], ['里程碑与日程', 'Milestones & schedule'], ['沟通纪要', 'Minutes'], ['知识沉淀', 'Knowledge'],
        ['DSH 协作策略', 'DSH assistance policy'], ['调整协作策略', 'Adjust assistance policy'], ['自动辅助已关闭', 'Auto assistance off'], ['已关闭', 'Closed'], ['已开启', 'On'], ['关闭', 'Off'], ['开启', 'On'], ['全流程辅助', 'Full assistance'], ['按需协作', 'On demand'], ['自动提取测试要素', 'Auto-extract test elements'], ['流程提醒', 'Flow reminders'], ['对话模式', 'Chat mode'], ['DSH 测试模式', 'DSH Test Mode'],
        ['暂无成员信息', 'No members'], ['暂无材料动态', 'No materials yet'], ['暂无阶段记录', 'No stage history'], ['暂无需求或测试范围。', 'No requirements or scope yet.'], ['暂无测试用例，告诉 AI 需求即可生成。', 'No test cases yet. Ask AI to generate them.'], ['暂无缺陷记录。', 'No defects yet.'], ['暂无里程碑', 'No milestones'], ['暂无日程', 'No schedule items'], ['暂无报告记录。', 'No reports yet.'], ['暂无内容', 'No content'], ['暂无测试知识沉淀。', 'No test knowledge yet.'], ['暂无会议或讨论纪要。', 'No meeting minutes yet.'], ['暂无待审批门禁。', 'No pending gates'],
        ['通过', 'Approve'], ['驳回', 'Reject'], ['已通过', 'Approved'], ['已驳回', 'Rejected'], ['待负责人审批', 'Pending owner approval'], ['已完成', 'Completed'], ['逾期', 'Overdue'], ['截止日', 'Due date'], ['依据', 'Basis'], ['验收', 'Acceptance'], ['覆盖用例', 'Covered cases'], ['风险', 'Risk'], ['步骤', 'Steps'], ['预期', 'Expected'], ['实际', 'Actual'], ['状态', 'Status'],
        ['新建 DSH 对话', 'New DSH chat'], ['删除项目记录', 'Delete project record'], ['保存项目信息', 'Save project info'], ['项目记录已删除，文件夹仍保留', 'Project record deleted; folder kept'], ['项目信息已保存', 'Project information saved'],
        // Cleanup for phrases affected by the broad fallback replacements above.
        ['新建测试Project', 'New test project'], ['创建独立Project空间，并按需启用 DSH Full assistance。', 'Create an independent project space and enable DSH assistance as needed.'], ['Project name *', 'Project name *'], ['对象Type', 'Object type'], ['测试Project', 'Test project'], ['Project编号', 'Project key'], ['创建本地Project folder', 'Create local project folder'],
        ['DSH 辅助模式', 'DSH assistance mode'], ['请在 DSH 中打开', 'Open in DSH'],
        ['请从 DSH 侧边栏打开“质量工作台”', 'Open the QA Workbench from the DSH sidebar'], ['Open from the DSH sidebar“质量工作台”', 'Open the QA Workbench from the DSH sidebar'], ['暂无Materials', 'No materials yet'], ['2026年8月', 'August 2026'], ['年', 'Year'], ['月', 'Month'], ['Done需求梳理与测试范围确认', 'Completed: requirement breakdown and test scope confirmation'],
        ['请从 DSH 打开', 'Open from DSH'], ['当前是独立项目管理模式；对话、模型、技能与命令请从 DSH 侧边栏进入', 'Standalone project mode; open the DSH sidebar for chat, models, skills and commands'], ['Defects修复 · 回归验证', 'Defect fixes · regression verification'], ['这一天还没有安排', 'Nothing scheduled for this day'], ['今', 'Today'],
        ['返回 DSH 主页面', 'Return to DSH home'], ['请从 DSH 中打开工作台', 'Open the workbench from DSH'], ['收起主导航', 'Collapse main navigation'], ['主导航', 'Main navigation'], ['收起Project栏', 'Collapse project list'], ['选择Current DSH 会话模型', 'Select the current DSH session model'], ['材料上传将在下一版接入', 'Material upload is coming in a future version'], ['上传材料（下一版接入）', 'Upload material (coming soon)'], ['输入任务；键入 / 可选择 DSH Skills或Commands…', 'Enter a task; type / to choose DSH skills or commands…'], ['发送', 'Send'], ['收起Project radar', 'Collapse project radar'], ['上个Month', 'Previous month'], ['下个Month', 'Next month'], ['选择Year份', 'Select year'], ['选择Month份', 'Select month'], ['跳转到具体日期', 'Jump to a date'], ['在 ', 'Add schedule on '], [' 新增日程', ''],
        ['在所选日期新增', 'Add to selected date'],
      ]);
      const replace = (value) => {
        const leading = value.match(/^\s*/)?.[0] || '';
        const trailing = value.match(/\s*$/)?.[0] || '';
        const content = value.slice(leading.length, value.length - trailing.length);
        if (!content) return value;
        const translated = replacements.get(content);
        return translated === undefined ? value : `${leading}${translated}${trailing}`;
      };
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((node) => {
        if (!node.nodeValue.trim() || node.parentElement?.closest('[data-user-content]')) return;
        node.nodeValue = replace(node.nodeValue);
      });
      $$('input, textarea, button, [aria-label], [title]').forEach((el) => {
        if (el.closest('[data-user-content]')) return;
        ['placeholder', 'title', 'aria-label'].forEach((attr) => { if (el.hasAttribute(attr)) el.setAttribute(attr, replace(el.getAttribute(attr))); });
      });
    }
    const attachmentAddLabel = currentLang() === 'en' ? 'Add attachments' : '添加附件';
    const attachmentInputLabel = currentLang() === 'en' ? 'Choose chat attachments' : '选择对话附件';
    if ($('#btn-attach')) $('#btn-attach').setAttribute('aria-label', attachmentAddLabel);
    if ($('#chat-file-input')) $('#chat-file-input').setAttribute('aria-label', attachmentInputLabel);
    $$('.msg-dsh-tag').forEach((tag) => { tag.textContent = currentLang() === 'en' ? 'Previous reply' : '历史回复'; });
    if ($('#service-status span')) {
      if (!state.dshEmbedded) $('#service-status span').textContent = t('service.standalone');
      else if (!$('#service-status').classList.contains('offline')) $('#service-status span').textContent = currentLang() === 'en' ? copy['service-status'][1] : copy['service-status'][0];
    }
    const ariaCopy = currentLang() === 'en'
      ? { prev: 'Previous month', today: 'Go to today', next: 'Next month', add: 'Add to selected date', close: 'Close project details', newProject: 'Create test project' }
      : { prev: '上个月', today: '回到今天', next: '下个月', add: '在所选日期新增', close: '关闭项目详情', newProject: '新建' };
    const navLabels = currentLang() === 'en'
      ? { dashboard: 'Dashboard', assistant: 'DSH Test Chat', board: 'Kanban', calendar: 'Calendar', skills: 'QA Skills' }
      : { dashboard: '测试首页', assistant: 'DSH 测试对话', board: '项目看板', calendar: '日历排期', skills: 'QA Skills' };
    $$('.nav-item').forEach((button) => { const text = navLabels[button.dataset.view]; if (text) { button.setAttribute('aria-label', text); button.setAttribute('title', text); } });
    const topbarChat = $('#btn-topbar-chat'); if (topbarChat) { topbarChat.setAttribute('aria-label', t('nav.chat')); topbarChat.title = t('nav.chat'); }
    const mobileChat = $('.mobile-nav-chat'); if (mobileChat) { mobileChat.setAttribute('aria-label', t('nav.chat')); }
    const mobileLabels = { cases: t('mobile.cases'), context: t('mobile.context') };
    [['#btn-mobile-cases', 'cases'], ['#btn-mobile-context', 'context']].forEach(([selector, key]) => { const button = $(selector); if (button) { button.setAttribute('aria-label', mobileLabels[key]); button.setAttribute('title', mobileLabels[key]); } });
    ['#cal-prev-mini', '#cal-prev'].forEach((selector) => { if ($(selector)) $(selector).setAttribute('aria-label', ariaCopy.prev); });
    ['#cal-today-mini', '#cal-today'].forEach((selector) => { if ($(selector)) $(selector).setAttribute('aria-label', ariaCopy.today); });
    ['#cal-next-mini', '#cal-next'].forEach((selector) => { if ($(selector)) $(selector).setAttribute('aria-label', ariaCopy.next); });
    if ($('#btn-add-selected')) $('#btn-add-selected').setAttribute('aria-label', ariaCopy.add);
    if ($('#btn-close-drawer')) $('#btn-close-drawer').setAttribute('aria-label', ariaCopy.close);
    if ($('#btn-new-case-side')) { $('#btn-new-case-side').setAttribute('aria-label', ariaCopy.newProject); $('#btn-new-case-side').title = ariaCopy.newProject; }
    if ($('#btn-topbar-new')) { $('#btn-topbar-new').setAttribute('aria-label', t('top.new')); $('#btn-topbar-new').title = t('top.new'); }
    if ($('#project-detail-more summary')) $('#project-detail-more summary').setAttribute('aria-label', t('detail.actionsMore'));
    if ($('#project-detail-tabs')) $('#project-detail-tabs').setAttribute('aria-label', t('detail.nav.aria'));
    document.title = currentLang() === 'en' ? 'QA · DSH QA Workbench' : '质量 · DSH QA 工作台';
    document.documentElement.lang = currentLang() === 'en' ? 'en' : 'zh-CN';
    updateVersionIndicator();
  }
  function syncProjectDetailActions() {
    const menu = $('#project-detail-more');
    if (!menu) return;
    const compact = window.matchMedia('(max-width: 900px)').matches;
    const layout = compact ? 'compact' : 'wide';
    if (menu.dataset.layout === layout) return;
    menu.open = false;
    menu.dataset.layout = layout;
  }
  function closeCompactProjectActions() {
    if (window.matchMedia('(max-width: 900px)').matches) $('#project-detail-more').open = false;
  }
  function applyLang() {
    // 更新静态 data-i18n 文本
    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-placeholder]').forEach((el) => { el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder)); });
    $$('[data-i18n-aria-label]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel)); });
    // 重渲染动态区块
    renderBoard(); renderRailCases(); renderCaseList(); renderDashboard(); renderCalendars();
    if (state.activeProject) { updateChatHead(state.activeProject); renderProjectRadar(state.activeProject); }
    if (state.drawerProject && !$('#drawer').classList.contains('hidden')) refreshDrawer(state.drawerProject.id);
    if (state.detailProjectId && state.view === 'project-detail') refreshProjectDetail(state.detailProjectId);
    const skillSearch = $('#skills-search');
    if (skillSearch) skillSearch.placeholder = t('skills.search');
    if (state.skillCatalog.skills?.length || state.skillLoading || state.skillCatalogRefreshing) {
      state.skillCatalogRequested = false;
      loadSkillCatalog({ silent: true });
    }
    $('#btn-mobile-search')?.setAttribute('aria-label', t('top.search'));
    if ($('#btn-mobile-search')) {
      const shortcut = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl+K';
      $('#btn-mobile-search').title = `${t('top.search')}（${shortcut}）`;
    }
    const railCapabilities = $('#btn-rail-capabilities');
    if (railCapabilities) { railCapabilities.title = t('chat.capabilities'); railCapabilities.setAttribute('aria-label', t('chat.capabilities')); }
    applyStaticCopy();
    renderBoardFilters();
  }

  function setTabSelection(container, selector, key, value) {
    const root = typeof container === 'string' ? $(container) : container;
    if (!root) return;
    $$(selector, root).forEach((button) => {
      const active = button.dataset[key] === value;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
  }
  function bindTablistKeys(container, buttonSelector) {
    if (!container) return;
    container.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const buttons = $$(buttonSelector, container).filter((button) => !button.disabled);
      const index = buttons.indexOf(document.activeElement);
      if (index < 0) return;
      event.preventDefault();
      const next = buttons[(index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length];
      next.focus();
      next.click();
    });
  }
  function bindTablistNavigation(containerSelector, buttonSelector) {
    bindTablistKeys($(containerSelector), buttonSelector);
  }
  function bind() {
    bindTablistNavigation('.board-filter-bar', '[data-board-filter]');
    bindTablistNavigation('#mobile-board-stages', '[data-mobile-stage]');
    bindTablistNavigation('.triage-filter', '[data-action-filter]');
    bindTablistNavigation('.skills-filters', '[data-skill-filter]');
    bindTablistNavigation('.calendar-view-switch', '[data-cal-view]');
    bindTablistNavigation('#project-detail-tabs', '[data-detail-tab]');
    $$('.nav-item').forEach((button) => button.addEventListener('click', () => { switchView(button.dataset.view); applyStaticCopy(); }));
    $('#btn-clear-sample-data').addEventListener('click', clearSampleData);
    $('#skills-search').addEventListener('input', (event) => { state.skillSearch = event.target.value; state.skillPage = 1; renderSkills(); });
    $('#skills-clear')?.addEventListener('click', () => {
      state.skillSearch = '';
      state.skillFilter = 'all';
      state.skillPage = 1;
      const input = $('#skills-search');
      if (input) input.value = '';
      renderSkills();
    });
    $('#btn-skills-refresh')?.addEventListener('click', async () => {
      const button = $('#btn-skills-refresh');
      button.disabled = true;
      await loadSkillCatalog();
      button.disabled = false;
      if (state.skillCatalog.catalogUnavailable) toast(localizedText('目录刷新失败，请检查网络后重试', 'Catalog refresh failed; check the network and retry'), 'err');
      else toast(localizedText('QA Skills 目录已刷新', 'QA Skills catalog refreshed'), 'ok');
    });
    $$('[data-skill-filter]').forEach((button) => button.addEventListener('click', () => { state.skillFilter = button.dataset.skillFilter; state.skillPage = 1; renderSkills(); }));
    $('#skills-show-other')?.addEventListener('change', (event) => { state.skillShowOther = event.target.checked; state.skillPage = 1; renderSkills(); });
    $('#skills-list').addEventListener('click', (event) => { const installButton = event.target.closest('[data-skill-name]'); if (installButton) installSkill(installButton.dataset.skillName); const uninstallButton = event.target.closest('[data-uninstall-skill]'); if (uninstallButton) uninstallSkill(uninstallButton.dataset.uninstallSkill); });
    $$('[data-view-jump]').forEach((button) => button.addEventListener('click', () => switchView(button.dataset.viewJump)));
    $('[data-action-desk-open]').addEventListener('click', openActionDesk);
    $$('[data-action-filter]').forEach((button) => button.addEventListener('click', () => {
      state.actionFilter = button.dataset.actionFilter;
      setTabSelection('.triage-filter', '[data-action-filter]', 'actionFilter', state.actionFilter);
      renderActionQueue();
    }));
    ['#btn-new-case-side', '#btn-new-case-board'].forEach((selector) => $(selector).addEventListener('click', () => openNewProject('project')));
    $$('[data-board-filter]').forEach((button) => button.addEventListener('click', () => { state.boardFilter = button.dataset.boardFilter; renderBoard(); }));
    $('#btn-open-ai').addEventListener('click', () => switchView('assistant'));
    $('#btn-settings').addEventListener('click', openSettings);
    $('#app-version').addEventListener('click', openReleaseHistory);
    $('#btn-back-dsh').addEventListener('click', () => {
      // 通知 DSH 宿主关闭工作台面板，回到 DSH 主页面
      try { window.parent?.postMessage({ source: 'dsh-qa', type: 'close-panel' }, window.location.origin); } catch (e) { /* ignore */ }
      if (!state.dshEmbedded) toast('请从 DSH 侧边栏的工作台面板中返回', 'err');
    });
    $('#btn-collapse-rail').addEventListener('click', () => toggleLayoutPane('rail'));
    $('#btn-collapse-cases').addEventListener('click', () => { toggleLayoutPane('cases'); closeMobileAssistantPanels(); });
    $('#btn-collapse-context').addEventListener('click', () => { toggleLayoutPane('context'); closeMobileAssistantPanels(); });
    $('#btn-mobile-cases').addEventListener('click', () => {
      const shouldOpen = !document.body.classList.contains('mobile-cases-open');
      document.body.classList.toggle('mobile-cases-open', shouldOpen);
      document.body.classList.remove('mobile-context-open');
      syncAssistantPanelAccessibility();
    });
    $('#btn-mobile-context').addEventListener('click', () => {
      const shouldOpen = !document.body.classList.contains('mobile-context-open');
      document.body.classList.toggle('mobile-context-open', shouldOpen);
      document.body.classList.remove('mobile-cases-open');
      syncAssistantPanelAccessibility();
    });
    bindSplitter('#rail-resizer', 'rail', 1);
    bindSplitter('#case-resizer', 'cases', 1);
    bindSplitter('#context-resizer', 'context', -1);
    $('#btn-topbar-new')?.addEventListener('click', () => openNewProject('project'));
    $('#btn-dashboard-chat-full')?.addEventListener('click', () => { switchView('assistant'); requestAnimationFrame(() => $('#chat-input')?.focus()); });
    $('#btn-dashboard-chat-new')?.addEventListener('click', async () => {
      const project = state.activeProject;
      if (!project) { switchView('assistant'); return; }
      if (!state.dshEmbedded) { toast(t('service.standalone'), 'err'); return; }
      if (!await confirmAction(localizedText('将为当前项目新建一个独立的 DSH 测试模式对话。原对话不会删除，仍可在 DSH 历史中查看。要继续吗？', 'Create a separate DSH test-mode chat for this project? The existing chat will remain available in DSH history.'), { title: localizedText('新建 DSH 对话', 'New DSH chat'), confirmLabel: localizedText('新建对话', 'Create chat') })) return;
      const button = $('#btn-dashboard-chat-new');
      if (button) button.disabled = true;
      try {
        await createFreshDshSession(project);
        await initializeDshChat({ initialize: true });
        toast(localizedText('已新建并绑定 DSH 测试模式对话', 'Created and linked a new DSH test-mode chat'), 'ok');
        $('#chat-input')?.focus();
      } catch (error) { toast(error.message, 'err'); }
      finally { if (button) button.disabled = false; }
    });
    $('#global-search')?.addEventListener('click', openCommandPalette);
    $('#btn-mobile-search')?.addEventListener('click', openCommandPalette);
    $('#btn-case-detail').addEventListener('click', () => { if (state.activeProjectId) openDrawer(state.activeProjectId); });
    $('#btn-case-workspace').addEventListener('click', () => { if (state.activeProjectId) openWorkspace(state.activeProjectId); });
    $('#btn-assistant-policy').addEventListener('click', () => openAssistantPolicy());
    $('#btn-dsh-capabilities').addEventListener('click', openDshCapabilities);
    $('#btn-rail-capabilities')?.addEventListener('click', openDshCapabilities);
    $('#btn-close-drawer').addEventListener('click', closeDrawer); $('#drawer-backdrop').addEventListener('click', closeDrawer);
    $('#btn-drawer-full').addEventListener('click', () => { if (!state.drawerProject) return; const id = state.drawerProject.id; closeDrawer(); openProjectDetail(id, state.view); });
    $('#btn-drawer-chat').addEventListener('click', () => { if (!state.drawerProject) return; const id = state.drawerProject.id; closeDrawer(); openProject(id); });
    $('#btn-drawer-folder').addEventListener('click', () => { if (state.drawerProject) openWorkspace(state.drawerProject.id); });
    $('#btn-project-detail-back').addEventListener('click', () => switchView(state.detailReturnView));
    $('#project-detail-body')?.addEventListener('click', (event) => {
      const p = state.detailProject;
      if (!p) return;
      const inspectorButton = event.target.closest('[data-inspector-open]');
      if (inspectorButton) {
        const row = inspectorButton.closest('[data-quality-task-id], [data-quality-risk-id], [data-defect-id], [data-evidence-bundle-id]');
        const type = inspectorButton.dataset.inspectorOpen;
        if (type === 'task' && row) renderInspectorTask(p, row.dataset.qualityTaskId);
        else if (type === 'risk' && row) renderInspectorRisk(p, row.dataset.qualityRiskId);
        else if (type === 'defect' && row) renderInspectorDefect(p, row.dataset.defectId);
        else if (type === 'evidence' && row) renderInspectorEvidence(p, row.dataset.evidenceBundleId);
        return;
      }
      if (event.target.closest('button, select, input, textarea, a, summary')) return;
      const requirement = event.target.closest('.requirement-row[data-requirement-id]');
      if (requirement) return renderInspectorRequirement(p, requirement.dataset.requirementId);
      const risk = event.target.closest('[data-quality-risk-id]');
      if (risk) return renderInspectorRisk(p, risk.dataset.qualityRiskId);
      const task = event.target.closest('[data-quality-task-id]');
      if (task) return renderInspectorTask(p, task.dataset.qualityTaskId);
      const defect = event.target.closest('[data-defect-id]');
      if (defect) return renderInspectorDefect(p, defect.dataset.defectId);
      const evidence = event.target.closest('[data-evidence-bundle-id]');
      if (evidence) return renderInspectorEvidence(p, evidence.dataset.evidenceBundleId);
    });
    $('#btn-project-detail-chat').addEventListener('click', () => { closeCompactProjectActions(); if (state.detailProject) openProject(state.detailProject.id); });
    $('#btn-project-detail-chat-top')?.addEventListener('click', () => { if (state.detailProject) openProject(state.detailProject.id); });
    $('#btn-project-detail-folder').addEventListener('click', () => { closeCompactProjectActions(); if (state.detailProject) openWorkspace(state.detailProject.id); });
    $('#btn-project-detail-settings').addEventListener('click', () => {
      closeCompactProjectActions();
      openSettings();
    });
    $('#btn-project-detail-edit').addEventListener('click', () => {
      closeCompactProjectActions();
      if (state.detailTab !== 'overview') navigateProjectDetail('overview');
      requestAnimationFrame(() => {
        const profile = $('#project-overview-extra');
        if (!profile) return;
        profile.open = true;
        profile.scrollIntoView({
          block: 'start',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
        $('#ov-title')?.focus({ preventScroll: true });
      });
    });
    $('#btn-project-detail-delete').addEventListener('click', () => {
      closeCompactProjectActions();
      if (state.detailTab !== 'overview') navigateProjectDetail('overview');
      requestAnimationFrame(() => {
        const profile = $('#project-overview-extra');
        if (profile) profile.open = true;
        $('#ov-delete')?.click();
      });
    });
    $('#btn-send').addEventListener('click', sendMessage); $('#btn-stop').addEventListener('click', stopChat);
    $('#btn-attach').addEventListener('click', () => {
      if ($('#btn-attach').disabled) return;
      $('#chat-file-input').click();
    });
    $('#chat-file-input').addEventListener('change', (event) => {
      addAttachmentFiles(event.target.files);
      event.target.value = '';
    });
    $('#chat-input').addEventListener('input', () => { autoGrow($('#chat-input')); renderSlashSuggestions(); });
    $('#chat-input').addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.shiftKey) return;
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      sendMessage();
    });
    $('#chat-model').addEventListener('change', async () => {
      const modelSelect = $('#chat-model');
      modelSelect.title = modelSelect.selectedOptions[0]?.textContent || modelSelect.value;
      if (!state.activeProjectId) return;
      try {
        const selected = parseDshModelValue($('#chat-model').value);
        if (!selected) return;
        const result = await dshRpc('session/selectModel', { request: { sessionId: state.dsh.sessionId, provider: selected.provider, model: selected.model } });
        state.dsh.models.current = result.selected; populateDshModelSelect(state.dsh.models); updateDshChrome(); toast(`DSH 模型：${result.selected.model}`, 'ok');
      } catch (error) { toast(error.message, 'err'); }
    });
    $('#search').addEventListener('input', (event) => { state.search = event.target.value; renderCaseList(); });
    $$('.case-filter button').forEach((button) => button.addEventListener('click', () => {
      state.caseFilter = button.dataset.caseFilter;
      $$('.case-filter button').forEach((el) => {
        const isSelected = el === button;
        el.classList.toggle('active', isSelected);
        el.setAttribute('aria-pressed', String(isSelected));
      });
      renderCaseList();
    }));
    $('#cal-prev-mini').addEventListener('click', () => moveMonth(-1)); $('#cal-next-mini').addEventListener('click', () => moveMonth(1)); $('#cal-today-mini').addEventListener('click', goToday);
    $('#cal-prev').addEventListener('click', () => moveCalendar(-1)); $('#cal-next').addEventListener('click', () => moveCalendar(1)); $('#cal-today').addEventListener('click', goToday);
    $$('[data-cal-view]').forEach((button) => button.addEventListener('click', () => {
      state.calendarView = button.dataset.calView;
      setTabSelection('.calendar-view-switch', '[data-cal-view]', 'calView', state.calendarView);
      renderCalendars();
    }));
    $('#cal-year').addEventListener('change', () => { setCalendarPeriod(Number($('#cal-year').value), state.calendarCursor.getMonth()); renderCalendars(); });
    $('#cal-month').addEventListener('change', () => { setCalendarPeriod(state.calendarCursor.getFullYear(), Number($('#cal-month').value)); renderCalendars(); });
    $('#cal-date-jump').addEventListener('change', () => { if ($('#cal-date-jump').value) selectCalendarDate($('#cal-date-jump').value); });
    $('#btn-add-schedule').addEventListener('click', () => openScheduleModal(state.selectedDate));
    $('#btn-add-selected').addEventListener('click', () => openScheduleModal(state.selectedDate));
    document.addEventListener('click', (event) => {
      if (!event.target.closest('.composer-wrap')) $('#slash-suggestions').classList.add('hidden');
      if (!window.matchMedia('(max-width: 1220px)').matches) return;
      const casesOpen = document.body.classList.contains('mobile-cases-open');
      const contextOpen = document.body.classList.contains('mobile-context-open');
      if (casesOpen && !event.target.closest('#case-sidebar, #btn-mobile-cases, [data-empty-select-project]')) closeMobileAssistantPanels();
      else if (contextOpen && !event.target.closest('#context-panel, #btn-mobile-context')) closeMobileAssistantPanels();
    });
    window.addEventListener('resize', syncAssistantPanelAccessibility);
    window.addEventListener('resize', syncProjectDetailActions);
    window.addEventListener('message', (event) => {
      if (window.parent !== window || !window.opener || event.source !== window || event.origin !== window.location.origin) return;
      if (event.data?.source === 'dsh-qa' && event.data?.type === 'close-panel') {
        try { window.close(); } catch { /* popup may already be closed */ }
      }
    });
    document.addEventListener('keydown', (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !$('#modal-root .modal')) { event.preventDefault(); openCommandPalette(); }
      if (event.key === 'Escape') {
        if (document.body.classList.contains('mobile-cases-open') || document.body.classList.contains('mobile-context-open')) {
          event.preventDefault();
          closeMobileAssistantPanels(true);
          return;
        }
        closeModal(); closeDrawer(); $('#slash-suggestions').classList.add('hidden');
      }
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshBoard(false); });
  }
  async function init() {
    applyTheme();
    setLang(currentLang());
    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-placeholder]').forEach((el) => { el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder)); });
    $$('[data-i18n-aria-label]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel)); });
    applyStaticCopy();
    loadLayout();
    bind();
    renderChatAttachments();
    populateDshModelSelect(null);
    updateDshChrome();
    updateChatUI();
    if (state.dshEmbedded) {
      getQaPreset().catch((error) => { $('#service-status').classList.add('offline'); $('#service-status span').textContent = '测试模式缺失'; toast(error.message, 'err'); });
    }
    if (!location.search.includes('nosse')) connectSSE();
    await Promise.all([refreshBoard(true), loadAppInfo()]);
    if (state.view === 'dashboard') switchView('dashboard');
  }
  init();
})();
