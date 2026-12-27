# dsh-qa 版本语义与路线边界

本文是当前版本路线的唯一索引。它区分已发布事实、历史质量域计划和当前实施中的 Harness 集成路线；不把计划、代码存在或局部测试结果写成正式 Release。

当前工作入口为 [M0–M5 Roadmap](#roadmap) 和 [统一 Backlog](./backlog.md)。下文保留历次发布语义和验收边界。

## 1. 当前发布基线

当前发布基线是 `v0.8.3`。本版统一 QA 预设，恢复旧 QA 会话并扩展测试计划、执行与回归流程。`v0.8.2` 修复 QA Skills 官网卡片结构变化导致的目录解析问题；`v0.8.1` 修复了 DSH Harness `0.3.0-rc.1` 的模型目录 RPC 兼容问题；`v0.8.0` 的 v6 工作台界面改版记录见 [CHANGELOG.md](../../CHANGELOG.md)。npm、Git tag、GitHub Release 与宿主兼容性仍作为独立交付事实记录。

下面这些事实不能混为一谈：

- 代码或历史实现状态文档记录了什么。
- 本轮针对改动重新运行了哪些测试。
- npm、Git tag、GitHub Release 或宿主兼容性是否已经交付。

`0.5.0 Native Harness Panel Integration` 已完成并发布；`0.5.1` 作为兼容性修订版完成 Harness 0.1.7 preset bundle 迁移、Panel popout/frame readiness 修复，并在 `qa` bundle 上完成真实 Host Smoke `6 passed`。`quality-control` 独立 bundle 的真实宿主运行仍不在本次验证范围内。

`0.5.2` 作为工作台体验修订版增加设置弹窗、双语项目元信息、版本更新提示和分页版本迭代，并移除不再需要的主题与工作区宽度预设；`quality-control` 独立 bundle 的真实宿主运行仍不在本次验证范围内。

`0.5.3` 作为工作台整理版完成 Quiet Studio 视觉调整、项目目录与测试入口归档，修复应用初始化期间页面选择被覆盖的问题，并移除 README 中过时的展示图片；`quality-control` 独立 bundle 的真实宿主运行仍不在本次验证范围内。

`0.5.4` 作为 Harness 0.1.7 兼容性修订版，为 `quality-control` 的 `dsh-plan-mode` 补齐必需的非空 `section` 配置；独立 bundle 的真实宿主运行仍不在本次验证范围内。

`0.6.0` 作为 Native QA Execution 与 Action Desk 发布版，提供受控 Host 执行、生命周期与证据持久化、canonical Action Queue 和首页行动台；具体外部 provider 的真实执行不由本次发布自动推定为通过。

`0.7.0` 作为 AI Quality Intelligence 首个可验证切片发布，提供基于已保存质量事实的确定性 Insights、可审计人工决策和证据边界；它不替代 Gate、人工审批或外部 provider 的真实执行验收。

`0.7.1` 作为工作台可读性与可访问性修订版发布，统一功能性文字的最小可读字号，修复 Focus Canvas 浅色主题对比度、协作侧栏内边距和日历语义标题；它不改变质量事实、执行边界或 DSH provider 验收边界。

`0.7.2` 作为 DSH 历史会话与 Harness 兼容性修订版发布，恢复同一项目空间中历史对话的发现、保留、排序与渲染，支持 `dsh-v0.2.0-rc.2` `qa` Host Smoke，并补充官方 macOS 客户端安装指引；它不改变质量事实、执行边界或 `quality-control` 独立 bundle 的宿主验收边界。

`0.7.3` 作为宿主弹窗兼容性修订版发布：当桌面端拦截独立弹窗时，在当前页面显示全屏工作台，并可通过关闭按钮或 `Esc` 退出；同时提供中英文使用指南。它不改变质量事实、执行边界或 provider 验收边界。

`0.7.5` 作为 QA 工作台体验与 DSH 集成修订版发布：增加 QA Skills 仓库目录及安装状态管理、DSH 原生对话图片附件和会话恢复交互，并改进工作台布局与自动化覆盖。它不改变质量事实、执行边界或 provider 验收边界。

`0.7.6` 作为项目详情工作区修订版发布：整合项目概况、需求—用例追溯、质量任务、缺陷风险、证据交付和动态排期，并改善窄屏导航与返回体验。它不改变质量事实、执行边界或 provider 验收边界。

`0.8.0` 作为 v6 工作台界面改版发布：更新首页、看板、日历、Skills 和项目详情，增加命令面板、统一新建入口、月/周/日视图及项目风险检查器，并修复日期时区、里程碑排序和英文无障碍标签问题。它不改变质量事实、执行边界或 provider 验收边界。

`0.8.1` 作为 DSH Harness 0.3.0-rc.1 兼容性修订版发布：模型目录调用切换到 `models/catalog`，修复旧 `session/modelCatalog` 路由退役后首页加载失败的问题。该版本不改变质量事实、执行边界或 provider 验收边界。

`0.8.2` 作为 QA Skills 目录解析修复版发布：适配官网卡片结构调整，恢复官网技能目录展示，并使版本历史测试不再依赖固定首行版本。该版本不改变质量事实、执行边界或 provider 验收边界。

`0.8.3`（2026-12-27）整合测试计划、人工执行、按范围回归与项目关闭，并修复 Harness 0.4.0-rc.1 的 QA 会话恢复。升级说明见 [GitHub Release](https://github.com/naodeng/dsh-qa/releases/tag/v0.8.3)，包版本见 [npm](https://www.npmjs.com/package/dsh-qa/v/0.8.3)。

## 2. 当前有效路线

```text
v0.4.0 已发布：Quality Evidence + Quality Gate
        ↓
v0.4.1 Harness 0.1.6 Compatibility（历史基线）
        ↓
0.5.0 Native Harness Panel Integration（已发布，宿主 `5/6` 通过；插件卸载与恢复已人工验证）
        ↓
0.6.0 Native QA Execution & Action Desk
        ↓
0.7.1 Workbench readability and accessibility patch
        ↓
0.7.2 DSH history and Harness 0.2.0-rc.2 compatibility patch
        ↓
0.7.3 In-app fullscreen workbench fallback and bilingual user guides
        ↓
0.7.5 QA Skills catalog, DSH chat attachments, and workbench refinements
        ↓
0.7.6 Project detail workspace
        ↓
0.8.0 Workbench v6 redesign
        ↓
0.8.1 DSH 0.3.0-rc.1 model catalog compatibility
        ↓
0.8.2 QA Skills website catalog parsing fix
        ↓
0.8.3 QA session recovery and test execution
        ↓
1.0.0 AI-Native QA Workbench
        ↓
Post-1.0：Quality Obligation、Evidence Graph、Adapter、Policy、Multi-Agent、Autonomous QE
```

`0.9.0` 暂不作为当前发布节点。此前 `2026-09-08-workbench-0.8.0.md` 中独立的变更与回归计划，以及行动台、对话工作台和证据与交付体验计划，仍保留为历史草案；这些草案不是当前 `0.8.0` 的发布范围。

<a id="roadmap"></a>

## M0–M5 迭代路线图（Roadmap）

从 `v0.8.3` 到 `1.0.0` 采用六个内部里程碑。2026-12-25：M0 的 18 个任务、M1 的 12 个任务、M2 的 7 个任务全部关闭；M3 的 TASK-016、TASK-017、TASK-018、TASK-021 已完成，真实业务回归、跨入口契约与发布准备继续按 Backlog 推进。以下为初估，覆盖开发及对应测试，未扣除共享工作，也未计入外部宿主准备、产品决策和原型确认等待时间。每轮结束按证据重新估算，日期与版本不自动绑定。

| 里程碑 · 任务明细 | 范围 | 数量 | 人日 | 准入与交付 |
| --- | --- | ---: | ---: | --- |
| [M0 工程与文档](./backlog.md#m0) | GOV-001–018 | 18 | 14 | 核对工作区和版本，建立可复查的工程、需求和文档基线 |
| [M1 质量正确性](./backlog.md#m1) | TASK-001–008、019–020、028、031 | 12 | 16.5 | 基线明确即可先复现；M0 和 M1 验收后评估维护版本 |
| [M2 计划与执行](./backlog.md#m2) | TASK-009–015 | 7 | 12 | 复用 M1 版本约束，通过正式入口完成用例到执行 |
| [M3 回归与交付](./backlog.md#m3) | TASK-016–018、021–022、033–034 | 7 | 13.5 | 基于 M2 执行范围，验证失败、修复、回归到报告 |
| [M4 工程可靠性](./backlog.md#m4) | TASK-023–027、029–030、032 | 8 | 16 | 用 M3 契约和业务回归保护渐进重构、持久化与迁移 |
| [M5 受控 AI-Native](./backlog.md#m5) | TASK-035–036、AI-001–008 | 10 | 19 | 复用 M3 领域规则与 M4 审计恢复能力，形成 1.0 候选评估 |
| **合计** | **18 项治理、36 项产品和工程改进、8 项 Agent 工作** | **62** | **91** | 不含 Post-1.0 探索 |

### 首批执行与收尾

1. 先用 GOV-001 核对版本、工作区和测试边界。GOV-016、017 建立需求和路线映射，GOV-007、008 修正文档入口与能力声明。
2. GOV-002–004 收敛协作、贡献和语法检查。同步启动 TASK-001，以隔离数据重现双任务误判、重复版本及风险丢失，配套 TASK-002、004、006、007 分别修复。
3. GOV-009、010 对照实际代码梳理架构与接口。GOV-011 将历史遗留关联到需求 ID，再复核 GOV-016、017。其余任务按 Backlog 的直接依赖推进，GOV-018 汇总治理验收。
4. `v0.8.3` 纳入 #30 和 #31 的变更。升级前请阅读 [发布说明](../../CHANGELOG.md)，原 `quality-control` 会话需新建。后续里程碑仍按各自验收条件评估。

### 各里程碑完成条件（Definition of Done）

共同要求为按 [Backlog 维护约定](./backlog.md) 核对每项任务的证据，未执行、受阻或失败不得计入通过。实现改动须跑相关测试、`npm test` 与 `git diff --check`。涉及 UI 时先确认原型，在相同数据、状态、主题和视口下复核中英文及嵌入布局。涉及包内容时核验 `npm pack --dry-run` 和临时安装。任何延期都要写明需求 ID、影响和重新评估条件。

#### M0 · 可维护的工程基线

- 基线 74 个 docs 文件有去向；旧计划、规格和评审中未闭环内容能定位到需求或待确认项。保留历史证据及用户草稿，删除前核对影响并确认。
- 双语入口与实际能力一致，架构、接口、贡献及测试各有权威来源。静态检查、隔离 CI、打包及本地回归均留结果。

#### M1 · 可信的质量判断

- 同源任务互不借用执行结果；计划只有一个活动版本，旧计划和未解决失败不能通过。有效重跑能够恢复，历史记录保留。
- 已确认风险不被重分析抹去，已提交请求无法重放。过期例外失效，真实通过报告无错误缺失提示。
- 逆序响应、上传中切换和插件初始化失败均有回归；确认消息不串项目、服务和路由不残留。

#### M2 · 用户可完成的测试流程

- #27 正文更新、创建初始计划和证据失效分别验收。无需手改 Store，能通过正式入口维护用例、评审计划、预览并执行。
- 自动化遗漏可见。人工测试可信等级与交互原型确认后再实现扩展；报告区分人工结果与受控运行。正文变更使旧预览和结果失效，重新验证可恢复。

#### M3 · 可追溯的交付

- 回归集可解释选择和排除，版本与执行范围一致。明确普通归档、无运行项目和正式质量放行的处理策略后再修改结项逻辑。
- HTTP 与工具共用业务约束。公开入口覆盖正常、失败、修复、过期路径，报告可追溯到执行、证据、人工决定和规则版本。

#### M4 · 可恢复且可维护

- 写入失败不报告成功，关键记录在重启后可读。旧项目重复迁移无损，审计和 SSE 与已提交状态一致。
- 路由和前端分步拆分保持现有协议及视觉行为。提供同环境性能测量，任何优化都不能削弱正式证据验证。

#### M5 · 1.0 候选决策

- 对照 [1.0 实施计划](https://github.com/naodeng/dsh-qa/blob/8413638516ec687fc4d3c27a5a6bbb51d8d02032/docs/superpowers/plans/2026-09-15-workbench-1.0.0.md) 验证受限动作、审批、预算、超时、终止、脱敏与恢复。无证据不得输出正式 PASS，无可信确认途径不得自行批准。
- 验证首次使用、旧数据迁移、独立降级和双语完整流程。分别记录固定版本 qa、实际 Provider 和模拟结果；必验项无证据时给出 NO-GO，其他限制明确写入支持范围。
- 由 AI-008 汇总发布决定。正式发布另行授权，分别核实 npm、Tag、GitHub Release、CI 和远端 SHA。长期能力只进入 [P3 候选](./backlog.md#later)。

## 3. 版本边界

| 版本 | 状态 | 主题 | 本版核心问题 | 不提前承诺 |
| --- | --- | --- | --- | --- |
| `0.4.0` | Released | 质量证据与门禁 | 结果能否形成可信证据并支持交付判断？ | Harness 0.1.6 宿主兼容、官方 Panel API |
| `0.4.1` | Verified historical baseline | Harness 0.1.6 兼容性加固 | 当前 RPC、Session、Workbench 主路径能否在真实宿主跑通？ | 官方 Panel API 迁移 |
| `0.5.0` | Released: host `PASS_WITH_LIMITATION` | Native Harness Panel Integration | 如何通过官方 Slot/Panel 进入工作台，而不是寻找宿主 DOM？ | 测试执行智能化、AI 自动结论 |
| `0.5.3` | Released | Quiet Studio polish and project structure | 如何让工作台视觉、测试入口和项目文档保持安静、清晰且可维护？ | 测试执行智能化、AI 自动结论 |
| `0.5.4` | Released | Harness 0.1.7 quality-control loading fix | 如何让独立 quality-control bundle 在 Harness 0.1.7 中稳定加载？ | quality-control 真实宿主运行、测试执行智能化、AI 自动结论 |
| `0.5.2` | Released | Bilingual settings and release history | 如何让项目元信息、版本提醒和迭代记录在工作台内可见且可追踪？ | 主题与工作区宽度预设、测试执行智能化、AI 自动结论 |
| `0.6.0` | Released | Native QA Execution & Action Desk | 如何把 Execution Profile 接到 Browser Use、Computer Use 或 MCP，留下 TestRun/Evidence，并让用户立即看到需要处理的执行状态？ | 任意工具调用、无证据 PASS、AI 自动分析 |
| `0.7.0` | Released | AI Quality Intelligence | 如何从 Evidence、Failure、Regression 和 Gate 事实给出可解释建议？ | AI 直接改 Gate 或替代人工审批 |
| `0.7.1` | Released | Workbench readability and accessibility | 如何让质量工作台的功能文字、对比度和语义层级在不同屏幕上保持可读？ | 改变质量事实、执行边界或 provider 验收 |
| `0.7.2` | Released | DSH history and Harness 0.2.0-rc.2 compatibility | 如何在升级宿主后保留并展示同一项目空间中的历史 DSH 对话？ | 改变质量事实、执行边界或 quality-control 独立 bundle 宿主验收 |
| `0.7.3` | Released | In-app fullscreen workbench fallback | 桌面端拦截新窗口时，如何继续打开工作台？ | 改变质量事实、执行边界或 provider 验收 |
| `0.7.5` | Released | QA Skills catalog, DSH attachments, and workbench refinements | 如何联动 QA Skills 仓库并改善 DSH 对话与工作台体验？ | 改变质量事实、执行边界或 provider 验收 |
| `0.7.6` | Released | Project detail workspace | 如何在同一项目工作区查看状态、需求覆盖、行动项和交付？ | 改变质量事实、执行边界或 provider 验收 |
| `0.8.0` | Released | Workbench v6 redesign | 如何让核心 QA 工作流在桌面、平板和手机上更清晰、可访问且可操作？ | 改变质量事实、执行边界或 provider 验收 |
| `0.8.1` | Released | DSH 0.3.0-rc.1 model catalog compatibility | 如何在 DSH 升级后继续读取模型目录？ | 改变质量事实、执行边界或 provider 验收 |
| `0.8.2` | Released | QA Skills website catalog parsing fix | 如何在官网卡片结构调整后继续浏览 QA Skills 目录？ | 改变质量事实、执行边界或 provider 验收 |
| `0.8.3` | Released | QA session recovery and test execution | 如何恢复 QA 会话、执行测试计划并按范围回归？ | 真实 Provider 验收、自动发布 |
| `1.0.0` | Planned | AI-Native QA Workbench | 如何把 Panel、执行、智能分析和受控 Agent Loop 收束成可依赖主路径？ | 自动生产发布、无限权限自治 |

### 3.1 `0.4.1` 的验收边界

必须分别记录以下证据：

- 静态/契约检查：RPC 使用 slash endpoint 和当前 envelope，不重新引入已移除的 Remote Pair 或旧 API Proxy。
- 本地 Workbench 测试：preset、Session、model catalog、skills、commands、follow、prompt 的调用与错误处理。
- 真实 Harness 宿主冒烟：插件加载、QA preset 发现、Session create/rename/follow/prompt、模型、Skills、Commands、Workbench 加载、刷新和 reconnect。
- 文档事实：真实宿主矩阵已通过，因此 README 可以写入 `dsh-v0.1.6-alpha.1 tested`；这不等同于 npm、Git tag 或 GitHub Release 已公开发布。

`agent/created` 当前没有被 dsh-qa 核心路径直接使用，记录为后续自动创建质量任务时的兼容性关注点，不作为 0.4.1 的阻断项。

### 3.2 `0.5.0` 的架构边界

迁移目标是官方 Panel/Slot API：

```text
sidebar.panellist entry: id = dsh-qa
              ↓
root-scoped main keyed slot: key = dsh-qa
              ↓
QA Workbench iframe
```

必须移除或停止依赖：

- `sidebarCol`、`centerCol`、`logoRow`、`newSession` 等宿主 DOM selector。
- `MutationObserver` 自愈注入。
- `data-dsh-qa-active` 等自建激活状态和 `dsh-panel-activate` 互斥协议。

iframe、`/api/dsh-qa/workbench/`、返回 DSH 消息和独立模式仍可保留；迁移的是“如何被宿主挂载”，不是重写 Workbench 本身。

## 4. 历史质量域文档的解释

`docs/quality-workbench/2026-08-25-*` 记录的是早期质量域拆分：`0.2` 质量任务、`0.3` 受控执行、`0.4` 证据与回归、`0.5` 门禁与交付。它们是 v0.4.0 之前的设计/实施历史，不能覆盖本表的当前 Release 顺序。

尤其是 [2026-08-25-quality-workbench-0.5.0.md](../superpowers/plans/2026-08-25-quality-workbench-0.5.0.md) 已作为质量门禁历史计划完成并进入 v0.4.0 基线；当前 `0.5.0` 指 Native Harness Panel Integration，活动计划见 [2026-09-15-workbench-0.5.0.md](../superpowers/plans/2026-09-15-workbench-0.5.0.md)。

## 5. Post-1.0 边界

`Quality Intelligence` 已从原来的 Post-1.0 候选前移到 `0.7.0`。`1.0.0` 只建立受控、可审计的 AI-Native QA Workbench 主路径；完整的 Quality Obligation、Evidence Graph、Adapter Ecosystem、Policy Engine、Multi-Agent QA 和 Autonomous QE 仍进入 [Post-1.0 Capability Roadmap](./post-1.0-capability-roadmap.md)。

这些能力必须继续遵守：

- Evidence First：结论回到事实、规则和证据。
- Deterministic Before AI：确定性门禁不由模型覆盖。
- Draft Is Not Effective State：草稿经过人工确认、revision 和 digest 校验后才能生效。
- External Content Is Untrusted Data：需求、日志、测试输出和模型返回都不是系统指令。
