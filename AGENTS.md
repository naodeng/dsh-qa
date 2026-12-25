# dsh-qa 协作与验证规范

## 项目定位

dsh-qa 是一个 Node.js ESM 本地 QA 工作台插件。服务端使用 Node 原生 HTTP、SSE 和 JSON 文件存储，前端位于 `public/`，不需要生产构建步骤。

## 目录职责

- `server/`：独立服务、配置、数据存储、REST API、SSE 和业务工具。
- `public/`：原生 HTML、CSS 和浏览器端 JavaScript。
- `lib/`：DeepSeek Harness 宿主插件入口和浏览器接入层。
- `preset/`、`scripts/`：QA preset 与安装脚本。
- `test/unit/`：Node 内置测试运行器的业务和 API 测试。
- `test/e2e/`：Playwright 真实浏览器测试。
- `docs/architecture.md`、`docs/api.md`：当前运行架构、信任边界和 HTTP 契约。
- `docs/quality-workbench/`：当前 Backlog、Roadmap、用户指南和发布记录；`docs/superpowers/` 保留历史设计、计划和规格。

## 常用命令

```sh
npm start                 # 独立启动工作台
npm run dev               # 监听重启
npm run check             # 语法、本地文档/版本/双语入口和包内文档预检
npm run test:unit         # 单元与 API 测试
npm run test:e2e          # Playwright Chromium 测试
npm test                  # 单元测试 + E2E 测试
```

首次运行 E2E 测试前执行 `npx playwright install chromium`。测试不需要 DSH 登录、真实模型或 API Key。

GitHub Actions 在 `master`、`develop` push 和 Pull Request 上先运行 `npm run check`，再运行同一个 `npm test`，使用 Node.js 20 和 Chromium；外部 Skills Checkout 只在测试步骤注入，失败时仍会上传 Playwright 报告与 trace。

## 测试规则

- 单元测试使用 Node 内置 `node:test`，优先验证 `server/store.js`、`server/quality/` 和 `server/board.js` 的行为。
- API 测试启动真实本地服务，但必须使用临时 `QA_DATA_DIR` 和随机端口。
- Playwright 测试使用真实服务和 Chromium，覆盖用户可观察的主流程，不用测试专用 DOM 分支替代真实页面。
- `QA_DATA_DIR` 在服务模块导入时生效；涉及服务启动的测试必须串行运行，并在动态导入前设置数据目录。
- 不提交 `data/`、临时测试数据、Playwright report、trace 或 screenshot 产物。
- 文档改动运行 `npm run check:docs`；修改 npm 包入口文档时再运行 `npm run check:docs:package`。历史文档去向记录在 [历史文档核销](./docs/quality-workbench/2026-12-25-documentation-audit.md)，不删除原始证据。

## 修改与交付

保持 ESM、Node 18+ 和现有零生产依赖约束。改动应保持小范围，不顺手重构无关模块。交付前至少运行相关测试、`npm run check`、`npm test` 和 `git diff --check`；涉及包内容时做 `npm pack --dry-run` 和临时安装启动。汇报时区分静态检查、单元测试、真实浏览器验证和宿主/Provider 证据。

## Git 分支与提交规范

- `develop` 是唯一持续开发分支；所有实现提交都直接在 `develop` 上完成并推送。
- 不创建临时 `codex/*` 功能分支或功能 worktree。
- 清理已有 `codex/*` 分支前，先审查并保留其中有用的提交和未提交改动；确认有用的内容先整合到 `develop` 并验证。
- 保留用户未提交的改动；只暂存本次实现或治理任务相关的文件。发布、Tag、npm 发布需要单独授权，不能由普通开发提交推断。

### 多步骤实现任务的终止约束

对多步骤实现任务，禁止将进度说明作为 `final_answer`。只有当用户请求中的全部验收项均完成，并已运行要求的验证命令、检查 Git 状态、完成提交/推送（如要求）后，才能结束任务。若某项未完成，继续执行或明确说明阻塞原因；不得以“我会继续”结束回复。
