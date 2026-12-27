# dsh-qa 统一需求池与实施任务（Backlog）

基线为 [v0.8.3](https://github.com/naodeng/dsh-qa/releases/tag/v0.8.3)（2026-12-27）。本页维护需求状态、任务依赖和验收证据。[Roadmap](./2026-09-15-version-map.md#roadmap) 维护里程碑、发布边界及完成条件。版本号只在发布决策后变更。

> 实施记录（2026-12-25）：代码提交 `5e7274d`，在保留原有规划文档草稿的前提下关闭 GOV-001、GOV-004、GOV-006、GOV-016、GOV-017 与 TASK-001–013。验证：`npm run check:syntax` 129 files PASS；`npm test` 353 unit/API + 192 Chromium E2E PASS；`git diff --check` PASS；`npm pack --dry-run` 85 files，临时安装后 `/api/app-info` 与首页 200 PASS（Node v26.15.1、npm 11.21.3、Playwright 1.62.1，macOS）。GOV-018 的前置治理任务尚未完成，保持 OPEN。

> M0 治理批次（2026-12-25，提交 `5e3d768`）：关闭 GOV-002、GOV-003、GOV-005、GOV-007–015、GOV-018，M0 18/18 DONE。验证：`npm run check`（语法 131 files、文档 83 files/306 links、npm 包文档 12 files/177 links）PASS；`npm test` 357 unit/API + 192 Chromium E2E PASS；`git diff --check` PASS；`npm pack --dry-run` 89 files，临时安装后 `/api/app-info` 与首页 200 PASS。新增/更新：`docs/architecture.md`、`docs/api.md`、`CONTRIBUTING.md`、`docs/quality-workbench/2026-12-25-documentation-audit.md`。远端新 workflow CI 未触发（本地未推送）；既有 v0.8.2 CI 成功，且未移除外部 Checkout。

> M1 P1 正确性批次（2026-12-25，提交 `5792d1f`）：关闭 TASK-019、TASK-020、TASK-028、TASK-031，**M1 12/12 DONE**。验证：`npm run check`（语法 132 files、文档 83 files/306 links、npm 包文档 12 files/177 links）PASS；`npm test` 369 unit/API + 196 Chromium E2E PASS；`git diff --check` PASS；`npm pack --dry-run` 89 files，临时安装后 `/api/app-info` 与首页 200 PASS。覆盖：例外读取时到期、原始检查保留、报告类型化引用、迟到项目响应/失败、上传中切换、SSE 关闭、路由注册失败与主框/全屏/弹页关闭区分。未发布、未推送。

> M2 P1 批次（2026-12-25，提交 `238bc7f`）：关闭 TASK-014、TASK-015，**M2 7/7 DONE**。验证：`npm run check`（语法 134 files、文档 83 files/306 links、npm 包文档 12 files/177 links）PASS；单元/API 374 PASS；Chromium E2E 198 PASS（分 71+99+28 三组执行；全量单进程多次遇到与改动无关的宿主停顿超时，未改断言，分组复跑均通过）；`git diff --check` PASS；`npm pack` 90 files，临时安装后 `/api/app-info` 与首页 200 PASS。覆盖：独立人工记录与 manual-attested 确认、报告 stale 标记、证据保护、新建用例与计划工作台真实 UI（正文修订、人工结果、范围新版本、评审、预览、本地运行）、深色/390px 窄屏/嵌入布局模拟。未发布、未推送。

> M3 P1 批次（2026-12-25，提交 `0b4d211`）：关闭 TASK-016、TASK-017、TASK-018、TASK-021，当前 **41 DONE / 21 OPEN**。验证：`npm run check`（语法 136 files、文档 83 files/306 links、npm 包文档 12 files/177 links）PASS；单元/API 384 PASS；Chromium E2E 199 PASS（分 99+100 两组执行）；`git diff --check` PASS；`npm pack` 91 files，临时安装后 `/api/app-info` 与首页 200 PASS。覆盖：回归集 ID/版本/实际范围进入预览与本地/Host provenance、排除变更使预览失效且全排除阻断、计算回归逐例依据与 full-fallback、门禁 v1/v2 切换与历史保留、发布范围/无运行/重跑恢复/未验证归档/历史关闭/归档 UI。未发布、未推送。

[需求索引](#requirements) · [M0 治理](#m0) · [M1 正确性](#m1) · [M2 计划与执行](#m2) · [M3 回归与交付](#m3) · [M4 可靠性](#m4) · [M5 受控 Agent](#m5) · [长期候选](#later)

## 维护约定

- 需求 ID 描述用户要解决的问题。每个 Task 只在一个里程碑下维护一行，沿用原编号。依赖列只写直接前置任务，跨阶段的准入条件见 Roadmap。表内顺序便于查找，不代表串行执行。
- 需求状态按现有能力记录。**VERIFIED** 已在注明的范围验证，**IMPLEMENTED** 已实现但缺充分验收，**PARTIAL** 部分实现，**TODO** 尚未开始，**BLOCKED** 有具体阻碍，**RETIRED** 已废弃，**PENDING** 待决策或补证据。P0 阻断或关键风险，P1 近期核心能力，P2 维护与体验，P3 长期探索。需求优先级表示业务排序，任务可因前置依赖提前。
- 任务状态独立于需求。**OPEN** 待验收，**DOING** 进行中，**BLOCKED** 受阻，**DONE** 已验收。历史任务状态按当时证据保留，不因后续修改重写。
- 开始时更新任务状态。收尾时在该行验证栏追加提交、测试文件或报告链接、运行环境、日期和结论（PASS / FAIL / NOT_RUN / BLOCKED / SKIPPED）。失败或受阻写明原因和恢复条件。所有必要验证通过后才能标 DONE，再同步需求状态。历史证据保留原日期与适用范围。
- 实现改动先补失败用例，再做最小修改并复跑。服务端质量模块简称对应 `server/quality/<名称>.js`，其他路径默认相对仓库根，单测简称对应 `test/unit/<名称>.test.js`，浏览器测试对应 `test/e2e/<名称>.spec.js`。新测试名称属于计划。API 测试用临时数据目录和随机端口，真实宿主证据单列。新增或明显改造界面先确认原型和验收基线。

<a id="requirements"></a>

## 需求索引

每行通过任务列关联下方的范围、依赖、验收和测试。以下设计链接固定在 v0.8.2，便于回查。历史设计以 [质量域需求](https://github.com/naodeng/dsh-qa/blob/8413638516ec687fc4d3c27a5a6bbb51d8d02032/docs/quality-workbench/2026-08-25-requirements.md)、[质量技术契约](https://github.com/naodeng/dsh-qa/blob/8413638516ec687fc4d3c27a5a6bbb51d8d02032/docs/quality-workbench/2026-08-25-technical-design.md)、[Harness 路线](https://github.com/naodeng/dsh-qa/blob/8413638516ec687fc4d3c27a5a6bbb51d8d02032/docs/quality-workbench/2026-09-15-requirements.md) 和 [1.0 计划](https://github.com/naodeng/dsh-qa/blob/8413638516ec687fc4d3c27a5a6bbb51d8d02032/docs/superpowers/plans/2026-09-15-workbench-1.0.0.md) 为背景，以当前实现和新验证判断进度。[Issue #27](https://github.com/naodeng/dsh-qa/issues/27) 的两个接口与新增工作台、人工执行分开验收。

| 需求 | 优先级 · 状态 | 来源、缺口与用户价值 | 里程碑 · 任务 |
| --- | --- | --- | --- |
| QA-001 运行隔离 | P0 VERIFIED | 多任务复现，A 无运行却借用 B 的 PASS。只采用本任务结果 | M1 TASK-001–003 |
| QA-002 计划版本链 | P0 VERIFIED | 同一 v1 可产生两个 v2。保证唯一活动计划 | M1 TASK-004 |
| QA-003 输入一致性 | P0 VERIFIED | 更换计划后旧运行仍通过。明确当前事实与执行时点 | M1 TASK-003–005 |
| QA-004 风险保护 | P0 VERIFIED | 重分析遗漏风险会清空人工结论，已提交请求可复用。保留人工决定 | M1 TASK-006–007 |
| QA-005 重试 | P0 VERIFIED | 项目聚合扫描全部历史。区分已修复和仍未解决的失败 | M1 TASK-008 |
| QA-006 用例正文 | P0 VERIFIED | #27 只有状态入口。允许并发安全、可追溯的正文修改 | M2 TASK-009–010 |
| QA-007 初始计划 | P0 VERIFIED | #27 已有领域函数，缺 HTTP 入口。让新任务能建立计划 | M2 TASK-011 |
| QA-008 自动化目标 | P0 VERIFIED | 混合目标会漏跑。让未执行范围可见 | M2 TASK-012 |
| QA-009 用例与证据 | P0 VERIFIED | #27 缺用例版本摘要。编辑后阻止复用过期结果 | M2 TASK-013 |
| QA-010 人工执行 | P1 VERIFIED | 用例状态不能说明谁在何时验证了哪个版本。补齐记录 | M2 TASK-014 |
| QA-011 计划工作台 | P1 VERIFIED | 部分步骤依赖 API。让 QA 在界面完成计划与执行 | M2 TASK-015 |
| QA-012 回归执行 | P1 VERIFIED | 门禁检查回归版本但运行未记录。支持重跑恢复 | M3 TASK-016 |
| QA-013 范围选择 | P1 VERIFIED | 当前自动集取项目全部用例。解释选择与降级依据 | M3 TASK-017 |
| QA-014 项目结项 | P1 VERIFIED | 任务门禁与项目结项规则不同。区分归档与质量放行 | M3 TASK-018 |
| QA-015 例外期限 | P1 VERIFIED | 例外覆盖检查快照。展示当前有效状态并保留历史 | M1 TASK-019 |
| QA-016 报告引用 | P1 VERIFIED | 正常通过仍报告运行 ID 缺失。按类型追溯结果 | M1 TASK-020 |
| QA-017 门禁规则 | P1 VERIFIED | 质量域要求可复核。保存规则版本与每项判断依据 | M3 TASK-021 |
| QA-018 入口一致 | P1 PARTIAL | HTTP 和 DSH 重复实现决定逻辑。统一校验与审计 | M3 TASK-022 |
| QA-019 可靠提交 | P1 PARTIAL | 延迟写入有确认窗口。保证关键记录重启可读 | M4 TASK-024–026 |
| QA-020 会话切换 | P1 VERIFIED | 项目异步响应可能乱序。避免消息和附件归属错位 | M1 TASK-028 |
| QA-021 插件生命周期 | P1 VERIFIED | 注册失败缺回滚。保证宿主可卸载和重载 | M1 TASK-031 |
| QA-022 完整回归 | P1 PARTIAL | 现有执行 E2E 止于保存配置。验证正式入口全流程 | M3 TASK-033–034 |
| QA-023 宿主验收 | P1 IMPLEMENTED | 历史 qa Smoke 不能覆盖其他 bundle 和 Provider。给出可核实支持范围 | M5 TASK-035 |
| ENG-001 工程规范 | P2 VERIFIED | 仓库基线、贡献流程和预检分散。减少环境差异 | M0 GOV-001–006 |
| ENG-002 文档治理 | P2 VERIFIED | 多轮设计与发布语义交叠。提供可查证的现行契约 | M0 GOV-007–012 |
| ENG-003 遗留与发布 | P2 VERIFIED | 旧入口和发布事实分散。保护历史数据与证据 | M0 GOV-013–018 |
| ENG-004 路由职责 | P2 TODO | 质量路由包含业务编排。降低修改入口的回归风险 | M4 TASK-023 |
| ENG-005 前端职责 | P2 TODO | app.js 集中管理页面和会话。隔离异步状态 | M4 TASK-029–030 |
| ENG-006 性能 | P2 PENDING | 详情会遍历证据。先量化大项目成本 | M4 TASK-027 |
| ENG-007 错误恢复 | P2 PARTIAL | 阻断后缺少下一步。帮助用户保留输入并恢复 | M4 TASK-032 |
| ENG-008 发布文档 | P2 PARTIAL | 多处能力声明需要随发布同步。明确支持边界 | M5 TASK-036 |
| QA-024 受控 AgentRun | P1 TODO | 既有 1.0 计划尚缺运行状态机与受限动作。让用户可观察、可审批、可停止 | M5 AI-001–008 |

<a id="m0"></a>

## M0 工程和文档治理

| Task · 名称 | 优先级 | 状态 | 前置 | 实施范围 | 验收与验证 |
| --- | --- | --- | --- | --- | --- |
| GOV-001 工程基线 | P0 | DONE | — | 查分支、未提交内容、版本、入口、exports、脚本与测试环境 | 对照 git status、两类 diff、包清单和启动结果，原有工作未混入 <br>**2026-12-25 DONE**：确认 `develop`、基线 `v0.8.2`、未提交规划改动与实现改动分区；`package.json` 仅暂存本轮字段，原有工作保留。 |
| GOV-002 协作规范 | P1 | DONE | GOV-001 | AGENTS.md 明确模块、分支、质量规则和文档维护职责 | 逐项比对实际脚本与 CI，移除冲突指令 <br>**2026-12-25 DONE**：AGENTS 与脚本/CI 对齐，加入 `npm run check`、文档检查、历史核销和未提交改动约束。 |
| GOV-003 贡献指南 | P1 | DONE | GOV-002 | CONTRIBUTING.md 整合安装、开发、提交、验证和 PR 约定 | 从双语 README 可访问指南，干净环境按指南能启动及执行测试 <br>**2026-12-25 DONE**：新增 `CONTRIBUTING.md`，双语 README 可访问；包含环境、测试、提交、PR 清单和发布步骤。 |
| GOV-004 语法检查 | P1 | DONE | GOV-001 | scripts/check-syntax.js 收集正式代码和适用测试，用 Node 原生检查 | npm run check:syntax 正常通过，临时坏样例非零退出 <br>**2026-12-25 DONE**：新增 `scripts/check-syntax.js`、`test/unit/check-syntax.test.js`；129 个文件 PASS，坏样例非零退出。 |
| GOV-005 CI 精简 | P1 | DONE | GOV-004、GOV-006、GOV-012 | .github/workflows/test.yml 接入预检，隔离验证两个外部 Checkout | 无外部仓库对照运行及远端 CI 均通过后才移除，失败产物仍可下载 <br>**2026-12-25 DONE**：workflow 在外部 Skills Checkout 前运行 `npm run check`，测试 env 仅在测试步骤注入，失败产物仍上传；未移除外部 Checkout。当前分支未推送，远端新 workflow CI NOT_RUN；既有 v0.8.2 CI run 51028130626/51038818815 成功。 |
| GOV-006 npm 包范围 | P1 | DONE | GOV-001 | 核查 files、bin、exports、preset、流程图、原型和测试脚本 | npm pack --dry-run 与临时安装验证入口和资源，开发文件不随包交付 <br>**2026-12-25 DONE**：85 files；临时安装后 bin 链接、README 资源、`/api/app-info` 和首页 200 PASS；未包含 test/.github/data。 |
| GOV-007 文档索引 | P1 | DONE | GOV-001 | docs 两级 README 指向唯一版本、需求、使用、测试及历史来源 | 逐条验证导航，现行与历史入口分区清楚 <br>**2026-12-25 DONE**：两级 README 补当前实现契约、迭代入口与历史核销；`check:docs` 306 个本地链接 PASS。 |
| GOV-008 双语说明 | P1 | DONE | GOV-007 | 对照实际入口修订 README 和指南中的计划、安装、宿主边界 | 中英文同序对照，未提供的 API 不写为可用 <br>**2026-12-25 DONE**：双语 README 同步新命令、API 限制、文档入口和本轮 357/192 测试事实；版本徽标与双语交叉入口检查 PASS。 |
| GOV-009 架构与决策 | P1 | DONE | GOV-007 | architecture.md 归并运行形态、存储、会话、证据和关键决策 | 沿 lib、server、public 实现核对调用路径，区分现状与目标 <br>**2026-12-25 DONE**：新增 `docs/architecture.md`，覆盖运行形态、存储恢复、质量事实链、信任边界和未完成边界。 |
| GOV-010 API 契约 | P1 | DONE | GOV-007 | api.md 从真实路由整理模型、归属、版本、错误及退役接口 | 按方法和路径对照 API 测试，草案单列，未实现接口不计入现状 <br>**2026-12-25 DONE**：新增 `docs/api.md`，按真实路由整理版本/错误/退役入口；未实现能力单列，并与 API 测试对照。 |
| GOV-011 历史核销 | P1 | DONE | GOV-007、GOV-016 | 覆盖基线 74 个 docs 文件，重点核查 29 份计划、9 份规格和 8 份评审 | 在现有索引记录 Keep / Update / Merge / Archive / Delete / Pending，遗留项映射 ID，保留原始验证依据 <br>**2026-12-25 DONE**：新增 `2026-12-25-documentation-audit.md`；74 份全覆盖，Keep 29、Update 7、Merge 5、Archive 32、Pending 1、Delete 0。 |
| GOV-012 文档检查 | P2 | DONE | GOV-007、GOV-008 | scripts/check-docs.js 校验本地路径、版本与双语入口 | npm run check:docs 通过且断链样例失败，区分仓库与包内链接 <br>**2026-12-25 DONE**：新增脚本与 3 个单测；仓库 83 md/306 links PASS，坏样例/版本不一致非零退出；包内 12 md/177 links PASS，32 个仓库专用链接单列。 |
| GOV-013 废弃实现 | P2 | DONE | GOV-001 | 查 store.js 的旧会话函数、CONV_DIR、兼容消费方 | 检索调用方，验证 410 和历史数据保留。未确定项列 Pending <br>**2026-12-25 DONE**：检索无新调用方；新增 API 测试验证 chat/stop/conv/settings 返回 410 且旧 conv 文件保留；旧辅助函数删除列为 Pending。 |
| GOV-014 生成物与配置 | P2 | DONE | GOV-006、GOV-011 | 核对原型、截图、安装脚本和忽略规则 | 比较引用、打包及 Git 清单，未经确认不删除不明文件或用户数据 <br>**2026-12-25 DONE**：原型、截图、启动/安装脚本和 `.gitignore` 已核对并记入审计文档；未删除文件或用户数据；原型去留列 Pending。 |
| GOV-015 发布规范 | P1 | DONE | GOV-003、GOV-006 | 在贡献指南统一 package、lock、变更记录和发布步骤 | 用当前版本演练检查；Tag、npm、Release、CI、远端 SHA 分别取证 <br>**2026-12-25 DONE**：`CONTRIBUTING.md` 统一当前版本预检与发布/回滚步骤；本地演练 PASS。v0.8.2 事实：npm 0.8.2、Tag 提交 8413638、GitHub Release 已发布、CI run 51028130626/51038818815 success、远端 master/develop SHA 8413638；未执行发布动作。 |
| GOV-016 统一需求池 | P0 | DONE | GOV-001 | 合并两轮审查、#27 和现有路线，按 ID 关联代码与测试 | 本页已建；逐条复核来源、状态和遗漏项，校验 62 个唯一任务与依赖 <br>**2026-12-25 DONE**：62 个唯一任务、依赖与 M0–M5 数量校验 PASS；需求与任务映射已更新。 |
| GOV-017 版本路线 | P1 | DONE | GOV-016 | 在原版本地图维护里程碑、DoD、候选版本和暂缓原因 | 已写入 M0–M5；与历史版本、1.0 规格及任务分组交叉复核 <br>**2026-12-25 DONE**：Roadmap 数量 62、合计 91 人日与 Backlog 一致；依赖和循环检查 PASS。 |
| GOV-018 治理复核 | P0 | DONE | GOV-005、GOV-009、GOV-010、GOV-013、GOV-014、GOV-015、GOV-017 | 汇总已落地治理和保留项，复核改动边界 | npm run check、npm test、打包预检、git diff --check 和最终 Git 状态均记录 <br>**2026-12-25 DONE**：M0 前置均已完成；`npm run check`、`npm test` 357/192、打包 89 files、临时安装启动、`git diff --check` 与 Git 状态已核验；未删除历史文档/用户数据，P0 批次实现提交 `5e7274d` 保留。 |

<a id="m1"></a>

## M1 质量正确性

**复现起点**（基线 8413638，隔离数据）。在同一项目创建来源相同的 A、B，仅给 B 添加计划、受控通过运行并归档证据。调用 `server/quality/http-routes.js` 的门禁评估，A 也得到 PASS；为 B 建立下一版计划后旧运行仍可通过，报告把运行 ID 识别成缺失证据。再次从原 v1 派生可得到两个当前 v2。另在 `analysis.js` 保存省略 risks 的结果，已确认风险被清空，已提交请求更新版本后可再次保存。TASK-001 已把这些观测固定为回归场景。会话乱序、插件回滚与例外过期先按代码审查风险验证。

| Task · 名称 | 优先级 | 状态 | 前置 | 实施范围 | 验收与验证 |
| --- | --- | --- | --- | --- | --- |
| TASK-001 业务回归基线 | P0 | DONE | GOV-001 | 扩展 test/helpers/quality-fixtures.js，构造同源双任务、旧计划、已确认风险及真实报告引用 | 先在基线复现各缺陷，随对应修复提交回归，合入前确认修复及回归同时通过 <br>**2026-12-25 DONE**：`quality-fixtures.js` 新增双任务/计划/已确认风险 helper；相关回归先失败、修复后通过。 |
| TASK-002 运行归属 | P0 | DONE | TASK-001 | test-runner、harness-execution 写任务 ID，gate-facts 按任务筛选，旧运行经 planId 解析 | gate-facts 与 API 验证 A 无运行、B 通过时 A 阻断，反向失败不串任务，归属不明只留历史 <br>**2026-12-25 DONE**：`gate-facts` 与 `http-api` 覆盖上述路径；Local/Host provenance 均写任务 ID。 |
| TASK-003 门禁事实 | P0 | DONE | TASK-002 | 从 http-routes 抽出 buildGateFacts，独立读取当前计划、配置、回归集、风险和证据 | gate-facts 验证相同输入稳定，删除或更新配置不回填历史版本 <br>**2026-12-25 DONE**：新增 `server/quality/gate-facts.js`；当前计划/配置/回归集变化使旧运行 stale。 |
| TASK-004 计划版本链 | P0 | DONE | TASK-001 | test-plan 只允许活动版本派生，异常历史保留待核查 | test-plan、http-api 验证 v1 再次派生返回 409，发现重复 v2 时明确报告冲突 <br>**2026-12-25 DONE**：`test-plan`、`http-api` 覆盖唯一初始版本、仅当前版本派生、旧版本 409、重复 v2 冲突。 |
| TASK-005 执行快照 | P0 | DONE | TASK-003、TASK-004 | provenance 统一 Local、Host、Imported 的适用字段、稳定顺序及失效原因，预留正文摘要 | provenance 验证任务、来源、commit、计划、配置变化均识别，旧数据不补造事实 <br>**2026-12-25 DONE**：新增 `provenance.js`；任务/来源/commit/计划/配置/摘要变化识别，旧记录不补字段。 |
| TASK-006 人工风险保护 | P0 | DONE | TASK-001 | analysis 合并候选风险，保留未提交字段，隔离人工决定，统一 HTTP 与工具处置 | quality-analysis、quality-tools 验证省略风险或伪造处置字段都不能清除已确认 critical 风险 <br>**2026-12-25 DONE**：保留已确认 critical 与未提交字段；AI 候选伪造处置被忽略；HTTP/工具共用决定逻辑。 |
| TASK-007 分析请求生命周期 | P0 | DONE | TASK-006 | 仅允许 pending 按原始版本和来源提交一次，校验结构并记录拒绝原因 | quality-analysis 验证重放、改 revision、来源变化和非法结构均不改正文，拒绝审计可查 <br>**2026-12-25 DONE**：pending 请求仅提交一次；结构/版本/来源校验失败不改正文并写拒绝审计。 |
| TASK-008 重试有效性 | P0 | DONE | TASK-005 | gate、test-run、harness-execution 按同一范围关联重试和历史尝试 | quality-gate 验证失败后有效重跑可恢复，最新失败、换计划或不同范围不能借旧 PASS <br>**2026-12-25 DONE**：`gate-facts` 覆盖失败后通过恢复、最新失败阻断、换计划/配置/回归集或摘要不借旧 PASS。 |
| TASK-019 门禁例外 | P1 | DONE | TASK-003 | gate 和读取路由保留原始检查，追加例外，按读取时间计算有效状态 | gate-decision 固定时钟检验到期、不可豁免和历史展示，接受例外最高 WARN <br>**2026-12-25 DONE**：`presentGate` 按读取时间投影例外并保留原始 checks/verdict；GET gate、项目详情、趋势和报告使用有效状态，旧已豁免记录可还原；`quality-gate`、`gate-trend`、`http-api` 覆盖到期、不可豁免和最高 WARN。 |
| TASK-020 报告追溯 | P1 | DONE | TASK-019 | gate、report 区分运行、证据、风险、需求及缺陷引用，兼容旧记录 | quality-report 用真实门禁生成报告，正常运行无虚假缺失告警，损坏证据仍提示 <br>**2026-12-25 DONE**：gate 输出 typed references/runRefs/riskRefs；报告区分五类引用并兼容旧 `evidenceRefs` 中的运行 ID；`quality-report` 覆盖无虚假告警、损坏证据告警与例外投影。 |
| TASK-028 项目与会话切换 | P1 | DONE | — | app.js 对加载请求编号，忽略迟到响应，发送前核对项目、会话和附件归属 | assistant、dsh-attachments E2E 覆盖逆序、失败、上传中切换，旧会话无误发 <br>**2026-12-25 DONE**：`loadChat` 使用 turnToken 丢弃迟到响应/错误；DSH 初始化与发送核对 token、项目、会话和附件归属；`dsh-attachments`、`assistant` E2E 覆盖失败、延迟和上传中切换及弹页关闭。 |
| TASK-031 插件生命周期 | P1 | DONE | — | lib/index.js 和 client.js 回滚半初始化资源，关闭 SSE，区分主框、全屏与弹页 | plugin-context、client-runtime 模拟第二或第三次注册失败，重载无残留，返回宿主来源正确 <br>**2026-12-25 DONE**：路由注册失败回滚已注册路由、hook、prompt 与 server；`closeQaBench` 结束 SSE；主框/全屏关闭消息分开，弹页自行关闭；`plugin-context`、`client-runtime`、`sse`、`server-close`、`assistant` 验证。 |

<a id="m2"></a>

## M2 用例、计划与执行

| Task · 名称 | 优先级 | 状态 | 前置 | 实施范围 | 验收与验证 |
| --- | --- | --- | --- | --- | --- |
| TASK-009 用例模型 | P0 | DONE | TASK-001 | testcase、seed、tools、test-plan 统一新旧用例正文与状态结构 | migrations、quality-tools 验证旧用例按 revision 1 和空历史读取，新入口一致 <br>**2026-12-25 DONE**：新增 `testcase` 模型；旧用例补 revision 1/空历史，seed、tools、test-plan 统一。 |
| TASK-010 正文 PATCH | P0 | DONE | TASK-009 | 按 #27 实现 PATCH /api/projects/:projectId/testcases/:testcaseId，限制字段并追加前后值 | http-api 验证 200、400、404、409，未变更不增版本，不能覆盖历史 <br>**2026-12-25 DONE**：PATCH 与 `testcase` 测试覆盖白名单、400/404/409、无变更不增版本、字段前后值记录。 |
| TASK-011 初始计划 API | P0 | DONE | TASK-004、TASK-009 | POST /api/projects/:projectId/test-plans 校验归属、非空、去重，保存审计与事件 | http-api 验证 201 draft v1、空集 400、越界 404、重复 409，未经评审禁止预览 <br>**2026-12-25 DONE**：POST 初始计划 API 覆盖 201 draft v1、400/404/409、去重、审计与 SSE。 |
| TASK-012 自动化目标 | P0 | DONE | TASK-009、TASK-011 | execution-profile、test-runner 分开维护目标绑定和正文，统一 cwd 与真实文件解析 | execution-profile、test-runner 验证混合目标逐条显示缺口，文件通过不等于所有用例通过 <br>**2026-12-25 DONE**：逐用例目标解析与 cwd 真实文件校验；预览显示缺口并阻止部分运行。 |
| TASK-013 正文摘要 | P0 | DONE | TASK-005、TASK-010、TASK-012 | 选中用例 ID、版本、正文与目标稳定摘要贯通预览、启动、运行、证据和门禁 | test-runner、quality-gate 验证编辑后预览失效，运行后编辑阻断，重跑恢复，旧数据无伪造摘要 <br>**2026-12-25 DONE**：定义摘要进入预览、运行、证据和门禁；覆盖预览失效、运行后编辑阻断、旧摘要不伪造。 |
| TASK-014 人工执行 | P1 | DONE | TASK-009、TASK-011 | 确认可信等级后记录版本、实际结果、人员标签、时间、证据和缺陷引用 | API 覆盖通过、失败、阻塞、跳过，报告区分人工记录与受控自动化 <br>**2026-12-25 DONE**：新增独立 `manualExecutions` 领域与 POST/GET API，显式确认 `manual-attested`，记录用例 revision、四种结果、操作者、时间及校验后的证据/缺陷引用；报告返回人工记录、汇总和正文过期标记，不计入受控运行；证据清理保护人工引用。`manual-execution`、`quality-report`、`http-api`、`evidence-retention` 验证。 |
| TASK-015 计划工作台 | P1 | DONE | TASK-010、TASK-011、TASK-012、TASK-013、TASK-014 | 确认双语原型后接入正文编辑、范围选择、评审、版本、目标与运行预览 | test-execution E2E 不改 Store 即可完成计划到执行；对照深浅主题、窄屏和嵌入基线 <br>**2026-12-25 DONE**：质量任务详情新增「测试计划与执行」区，覆盖新建用例、范围选择、正文编辑、人工结果、计划评审、新版本、运行预览与本地启动；`test-execution` E2E 从新建项目到 passed 运行全程走公开入口，`visual-contract` 验证深色、390px 窄屏与嵌入布局模拟。 |

<a id="m3"></a>

## M3 回归、门禁与交付

| Task · 名称 | 优先级 | 状态 | 前置 | 实施范围 | 验收与验证 |
| --- | --- | --- | --- | --- | --- |
| TASK-016 回归执行 | P1 | DONE | TASK-005、TASK-012 | 预览明确回归集归属、ID、版本和实际范围，Local 与 Host 传递适用字段 | failure-regression、harness-execution 验证排除项变更使预览失效，匹配新版本执行后恢复 <br>**2026-12-25 DONE**：预览/运行记录 `regressionSet`、实际 `testcaseIds`，排除/重算使旧预览失效，全部排除不回退 profile 目标；Local provenance 与 Host 请求/映射传递回归集 ID/版本并拒绝过期 Host 请求，运行重跑可恢复门禁。`test-runner`、`gate-facts`、`harness-execution` 验证。 |
| TASK-017 选择依据 | P1 | DONE | TASK-016 | regression 根据需求、风险、缺陷、历史失败给出纳入理由，保存排除原因 | failure-regression 验证可解释的子集，依据不足时明确标注全量降级 <br>**2026-12-25 DONE**：计算回归集追加逐用例 `reasons`（需求关联、sourceRiskIds/风险标签、未关闭缺陷关联和历史失败运行），`selection.mode` 标记 targeted/full-fallback/empty，依据不足时写 `fallback:insufficient-basis`；排除仍保留操作者与理由。 |
| TASK-018 结项策略 | P1 | DONE | TASK-003、TASK-008、TASK-016 | 确认发布范围、归档和无运行策略，统一任务聚合与项目 transition | quality-gate、http-api 覆盖无运行、未解决失败、重跑、历史项目，普通归档不标成已验证放行 <br>**2026-12-25 DONE**：新增按任务聚合的 `evaluateProjectClosure`，release 需范围内任务在当前事实下 PASS（无运行/未解决失败阻断，重跑通过可恢复；无任务时回退项目级历史判定）；archive 允许但记录 `archive-unverified`/`verified:false` 与质量阻断信息，历史关闭无 closure 为 `legacy-unverified`；transition 与概览归档入口记录范围和原因，项目卡/详情区分标签。`project-closure`、`http-api`、`project-detail` E2E 验证。 |
| TASK-021 规则版本 | P1 | DONE | TASK-013、TASK-016、TASK-018、TASK-020 | gate 标识规则版本，记录关键失败、覆盖、风险及未关闭缺陷的事实依据 | quality-gate、gate-trend 验证规则组合及版本切换，历史记录不重写 <br>**2026-12-25 DONE**：新增 `gate-rules-v2`（在 v1 五项上增加未关闭缺陷与需求覆盖）和 `factBasis`（关键运行/覆盖/风险/缺陷引用），evaluate API 可显式选 v1/v2、默认 v2，门禁与趋势保留历史 `rulesetVersion`；未知版本 400。`quality-gate`、`gate-trend`、`http-api` 验证。 |
| TASK-022 共享业务操作 | P1 | OPEN | TASK-006、TASK-010、TASK-011 | 将风险决定、用例更新、计划操作收敛到领域函数，入口仅转换参数 | http-api、quality-tools 对照已有共同入口的冲突、审计、事件；不新增 #27 专用工具 |
| TASK-033 真实业务回归 | P1 | OPEN | TASK-015、TASK-017、TASK-021 | 补全 test-execution 和 quality-gate 浏览器流程，走公开入口 | E2E 覆盖执行到报告、编辑失效、失败回归、双任务、再分析、中断恢复与例外到期 |
| TASK-034 跨入口契约 | P1 | OPEN | TASK-022 | 对 HTTP 和 DSH 共用行为参数化测试，比较业务结果及版本 | http-api、dsh-tools 校验白名单、冲突、历史兼容，只有协议与来源差异 |

<a id="m4"></a>

## M4 工程可靠性

| Task · 名称 | 优先级 | 状态 | 前置 | 实施范围 | 验收与验证 |
| --- | --- | --- | --- | --- | --- |
| TASK-023 路由拆分 | P2 | OPEN | TASK-022 | 按任务、计划、执行、证据、门禁逐段迁移 http-routes，复用错误映射 | 每段运行 http-api、harness-execution-api，原 URL、状态码及响应结构一致 |
| TASK-024 关键持久化 | P1 | OPEN | — | store 区分普通延迟保存和关键提交，保证关键成功响应前完成原子落盘，明确失败恢复 | store、http-api 注入写入失败和立即重启，审批、门禁和运行终态可恢复，失败不报成功 |
| TASK-025 迁移和诊断 | P1 | OPEN | TASK-004、TASK-009、TASK-024 | migrations 增加备份与只读异常检查，识别孤立引用、重复版本和异常关联 | migrations 重复升级旧 Fixture 结果一致，无法无损处理项仅报告，原记录与证据可查 |
| TASK-026 审计和事件 | P1 | OPEN | TASK-022、TASK-024 | 统一提交后发送 SSE，携带项目、实体和版本，断线后刷新当前状态 | sse、workbench-reconnect 验证事件后可读，失败无成功事件，重连状态一致 |
| TASK-027 证据性能 | P2 | OPEN | TASK-024 | 测量 100、1000、10000 条用例和不同产物量下的详情、门禁、保存耗时，再决定是否合并重复校验 | 同环境记录基线与结果，evidence 验证正式门禁仍发现损坏；无瓶颈时记录不改理由 |
| TASK-029 前端基础模块 | P2 | OPEN | TASK-028 | 逐步提取 API、导航、SSE 和项目加载，保留原生 ESM 及现有 DOM | workbench-reconnect、visual-contract E2E 验证无重复监听、界面无回归 |
| TASK-030 功能模块 | P2 | OPEN | TASK-029 | 逐段拆出首页、详情、看板日历、质量执行、交付、会话和设置的初始化与销毁 | 对应功能 E2E 逐段回归，反复导航无重复请求和过期渲染 |
| TASK-032 恢复引导 | P2 | OPEN | TASK-015、TASK-028 | 确认交互后区分计划缺失、目标错误、证据失效、宿主不可用及版本冲突 | 双语 E2E 验证可定位下一步、保留输入、键盘操作和窄屏布局 |

<a id="m5"></a>

## M5 受控 AI-Native 工作流

| Task · 名称 | 优先级 | 状态 | 前置 | 实施范围 | 验收与验证 |
| --- | --- | --- | --- | --- | --- |
| TASK-035 CI 与宿主矩阵 | P1 | OPEN | TASK-031、TASK-033 | 区分 Node 18 运行兼容、Node 20 CI、高版本、独立 Chromium、统一 `qa` bundle 与具体 Provider | 记录各环境版本、安装、启动、卸载、重连和执行证据，模拟与真机分列 |
| TASK-036 双语发布文档 | P1 | OPEN | GOV-015、TASK-021、TASK-034、TASK-035、AI-007 | 同步 README、指南、API、架构、版本地图与变更记录，说明自报标签与身份验证的区别和未支持项 | 链接及打包检查通过，中英文状态与实际发布候选一致，不提前更新发布事实 |
| AI-001 AgentRun 状态机 | P1 | OPEN | TASK-025 | server/agent/runtime.js 定义运行、等待、完成、失败、终止及迁移 | agent-runtime 验证非法转换、终态不可再执行、重复停止和旧项目读取 |
| AI-002 动作白名单 | P1 | OPEN | AI-001、TASK-022 | server/agent/actions.js 仅调用已授权领域操作，核对项目、任务、版本和引用 | agent-actions 验证未知动作被拒，合法操作复用领域约束，不直写 Store 或任意执行命令 |
| AI-003 审批边界 | P1 | OPEN | AI-002 | 风险接受、例外、发布及敏感动作停在 approval_required，记录来源，拒绝或取消后停止 | agent-actions 验证自报标签不能自行授权；无可信确认途径时保持等待 |
| AI-004 执行限制 | P1 | OPEN | AI-001 | 限制预算、步数、超时，支持用户中止和中断恢复 | agent-runtime 模拟各上限、重启与主动停止，终止后不派发新动作 |
| AI-005 审计和引用 | P1 | OPEN | AI-002、TASK-026 | 记录输入、决定、运行、证据和门禁引用，区分建议与执行，控制敏感信息 | agent-actions 检查可追溯、脱敏、缺证据及未执行时不得报 PASS |
| AI-006 运行界面 | P1 | OPEN | AI-003、AI-004、AI-005 | 确认原型后展示目标、进度、待审动作、拒绝、停止及依据，支持独立降级 | 双语页面和宿主嵌入视觉验收，停止与拒绝均可观察 |
| AI-007 全链路验收 | P1 | OPEN | AI-006、TASK-033 | ai-native-workbench 与 dsh-panel-lifecycle 从任务、分析、计划走到执行、证据、门禁和决定 | 分开验证模拟与固定宿主，覆盖不可用、冲突、过期、拒绝、预算、停止、重连 |
| AI-008 发布评估 | P1 | OPEN | AI-007、TASK-035、TASK-036 | 按 1.0 原计划复核首次使用、迁移、降级、宿主与审批，给出 GO 或 NO-GO | 逐项关联环境和结果，必验项缺证据不能 GO；发布动作另行授权 |

<a id="later"></a>

## 长期候选

以下均为 P3 / PENDING，依赖 M5 验收，不占用本期 62 个任务。来源及能力边界见 [Post-1.0 路线](https://github.com/naodeng/dsh-qa/blob/8413638516ec687fc4d3c27a5a6bbb51d8d02032/docs/quality-workbench/post-1.0-capability-roadmap.md)。达到触发条件后先验证价值，再决定是否进入实施计划。

| ID · 方向 | 延后原因与启动条件 | 首次验证 |
| --- | --- | --- |
| EXP-001 Quality Obligation | 先稳定需求到证据链，再推导变更验证义务 | 用历史变更对照人工范围，记录漏项 |
| EXP-002 Evidence Graph | 现有引用未证实有复杂查询瓶颈 | 对比同一追溯查询的正确性和耗时 |
| EXP-003 Adapter Ecosystem | 等多个真实 Provider 出现重复接入需求 | 两个适配器共用契约测试且保留能力差异 |
| EXP-004 Policy Engine | 先稳定现有规则，再判断配置化收益 | 回放旧报告并验证规则版本隔离 |
| EXP-005 Multi-Agent QA | 单 Agent 尚待验收，先确认独立协作收益 | 比较相同任务的质量、成本和冲突 |
| EXP-006 Autonomous QE | 需独立评估和明确授权边界 | 在隔离环境验证停止、审批和失败恢复，不自动发布 |
