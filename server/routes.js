// HTTP 路由：静态前端 + REST API + SSE
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT } from './config.js';
import { getAppInfo } from './app-info.js';
import * as store from './store.js';
import { sseHandler, broadcast } from './sse.js';
import { getBoard, projectCard, computeStats, KANBAN_COLUMNS } from './board.js';
import { ActionQueueSourceError, readActionQueue } from './action-queue.js';
import { presentGate } from './quality/gate.js';
import { evaluateProjectClosure } from './quality/closure.js';
import { handleQualityRoutes, publicEvidence } from './quality/http-routes.js';
import { ensureEvidenceIntegrity } from './quality/evidence.js';
import { skillsService as defaultSkillsService } from './skills-catalog.js';
import { isSampleProject } from './seed.js';

const PUBLIC = path.join(ROOT, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

function json(res, code, obj) {
  if (res.headersSent || res.writableEnded) return;
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}
function ok(res, obj) { json(res, 200, { ok: true, ...obj }); }
function created(res, obj) { json(res, 201, { ok: true, ...obj }); }
function publicProject(project) {
  const { artifactRoot, evidenceBundles, ...safe } = project;
  safe.evidenceBundles = (evidenceBundles || []).map(publicEvidence);
  safe.testruns = (project.testruns || []).map(({ artifactDir, command, ...run }) => run);
  safe.gates = (project.gates || []).map(({ decidedBy, ...gate }) => gate.kind === 'computed' ? presentGate(gate) : gate);
  return safe;
}
function accepted(res, obj) { json(res, 202, { ok: true, ...obj }); }
function fail(res, code, error, stableCode) { json(res, code, { ok: false, error, ...(stableCode ? { code: stableCode } : {}) }); }

async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4 * 1024 * 1024) throw new Error('请求体过大');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function emitProject(projectId) {
  const p = store.getProject(projectId);
  if (!p) return;
  broadcast('project.updated', { project: projectCard(p) });
  broadcast('stats', computeStats(store.listProjects().map(projectCard)));
}

function feedAndBroadcast(entry) {
  const e = store.addFeed(entry);
  broadcast('feed', { entry: e });
  return e;
}

