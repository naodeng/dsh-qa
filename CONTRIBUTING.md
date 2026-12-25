# 为 dsh-qa 做贡献

感谢你改进 dsh-qa。它是一个本地 QA 工作台与 DeepSeek Harness（DSH）插件，核心约束是**零生产依赖、Node.js 18+、原生 ESM、无生产构建步骤、本机数据优先**。提交前请先读 [架构与关键决策](./docs/architecture.md)、[当前 Backlog](./docs/quality-workbench/backlog.md) 和 [API 契约](./docs/api.md)。

English readers can follow the short [English quick start](#english-quick-start) below; the detailed workflow and release policy are in Chinese.

## 开发环境

需要 Node.js 18 或更新版本（CI 使用 Node.js 20）和 npm。首次运行浏览器测试前安装 Chromium：

```sh
npm ci
npx playwright install chromium
npm run test:unit
npm run test:e2e
```

测试不依赖 DSH 登录、真实模型或 API Key。需要验证两个外部 Skills 仓库时，CI 会把它们检出到 `test-fixtures/awesome-qa-skills` 和 `test-fixtures/naodeng.com.cn`，并通过 `QA_SKILLS_ROOT`、`QA_SKILLS_SITE_ROOT` 指向它们；本地没有这些仓库时，目录模块使用自带的回退路径。

常用命令：

| 命令 | 用途 |
| --- | --- |
| `npm start` / `npm run dev` | 启动独立工作台 / 监听重启 |
| `npm run check:syntax` | 用 `node --check` 检查正式代码、前端和适用测试 |
| `npm run check:docs` | 检查本地 Markdown 路径、锚点、版本徽标与中英文入口 |
| `npm run check:docs:package` | 检查 npm 包内入口文档的链接；仓库专用链接单列计数 |
| `npm run check` | 依次运行语法、仓库文档、包内文档预检 |
| `npm run test:unit` | Node 内置测试运行器的单元/API/契约测试 |
| `npm run test:e2e` | Playwright Chromium 真实浏览器测试 |
| `npm test` | 单元/API + E2E |
| `npm run test:host-smoke` | 需要已认证 DSH 宿主环境的真实 Host Smoke；结果单独记录 |

## 目录与职责

- `lib/`：DSH 插件入口、浏览器 Panel 接入与 loopback 代理。
- `server/`：HTTP/SSE、存储、恢复、项目与质量域；质量域在 `server/quality/`。
- `public/`：原生前端；改动后按界面任务要求验证主题、视口、键盘与嵌入布局。
- `preset/`、`scripts/`：DSH Preset、安装脚本、语法/文档/测试预检。
- `test/unit/`、`test/e2e/`、`test/helpers/`、`test/support/`：测试与夹具。
- `docs/quality-workbench/`：当前需求/路线/用户指南；`docs/superpowers/` 是历史设计与实施依据；`docs/architecture.md`、`docs/api.md` 是当前实现契约。

不要新增其他测试根目录或把源码搬进 `src/`，除非同步修改 `package.json` 的导出、打包清单、安装脚本和所有引用。

## 分支、工作区与提交

1. `develop` 是唯一的持续开发分支；不要另开临时 `codex/*` 分支或功能 worktree。已有 `codex/*` 分支在清理前先审查并整合有用提交。
2. 保留用户未提交的改动。不要 `reset --hard`、`clean`、强制推送或覆盖无关文件；只暂存本次任务的文件。若用户文档和本次实现无关，单独提交或留在工作区等待确认，不要混进实现提交。
3. 先读 Backlog：按 P0、直接依赖和 Roadmap 准入选择下一项；开始时把任务状态改为 `DOING`，收尾确认测试与证据后再改 `DONE`。未满足准入条件的任务保持 `OPEN`，不要写成“已规划即完成”。
4. 提交信息使用祈使句并引用任务 ID，例如 `fix(quality): keep risk decisions on merge (TASK-006)`。不要在没有发布授权时修改正式版本号、打 Tag 或发布 npm。
5. 不提交 `data/`、`test/.data/`、`test/results/`、Playwright report/trace、`tmp/`、`.superpowers/`、`.impeccable/` 或其他本地生成物。

## 修改与验证

实现改动遵循测试先行：先写一个能因缺陷/缺失行为而失败的测试，再做最小修改并复跑。测试应验证真实行为和可观察结果，不把工作台特判分支或私有实现细节作为断言。新增 API 或错误语义时，同时更新 [API 契约](./docs/api.md) 与审计/错误码测试；修改存储、恢复、证据或信任边界时，更新 [架构与关键决策](./docs/architecture.md)。

提交前至少运行以下检查，并在说明中区分静态检查、单元/API 测试、真实 Chromium E2E、Host Smoke（如适用）和打包预检：

```sh
npm run check
npm test
git diff --check
```

涉及 npm 包内容或 README 资源时，还要做：

```sh
npm pack --dry-run
```

然后把 tarball 安装到临时目录，确认 `bin` 链接、导出入口和 `/api/app-info` 能正常启动。不要把临时安装目录、tarball 或打包日志留在仓库。

- **单元/API 测试**：使用 `node:test`；API 测试必须用临时 `QA_DATA_DIR` 和随机端口，并在动态导入服务模块前设置数据目录；涉及服务启动的测试串行运行。
- **Playwright E2E**：使用真实本地服务和 Chromium；不要用只对测试可见的 DOM 分支替代真实页面；新增 UI 需求先确认原型和验收基线。
- **宿主验收**：本地假适配器、真实 Provider、固定版本的 `qa` 与 `quality-control` bundle 要分别记录；没有证据的 Provider 不能写成已支持。DSH 版本、插件加载、卸载/重连与权限证据在 Roadmap 的 M5 任务中单列。
- **证据与门禁**：不把模型自报、导入摘要、未验证证据或人工自报标签当作可信证明。修改门禁/风险/分析逻辑时，至少覆盖正常、过期、冲突、重放和失败重试路径。
- **文档**：本地链接必须真实存在且锚点有效；中英文 README 的入口、版本徽标和当前版本路线要同步；历史文档只追加去向说明，不删除原始验证依据。

## 文档治理

- 当前路线、版本边界与里程碑：[版本语义与路线图](./docs/quality-workbench/2026-09-15-version-map.md)。当前发布基线是 `v0.8.2`，只有发布负责人明确决定后才能变更。
- 需求、任务、依赖与完成证据：[Backlog](./docs/quality-workbench/backlog.md)。关闭任务前在对应行补日期、提交/测试/报告、环境和结论；未执行或失败单独写明。
- 历史文档的 Keep/Update/Merge/Archive/Delete/Pending 去向：[历史文档核销](./docs/quality-workbench/2026-12-25-documentation-audit.md)。历史文件仍有价值的保留原位并注明设计依据地位，未经确认不删除。
- 当前用户安装与使用：[中文指南](./docs/quality-workbench/user-guide-zh-CN.md) / [English guide](./docs/quality-workbench/user-guide-en.md)。

## Pull Request 检查清单

- [ ] 只包含本次任务范围的小改动，未混入用户未提交的无关文件或生成物。
- [ ] 有可复现的失败用例（若为行为变更），复跑已通过；错误与权限/版本边界有覆盖。
- [ ] 已运行 `npm run check`、`npm test`、`git diff --check`；结果和限制写清楚。
- [ ] 新 API、存储或安全边界已经同步到 [API 契约](./docs/api.md) / [架构](./docs/architecture.md)。
- [ ] 涉及界面时说明了主题、视口、键盘和嵌入布局的验证；涉及打包时说明了 `npm pack` 预检与临时安装结果。
- [ ] Backlog 状态/证据和版本路线没有被提前改写为“已发布”或“全部完成”。

## 发布流程（仅发布负责人执行）

发布是独立于实现完成的动作，必须先得到明确授权。当前发布基线为 `v0.8.2`；版本号只在实际发布决策后变更。以下步骤用于演练和记录，不代表本次贡献已经发布：

1. 确认目标版本、发布范围、发布负责人和 Backlog/Roadmap 中必须满足的 DoD 与门禁证据。
2. 在干净工作区确认分支、远端 SHA 与未提交改动；同步更新 `package.json`、`package-lock.json`、`CHANGELOG.md`、双语 README 的版本徽标/兼容性说明和相关路线文档（版本号与发布日期只在此步骤变更）。
3. 运行 `npm run check`、`npm test`、`git diff --check`；做 `npm pack --dry-run`，把 tarball 临时安装并启动检查 `bin`、导出入口、README 资源和 `/api/app-info`。
4. 提交版本变更；由发布负责人创建签名/带注释的 `vX.Y.Z` Tag 并推送目标分支与 Tag。不要用移动 Tag 或强制推送修正已发布事实。
5. 在 npm 上执行 `npm publish`（如本轮授权），确认 `npm view dsh-qa version` 和 dist-tag；创建 GitHub Release 并填写中文/English 变更摘要与链接。
6. 分别记录 **npm 版本、Git Tag、GitHub Release、CI、远端 SHA** 的证据和结果，不把其中一项当作其他项的证明；写回 Backlog/Roadmap 的发布记录。
7. 发布后按 Roadmap 做首次使用、升级/迁移和关键路由的验收。需要回滚时保留已发布记录并按兼容性策略决定，不做静默覆盖。

## English quick start

dsh-qa uses Node.js 18+ ESM, zero production dependencies, and no production build. Run `npm ci`, `npx playwright install chromium`, `npm run check`, and `npm test`. Use a temporary `QA_DATA_DIR` and a random port for API tests; never commit `data/`, test results, traces, screenshots, or local tool state. Work on `develop`, preserve unrelated user changes, keep commits scoped and reference the Backlog task ID. Release, Tag, and npm publication require explicit owner authorization and separate evidence for npm, Git Tag, GitHub Release, CI, and remote SHA. See [API contract](./docs/api.md), [architecture](./docs/architecture.md), and [Backlog](./docs/quality-workbench/backlog.md) for the current implementation boundaries.
