# dsh-qa 版本语义与路线边界

本文是当前版本路线的唯一索引。它区分已发布事实、历史质量域计划和当前实施中的 Harness 集成路线；不把计划、代码存在或局部测试结果写成正式 Release。

## 1. 当前发布基线

当前发布基线是 `v0.8.2`。该版本修复 QA Skills 官网卡片结构变化导致的目录解析问题；`v0.8.1` 修复了 DSH Harness `0.3.0-rc.1` 的模型目录 RPC 兼容问题；`v0.8.0` 的 v6 工作台界面改版记录见 [CHANGELOG.md](../../CHANGELOG.md)。npm、Git tag、GitHub Release 与宿主兼容性仍作为独立交付事实记录。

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
1.0.0 AI-Native QA Workbench
        ↓
Post-1.0：Quality Obligation、Evidence Graph、Adapter、Policy、Multi-Agent、Autonomous QE
```

`0.9.0` 暂不作为当前发布节点。此前 `2026-09-08-workbench-0.8.0.md` 中独立的变更与回归计划，以及行动台、对话工作台和证据与交付体验计划，仍保留为历史草案；这些草案不是当前 `0.8.0` 的发布范围。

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