// ---------- API 处理器（body 已由外层读取） ----------
async function api(req, res, url, body, hostAdapters, eventBroadcast = broadcast, actionQueueSource = store.listProjects, skillsService = defaultSkillsService) {
  const p = url.pathname;
  const m = (method) => req.method === method;
  const parts = p.split('/').filter(Boolean); // [api, ...]

  if (p === '/api/events') { sseHandler(req, res); return true; }

  if (p === '/api/app-info' && m('GET')) { ok(res, await getAppInfo()); return true; }

  if (p === '/api/skills' && m('GET')) {
    const lang = new Set(['zh', 'en']).has(url.searchParams.get('lang')) ? url.searchParams.get('lang') : null;
    if (!lang) return fail(res, 400, 'lang 必须是 zh 或 en');
    ok(res, { lang, ...await skillsService.list(lang) });
    return true;
  }

  if (p === '/api/skills/install' && m('POST')) {
    const lang = body.lang;
    const name = String(body.name || '').trim();
    if (!new Set(['zh', 'en']).has(lang)) return fail(res, 400, 'lang 必须是 zh 或 en');
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return fail(res, 400, 'Skill 名称无效');
    try {
      const result = await skillsService.install(lang, name);
      if (!result) return fail(res, 404, 'Skill 不存在');
      ok(res, result);
    } catch (error) {
      fail(res, error.code === 'SKILLS_REPOSITORY_UNAVAILABLE' ? 502 : 500, error.message);
    }
    return true;
  }

  if (parts[1] === 'skills' && parts[2] && !parts[3] && m('DELETE')) {
    const name = parts[2];
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return fail(res, 400, 'Skill 名称无效');
    try {
      if (!await skillsService.uninstall(name)) return fail(res, 404, 'Skill 尚未安装');
      ok(res, { name, uninstalled: true });
    } catch (error) {
      fail(res, 500, error.message);
    }
    return true;
  }

  if (p === '/api/sample-data' && m('DELETE')) {
    const projects = store.listProjects();
    const samples = projects.filter(isSampleProject);
    if (samples.length !== projects.length) return fail(res, 409, '存在用户项目，未清理示例数据');
    const ids = samples.map((project) => project.id);
    store.markSampleDataCleared();
    store.removeFeedForProjects(ids);
    for (const project of samples) {
      store.deleteProject(project.id, { removeWorkspace: true });
      eventBroadcast('project.deleted', { projectId: project.id });
    }
    eventBroadcast('stats', computeStats(store.listProjects().map(projectCard)));
    ok(res, { deleted: samples.length });
    return true;
  }

  if (p === '/api/board' && m('GET')) { ok(res, getBoard(store)); return true; }

  if (p === '/api/action-queue' && m('GET')) {
    const rawLimit = url.searchParams.get('limit');
    const projectId = url.searchParams.get('projectId');
    if (rawLimit !== null && !/^(?:[1-9]|[1-4][0-9]|50)$/.test(rawLimit)) return fail(res, 400, 'limit 必须是 1 到 50 的整数');
    if (projectId !== null && (!projectId || projectId.trim() !== projectId || projectId.length > 128)) return fail(res, 400, 'projectId 无效');
    const limit = rawLimit === null ? 50 : Number(rawLimit);
    try {
      ok(res, readActionQueue(store, { limit, projectId: projectId ?? undefined, listProjects: actionQueueSource }));
    } catch (error) {
      if (error instanceof ActionQueueSourceError || error?.code === 'ACTION_QUEUE_SOURCE_UNAVAILABLE') return fail(res, 503, error.message, 'ACTION_QUEUE_SOURCE_UNAVAILABLE');
      throw error;
    }
    return true;
  }

  if (p === '/api/stats' && m('GET')) { ok(res, computeStats(store.listProjects().map(projectCard))); return true; }

  if (p === '/api/projects' && m('GET')) {
    ok(res, { projects: store.listProjects().map((c) => ({ id: c.id, title: c.title, kind: c.kind, projectKey: c.projectKey, status: c.status, updatedAt: c.updatedAt, memberNames: c.members.map((x) => x.name).join('、') })) });
    return true;
  }
  if (p === '/api/projects' && m('POST')) {
    if (!body.title?.trim()) return fail(res, 400, '项目标题不能为空');
    const c = store.createProject(body);
    if (body.createWorkspace !== false) store.ensureProjectWorkspace(c);
    feedAndBroadcast({ type: 'case', projectId: c.id, projectTitle: c.title, label: `新建${c.kind === 'iteration' ? '迭代' : '项目'}：${c.title}` });
    broadcast('project.created', { project: projectCard(c) });
    broadcast('stats', computeStats(store.listProjects().map(projectCard)));
    ok(res, { project: projectCard(c) });
    return true;
  }

  if (await handleQualityRoutes({ req, res, url, body, store, hostAdapters, broadcast: eventBroadcast, emitProject, ok, created, accepted, fail })) return true;

  if (parts[1] === 'projects' && parts[2] && !parts[3]) {
    const c = store.getProject(parts[2]);
    if (!c) return fail(res, 404, '项目不存在');
    if (m('GET')) {
      if (await ensureEvidenceIntegrity(c)) { store.touch(c); store.persist(); }
      ok(res, { project: publicProject(c) }); return true;
    }
    if (m('DELETE')) {
      store.deleteProject(c.id);
      broadcast('project.deleted', { projectId: c.id });
      feedAndBroadcast({ type: 'case', label: `删除${c.kind === 'iteration' ? '迭代' : '项目'}：${c.title}` });
      broadcast('stats', computeStats(store.listProjects().map(projectCard)));
      ok(res, {});
      return true;
    }
    if (m('PATCH')) {
      const updated = store.updateProject(c.id, body);
      emitProject(c.id);
      ok(res, { project: projectCard(updated) });
      return true;
    }
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'transition' && m('POST')) {
    const c = store.getProject(parts[2]);
    if (!c) return fail(res, 404, '项目不存在');
    if (!KANBAN_COLUMNS.some((k) => k.id === body.to)) return fail(res, 400, '无效目标列');
    if (body.to === 'closed') {
      if (await ensureEvidenceIntegrity(c)) store.persist();
      const input = body.closure && typeof body.closure === 'object' && !Array.isArray(body.closure) ? body.closure : body;
      let closure;
      try {
        closure = evaluateProjectClosure(c, {
          mode: input.mode ?? input.closureMode ?? 'release',
          ...(input.qualityTaskIds !== undefined ? { qualityTaskIds: input.qualityTaskIds } : {}),
          ...(input.rulesetVersion !== undefined ? { rulesetVersion: input.rulesetVersion } : {}),
        });
      } catch (error) {
        return fail(res, 400, error.message, error.code);
      }
      if (!closure.allowed) return fail(res, 409, `质量门禁阻断：${closure.blockers.join('；')}`, 'QUALITY_PROJECT_CLOSURE_BLOCKED');
      c.closure = {
        ...closure,
        actorLabel: typeof input.actorLabel === 'string' ? input.actorLabel.trim() : '',
        reason: typeof input.reason === 'string' ? input.reason.trim() : '',
      };
    } else if (c.status === 'closed' && c.closure) {
      c.closureHistory ||= [];
      c.closureHistory.push(c.closure);
      delete c.closure;
    }
    const from = c.status;
    const changed = store.transitionProject(c, body.to, 'human');
    if (!changed && body.to === 'closed' && c.closure) { store.touch(c); store.persist(); }
    const closureLabel = body.to === 'closed' && c.closure
      ? (c.closure.mode === 'archive' ? '归档（未验证）' : '质量放行')
      : '';
    feedAndBroadcast({ type: 'transition', projectId: c.id, projectTitle: c.title, label: `阶段变更：${KANBAN_COLUMNS.find((k) => k.id === from)?.title} → ${KANBAN_COLUMNS.find((k) => k.id === body.to)?.title}${closureLabel ? ` · ${closureLabel}` : ''}` });
    emitProject(c.id);
    ok(res, { project: projectCard(c) });
    return true;
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'chat' && !parts[4] && m('POST')) {
    fail(res, 410, '工作台对话已统一由 DSH 测试模式处理，请从 DSH 侧边栏进入本项目对话');
    return true;
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'chat' && parts[4] === 'stop' && m('POST')) {
    fail(res, 410, '请通过 DSH 原生会话停止当前任务');
    return true;
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'conv' && m('DELETE')) {
    fail(res, 410, '工作台不再维护独立对话记录；请在本项目 DSH 会话中管理历史');
    return true;
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'workspace' && !parts[4] && m('POST')) {
    const c = store.getProject(parts[2]);
    if (!c) return fail(res, 404, '项目不存在');
    const workspacePath = store.ensureProjectWorkspace(c);
    emitProject(c.id);
    ok(res, { path: workspacePath });
    return true;
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'workspace' && parts[4] === 'open' && m('POST')) {
    const c = store.getProject(parts[2]);
    if (!c) return fail(res, 404, '项目不存在');
    const workspacePath = store.ensureProjectWorkspace(c);
    if (process.platform !== 'darwin') return fail(res, 400, '当前系统暂不支持直接打开文件夹');
    const child = spawn('open', [workspacePath], { detached: true, stdio: 'ignore' });
    child.unref();
    ok(res, { path: workspacePath });
    return true;
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'schedule' && !parts[4] && m('POST')) {
    const c = store.getProject(parts[2]);
    if (!c) return fail(res, 404, '项目不存在');
    const title = String(body.title || '').trim();
    const date = String(body.date || '').trim();
    if (!title) return fail(res, 400, '事项名称不能为空');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(date + 'T00:00:00').getTime())) return fail(res, 400, '日期格式无效');
    const type = body.type === 'milestone' ? 'milestone' : 'event';
    let item;
    if (type === 'milestone') {
      item = { id: store.uid('ms'), title, kind: String(body.kind || 'other'), startDate: null, days: null, businessDays: false, dueDate: date, basis: String(body.note || '').trim(), done: false, at: store.now() };
      c.milestones.push(item);
    } else {
      item = { id: store.uid('evt'), title, date, kind: String(body.kind || 'other'), note: String(body.note || '').trim(), at: store.now() };
      c.events.push(item);
    }
    store.touch(c); store.persist();
    feedAndBroadcast({ type, projectId: c.id, projectTitle: c.title, label: `手动登记${type === 'milestone' ? '里程碑' : '日程'}：${title}（${date}）` });
    emitProject(c.id);
    ok(res, { item, type });
    return true;
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'schedule' && parts[4] && m('DELETE')) {
    const c = store.getProject(parts[2]);
    if (!c) return fail(res, 404, '项目不存在');
    const eventIndex = c.events.findIndex((item) => item.id === parts[4]);
    const milestoneIndex = c.milestones.findIndex((item) => item.id === parts[4]);
    let removed;
    let type;
    if (eventIndex >= 0) { [removed] = c.events.splice(eventIndex, 1); type = 'event'; }
    else if (milestoneIndex >= 0) { [removed] = c.milestones.splice(milestoneIndex, 1); type = 'milestone'; }
    else return fail(res, 404, '日程或里程碑不存在');
    store.touch(c); store.persist();
    feedAndBroadcast({ type, projectId: c.id, projectTitle: c.title, label: `删除${type === 'milestone' ? '里程碑' : '日程'}：${removed.title}` });
    emitProject(c.id);
    ok(res, { removedId: removed.id });
    return true;
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'testcases' && parts[4] && parts[5] === 'status' && m('POST')) {
    const c = store.getProject(parts[2]);
    const t = c?.testcases.find((x) => x.id === parts[4]);
    if (!t) return fail(res, 404, '用例不存在');
    t.status = body.status; t.at = store.now();
    store.touch(c); store.persist();
    emitProject(c.id);
    ok(res, { testcase: t });
    return true;
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'defects' && parts[4] && parts[5] === 'status' && m('POST')) {
    const c = store.getProject(parts[2]);
    const d = c?.defects.find((x) => x.id === parts[4]);
    if (!d) return fail(res, 404, '缺陷不存在');
    d.status = body.status; d.at = store.now();
    store.touch(c); store.persist();
    emitProject(c.id);
    ok(res, { defect: d });
    return true;
  }

  if (parts[1] === 'projects' && parts[2] && parts[3] === 'gates' && parts[4] && parts[5] === 'decide' && m('POST')) {
    const c = store.getProject(parts[2]);
    const g = c?.gates.find((x) => x.id === parts[4]);
    if (!g) return fail(res, 404, '门禁不存在');
    if (g.kind === 'computed') return fail(res, 400, '计算门禁只能通过例外记录处理');
    if (!['approve', 'reject'].includes(body.decision)) return fail(res, 400, 'decision 必须是 approve 或 reject');
    if (g.status !== 'pending') return fail(res, 400, '该门禁已处理');
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';
    g.status = body.decision === 'approve' ? 'approved' : 'rejected';
    g.decidedAt = store.now();
    g.decision = body.decision;
    g.decisionNote = note;
    delete g.decidedBy;
    store.touch(c); store.persist();
    feedAndBroadcast({ type: 'gate', projectId: c.id, projectTitle: c.title, label: `质量门禁${body.decision === 'approve' ? '已通过' : '已驳回'}：${g.title}` });
    emitProject(c.id);
    ok(res, { gate: g });
    return true;
  }

  if (p.startsWith('/api/settings')) { fail(res, 410, '模型、服务商和凭据统一在 DSH 设置中管理'); return true; }

  return false;
}

// ---------- 静态文件 ----------
function staticFile(req, res, url) {
  let p = url.pathname;
  if (p === '/' || p === '/app' || p === '/index.html') p = '/index.html';
  const file = path.join(PUBLIC, path.normalize(p).replace(/^([.][.][/\\])+/, ''));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end('forbidden'); return; }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}

export function handleRequest(req, res, { hostAdapters, actionQueueSource, onBroadcast, skillsService } = {}) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    (req.method === 'POST' || req.method === 'PATCH' ? readBody(req) : Promise.resolve({}))
      .then((body) => api(req, res, url, body, hostAdapters, onBroadcast || broadcast, actionQueueSource || store.listProjects, skillsService || defaultSkillsService))
      .then((handled) => { if (!handled) fail(res, 404, '接口不存在'); })
      .catch((e) => fail(res, 400, String(e?.message || e)));
    return;
  }
  staticFile(req, res, url);
}
