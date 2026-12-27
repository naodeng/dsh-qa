# dsh-qa 架构与关键决策

本文描述当前实现（发布基线 `v0.8.2`，包含 2026-12-25 的质量执行与计划 API 批次）的运行形态、数据边界和关键约束。目标路线见 [Backlog](./quality-workbench/backlog.md) 与 [M0–M5 Roadmap](./quality-workbench/2026-09-15-version-map.md#roadmap)；本文只记录已经存在的行为，不把未完成任务写成现状。

## 1. 运行形态

```text
DSH Web / Desktop
  ├─ lib/index.js（宿主 half）
  │    └─ /api/dsh-qa/* → 本机 QA 服务（loopback + iframe 代理）
  ├─ lib/client.js（浏览器 Panel）
  │    └─ sidebar.panellist + main keyed slot → iframe 工作台
  └─ DSH 原生会话、模型、Skills、Commands、权限

独立模式
  server/cli.js → server/index.js → routes.js + public/（同一工作台，无 DSH 会话）
```

| 模块 | 当前职责 | 不承担 |
| --- | --- | --- |
| `lib/index.js` | 启动内嵌 QA 服务，注册 `/api/dsh-qa/info`、`/api/dsh-qa/workbench` 和代理路由；向 agent 播报入口；卸载时释放路由、系统提示和服务 | 不提供插件内模型、密钥或 DSH 会话存储 |
| `lib/client.js` | 按 Harness 官方 Panel/Slot 契约注册侧边栏与主面板，加载 iframe，处理弹窗与卸载 | 不依赖宿主 DOM selector，不复制会话逻辑 |
| `server/cli.js` | 独立进程入口，读取 `QA_PORT`、`QA_OPEN_BROWSER`、`QA_DATA_DIR` 后启动服务 | 独立模式不提供 DSH 对话、模型和 Skills 执行 |
| `server/index.js` | 启动恢复、静态/API 服务、清理 worker；可由测试注入 Host 适配器 | 不自动执行外部 Provider |
| `server/routes.js` + `server/quality/http-routes.js` | 真实 HTTP 路由、SSE、静态文件和响应封装 | 不承担审计身份认证 |
| `public/` | 原生 HTML/CSS/ESM 前端，展示首页、项目详情、执行、证据与门禁 | 无生产构建步骤 |
| `preset/` | 统一 `qa` preset 的 DSH 配置、工具声明和安装边界（已合并原 quality-control 质控协议） | Preset 文件不证明特定宿主或 Provider 已通过验收 |

DSH 管理对话、模型、凭据、Skills、Commands 与权限；dsh-qa 把每个项目的 `workspacePath` 作为会话 cwd，并绑定到 `qa` 测试模式。插件重启不会重建 DSH 会话。

## 2. 请求与事件路径

1. `server/routes.js` 读取最多 4 MiB 的 JSON body，按顺序处理宿主能力、项目/日程/状态路由、`handleQualityRoutes` 的质量路由和静态文件。
2. 响应统一为 `{ "ok": true, ... }` 或 `{ "ok": false, "error": "...", "code": "..." }`；稳定错误码让调用方区分版本冲突、过期预览、无效输入和外部不可用。
3. `GET /api/events` 使用 SSE 推送项目、行动台、质量任务、运行、证据、门禁和 Insight 的更新；前端重新读取当前事实，不把事件当作唯一事实来源。
4. 质量路由通过 `server/quality/*.js` 做领域校验，成功写入后再 `touch`、`persist`、广播并通知项目刷新。
5. 独立模式默认绑定 `127.0.0.1`，可在本地配置中修改；插件侧 `/api/dsh-qa/*` 另有 loopback Host、Origin 和 `Sec-Fetch-Site` 护栏。当前没有用户身份认证。
6. 前端项目切换使用单调 `turnToken`：迟到的项目详情响应、DSH 会话初始化、上传结果和失败提示都必须同时匹配当前项目与 token，不能写入切换后的会话或附件草稿。插件卸载会结束该服务实例的 SSE 流并释放路由、系统提示和服务；路由注册失败会回滚此前已注册的部分资源。

完整接口、请求字段和退役入口见 [API 契约](./api.md)。

## 3. 存储、产物与恢复

- **主数据**：`server/store.js` 在内存维护一个 JSON 数据库，位于 `QA_DATA_DIR/data.json`；写入使用临时文件 + rename，普通写入延迟约 80ms，`flush()` 用于测试和关键生命周期边界。项目、迭代、质量任务、用例、计划和执行记录都在项目对象下按 `projectId` 归属。
- **迁移**：`server/migrations.js` 当前 schema 版本为 5，迁移保留未知字段；缺少的新集合按空集合补齐。用例正文在读取时通过 `testcase` 模型补 `definitionRevision: 1` 与 `definitionHistory: []`，不伪造历史修订。
- **工作区**：每个项目可有独立工作目录，默认位于数据目录的 `project-workspaces/` 下；构建测试时只能使用其中的精确文件。
- **产物与证据**：运行 staging 位于 `artifacts/<projectId>/<runId>.staging`；终态通过 `evidence.js` 生成带哈希清单的 ready 证据包，校验失败进入隔离状态。清理任务只删除不再被引用的产物，不删除用户项目数据。
- **旧会话文件**：`data/conv/` 下的历史 JSON 文件和 `store.js` 的读写辅助函数仍保留，相关 `/chat`、`/chat/stop` 和 `/conv` 路由返回 `410`；新对话完全由 DSH 管理。移除这些辅助函数需要先确认历史数据保留策略，当前列为 Pending。
- **启动恢复**：`startQaBench` 会把中断的本地运行标记为 `environment-error`，恢复被中断的 Host 执行和证据终结，校验已有证据，并清理孤立 staging；随后才接受请求。

## 4. 质量域事实链

```text
需求/风险来源（快照 + digest）
  → 质量任务（version、analysisRequests、risks、analysisRuns）
  → 测试用例（definitionRevision + definitionHistory）
  → 测试计划（唯一活动版本：draft → reviewed；旧版本 superseded）
  → 执行配置版本 + 运行预览（授权摘要）
  → 受控 Local Run / 受控 Host Execution
  → TestRun provenance + Evidence Bundle（哈希 + 完整性）
  → 门禁事实（当前计划/配置/回归集/风险/证据）
  → PASS / WARN / BLOCK → 报告、趋势、Insight
```

关键约束：

- **任务归属**：本地运行把 `projectId`、`qualityTaskId`、`regressionSetId`/`regressionSetVersion` 写入 provenance；Host 执行在请求时绑定任务、当前计划与当前回归集。门禁只选当前任务最新的受控运行；归属不明的历史运行只留档。旧运行只有经 `planId` 能解析到同一任务时才参与当前判断。
- **当前事实优先**：门禁事实读取当前唯一活动计划、当前执行配置版本、最新回归集、任务风险、当前用例定义摘要和未关闭缺陷；配置/计划/回归集被删除或更新后不会回填历史版本。`staleFields` 标识来源差异。
- **计划与用例**：初始计划只能建一次；只能从当前计划派生下一版本；发现重复版本明确冲突。用例正文修改要求 `expectedRevision` 匹配，相同内容不增加版本，历史记录只追加。
- **预览与目标**：运行预览绑定计划版本、执行配置版本、来源摘要、Git commit、选中用例定义摘要、回归集 ID/版本/实际范围（计划范围与未排除项的交集）和逐用例目标。排除、重算、配置或正文变更会改变授权摘要，使旧预览失效；全部排除时明确 `scopeEmpty` 并拒绝启动，不回退到配置目标。
- **回归选择依据**：计算回归集从需求关联、`sourceRiskIds`/风险标签、未关闭缺陷的用例/运行关联和历史失败运行推导逐用例 `reasons`；无任何依据时使用明确标记为 `full-fallback`/`insufficient-basis` 的全量范围，不把降级伪装成精确选择。
- **执行信任**：Local 运行只在受控执行器中启动；Host 结果只通过注入适配器映射，未提供适配器时得到受控的 `not_run`/错误而不是 shell 回退。导入摘要标为 `imported-summary`，不得通过受控门禁。
- **门禁与人工决定**：`gate.js` 的顺序是来源一致、已验证证据、受控且通过的关键运行、关键/中高风险，`gate-rules-v2` 再检查未关闭缺陷与需求覆盖，并保存关键运行/覆盖/风险/缺陷的 `factBasis` 引用。支持显式选择 `gate-rules-v1`/`v2`，趋势保留每条历史记录的规则版本，重新评估不重写旧门禁。例外只允许豁免标记为 waivable 的失败项，最高只能把 WARN 保留为 WARN，不能绕过阻断项。风险决定和 Gate 审批由独立接口记录，不能由候选分析直接覆盖。`actorLabel` 是调用者自报的标签，不是经过认证的身份。
- **项目结项**：项目 transition 到 `closed` 时区分 `release` 和 `archive`。`release` 按当前事实重算所选质量任务（默认全部任务；无任务时回退历史项目级判定），要求全部 `PASS`；失败或缺失受控运行、证据、缺陷/覆盖与重跑恢复都在 `blockers` 中。`archive` 允许在质量未通过时结束项目，但 `verified:false`、`outcome:"archive-unverified"`，并保留 `qualityBlockers` 供审计。没有 closure 的历史已关闭项目显示为 `legacy-unverified`，不标成已验证放行。
- **例外与报告**：计算门禁保存原始 `checks`、`verdict` 和独立追加的 `exceptions`；读取门禁、项目详情、趋势和报告时按当前时间计算 `waived`、`effectiveStatus` 与有效 verdict，同时保留 `originalChecks`/`originalVerdict`。报告把运行、证据、风险、需求、缺陷引用分开归类；旧记录中 `critical-test-result.evidenceRefs` 的运行引用仍被兼容识别，不产生虚假的缺失证据告警。
- **AI 边界**：Insight 是从质量事实确定性推导的只读建议；解析/忽略必须带 actor、scope digest 和 revision 并写审计。模型不能把建议当 PASS，也不能自行审批。

## 5. 关键决策

| 决策 | 当前理由 | 明确不承诺 |
| --- | --- | --- |
| 单机单用户 + 单 JSON Store | 零生产依赖，便于本地审查、备份和测试 | 团队并发、跨机同步、数据库级事务 |
| 原生 HTTP/SSE + 原生前端 | 无构建步骤，插件和独立模式复用同一工作台 | 任意第三方客户端兼容、远程访问安全 |
| DSH 原生会话 | 模型、凭据、Skills 与权限只有一个来源 | 插件内模型选择、API Key 管理、自行保存新对话 |
| 事实先于 AI | 可复核的 Run、证据、风险、Gate 和规则版本是质量结论的依据 | 模型自报结果、无证据 PASS、自动发布 |
| 当前状态与历史分开 | 旧计划/配置/风险不会冒充当前事实；历史保留可追溯 | 为旧记录补造 provenance、自动修复异常历史 |
| 用测试和文档固化边界 | 真实 API/浏览器测试验证入口行为，Roadmap 的 DoD 约束关闭任务 | 单次测试或静态存在就视为全部宿主/Provider 已验证 |

## 6. 当前未完成边界

- M3 的 P1 回归执行、选择依据、结项策略和规则版本已实现；完整业务 E2E（TASK-033）、跨入口统一业务操作和关键写入同步持久化仍是后续打开任务。人工执行记录独立于 `testruns`，使用 `manual-attested` 自报可信等级，不计入受控自动化或门禁结论；报告按当前用例正文版本标出过期记录。
- HTTP 与 DSH 工具的统一业务操作、跨入口契约测试、关键写入的同步持久化、SSE 与审计的一致性仍在 M3/M4 路线中。
- 外部 Provider 的真实执行只按具体环境和 Provider 单独取证，不由 `lib`/`preset` 存在或本地假适配器推断。

## 7. 维护入口

- 规划状态与证据：[Backlog](./quality-workbench/backlog.md)
- 版本与里程碑边界：[版本语义与路线图](./quality-workbench/2026-09-15-version-map.md)
- 接口清单：[API 契约](./api.md)
- 历史文档去向：[历史文档核销](./quality-workbench/2026-12-25-documentation-audit.md)
- 协作、验证与发布步骤：[贡献指南](../CONTRIBUTING.md)
