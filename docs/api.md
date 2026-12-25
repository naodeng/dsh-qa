# dsh-qa HTTP API 契约

本文按当前路由实现整理，基线为 `v0.8.2` 加 2026-12-25 的 TASK-001–013 批次。只列已经存在的入口；计划中的 UI、额外工具和未实现接口单列在文末，不视为现状。实现入口是 `server/routes.js` 与 `server/quality/http-routes.js`，行为回归主要在 `test/unit/http-api.test.js` 和 `test/unit/harness-execution-api.test.js`。

## 1. 共同约定

- 以下路径均相对于 `http://127.0.0.1:<port>/api`。服务默认只绑定本机，**没有身份认证**；`actorLabel`、`actor` 和 DSH 会话字段是工作流归属或自报标签，不能证明调用者是人类。
- 请求体与响应为 JSON（下载证据文件除外）；请求体上限为 4 MiB。响应为 `{ ok: true, ... }` 或 `{ ok: false, error, code? }`。
- 资源按 `projectId` 归属；项目内引用的任务、用例、计划、运行、证据或回归集必须属于同一项目，否则返回 `404` 或由领域层拒绝。
- 请求字段采用白名单，未知字段通常返回 `400`。状态冲突、版本冲突和过期令牌返回 `409`，并使用稳定 `code`；不存在返回 `404`。
- 版本字段语义：质量任务/配置/门禁/回归集用 `expectedRevision`（对应资源当前 `version` 或 `revision`），测试计划用 `expectedRevision`（计划 `version`），用例正文用 `expectedRevision`（`definitionRevision`），运行取消用 `expectedRevision`（运行 `revision`），证据终结用 `expectedRunRevision`。
- 常用稳定错误码：`QUALITY_REVISION_CONFLICT`、`QUALITY_RUN_PREVIEW_STALE`、`QUALITY_EXECUTION_TARGET_MISSING`、`QUALITY_TEST_PLAN_EXISTS`、`QUALITY_TEST_PLAN_SUPERSEDED`、`QUALITY_TEST_PLAN_CONFLICT`、`QUALITY_TESTCASE_INVALID`、`QUALITY_TESTCASE_NOT_FOUND`、`QUALITY_ANALYSIS_INVALID`、`QUALITY_ANALYSIS_REQUEST_CONSUMED`、`QUALITY_SOURCE_CHANGED`、`QUALITY_RISK_NOT_FOUND`、`QUALITY_INSIGHT_STALE`、`QUALITY_INSIGHT_ALREADY_DECIDED`、`ACTION_QUEUE_SOURCE_UNAVAILABLE`。Host 请求另有 `HOST_EXECUTION_*` 和 `HOST_*` 契约错误码。
- `GET /api/events` 是 SSE；事件只用于触发刷新，调用方必须重新读取 `GET` 结果作为当前事实。

## 2. 核心与项目入口

| 方法与路径 | 请求/语义 | 成功 |
| --- | --- | --- |
| `GET /api/app-info` | 版本、发布历史、兼容性等只读信息 | `200` |
| `GET /api/skills?lang=zh\|en` | 语言必填；合并官网目录与已安装 Skills | `200 { categories, skills, catalogUnavailable }` |
| `POST /api/skills/install` | `{ lang, name }`，调用 Skills 安装服务并跳过已存在项 | `200 { name, installed, alreadyInstalled }` |
| `DELETE /api/skills/:name` | 删除已安装 Skill；名称受限 | `200 { name, uninstalled }` |
| `DELETE /api/sample-data` | 只有项目全部为示例数据时才允许清理 | `200 { deleted }`；存在用户项目为 `409` |
| `GET /api/board` | 看板投影与行动队列旧兼容结构 | `200` |
| `GET /api/stats` | 全局统计 | `200` |
| `GET /api/action-queue?projectId=&limit=` | `limit` 为 1–50；只读行动项；可带项目过滤 | `200 { items, ... }`；数据源不可用为 `503` |
| `GET /api/projects` | 项目摘要列表 | `200 { projects }` |
| `POST /api/projects` | `{ title, ...项目字段, createWorkspace? }`；标题必填；默认创建工作目录 | `200 { project }`（卡片投影） |
| `GET /api/projects/:projectId` | 当前项目详情；读取前会验证已有证据完整性，按读取时间投影门禁例外，并去除产物路径和运行命令 | `200 { project }` |
| `PATCH /api/projects/:projectId` | 只更新 `store.updateProject` 支持的项目基础字段 | `200 { project }` |
| `DELETE /api/projects/:projectId` | 删除项目并排队清理不再引用的产物；不删除 DSH 会话 | `200 {}` |
| `POST /api/projects/:projectId/transition` | `{ to }` 为看板阶段；进入 `closed` 时使用 `{ mode?: "release"\|"archive", qualityTaskIds?, actorLabel?, reason? }`（也接受嵌套 `closure`），`release` 要求范围内每个质量任务按当前事实通过门禁，`archive` 明确记录为未验证归档 | `200 { project: { closureMode, closureOutcome, closureVerified } }`；release 阻断 `409 QUALITY_PROJECT_CLOSURE_BLOCKED` |
| `POST /api/projects/:projectId/workspace` | 在数据目录内创建/修复项目工作目录 | `200 { path }` |
| `POST /api/projects/:projectId/workspace/open` | 仅在 macOS 直接打开文件夹（`open`） | `200 { path }`；其他系统 `400` |
| `POST /api/projects/:projectId/schedule` | 新建日程或里程碑；`{ title, date, type? }` | `200 { item, type }` |
| `DELETE /api/projects/:projectId/schedule/:itemId` | 删除日程或里程碑 | `200 { removedId }` |
| `POST /api/projects/:projectId/testcases/:testcaseId/status` | 旧的用例状态快捷入口：只改 `status`（不代替正文 PATCH） | `200 { testcase }` |
| `POST /api/projects/:projectId/defects/:defectId/status` | 更新缺陷状态 | `200 { defect }` |
| `POST /api/projects/:projectId/gates/:gateId/decide` | 只适用于人工审批门禁：`{ decision: "approve"\|"reject", note? }`；计算门禁拒绝 | `200 { gate }` |

## 3. 质量任务、分析与风险

| 方法与路径 | 请求/语义 | 成功 |
| --- | --- | --- |
| `GET /api/projects/:projectId/quality-tasks` | 列出质量任务 | `200 { tasks }` |
| `POST /api/projects/:projectId/quality-tasks` | 仅 `{ title, sources? }`；`sources` 由服务端采集快照 | `201 { task }` |
| `GET /api/projects/:projectId/quality-tasks/:taskId` | 任务详情 | `200 { task }` |
| `POST /api/projects/:projectId/quality-tasks/:taskId/analysis-requests` | 无请求体；为当前任务版本和来源摘要创建 pending 请求 | `202 { request }` |
| `POST /api/projects/:projectId/quality-tasks/:taskId/decisions` | `{ expectedRevision, riskId, action: confirm\|dismiss\|mitigate\|accept\|close, actorLabel, reason? }` | `200 { task }` |
| `POST /api/projects/:projectId/quality-tasks/:taskId/manual-analyses` | `{ expectedRevision, actorLabel, sourceDigests, acceptanceCriteria?, risks?, testScope? }`；要确认当前来源摘要 | `201 { task }` |
| `GET /api/projects/:projectId/quality-insights` | 基于当前质量事实的只读、确定性洞察 | `200` |
| `POST /api/projects/:projectId/quality-insights/:insightId/resolve` | `{ expectedRevision, scopeDigest, actorLabel }` | `200 { insight, decision }` |
| `POST /api/projects/:projectId/quality-insights/:insightId/ignore` | 上述字段加 `reason` | `200 { insight, decision }`；过期/已决定 `409` |

分析请求由 DSH 工具 `qa_quality_analysis_save` 提交；只能按原始 `expectedRevision` 和 `sourceDigests` 成功一次。候选风险合并到任务风险表时，已有人工评估/处置不会被覆盖，候选输入中的处置字段不被采用。HTTP 人工分析允许为风险补充或撤回尚未决定的候选，但不会覆盖已经确认的人工决定；风险决定应走 `decisions`。所有拒绝会写入 `qualityAudit` 的 `mutation-denied` 记录。

## 4. 测试用例与测试计划

| 方法与路径 | 请求/语义 | 成功 |
| --- | --- | --- |
| `POST /api/projects/:projectId/testcases` | 计划工作台新建用例：`{ title, priority?, preconditions?, steps?, expected?, target? }`；`definitionRevision` 从 1 开始，`target` 为工作区相对路径 | `201 { testcase }`；非法字段/优先级 `400` |
| `PATCH /api/projects/:projectId/testcases/:testcaseId` | 仅 `{ expectedRevision, actorLabel?, title?, priority?, preconditions?, steps?, expected? }`；至少一个正文字段；`expectedRevision` 必须是当前 `definitionRevision` | `200 { testcase }`；旧版本 `409`，非法字段 `400` |
| `POST /api/projects/:projectId/testcases/:testcaseId/manual-executions` | `{ expectedRevision, result: passed\|failed\|blocked\|skipped, resultTrust: "manual-attested", actorLabel, executedAt?, note?, evidenceRefs?, defectRefs?, planId? }`；必须显式确认人工可信等级，绑定当前用例正文版本和项目内引用 | `201 { manualExecution }`；版本冲突 `409`，缺用例 `404`，非法字段/引用 `400` |
| `GET /api/projects/:projectId/manual-executions` | 可选 `testcaseId`、`qualityTaskId` 查询参数；只返回匹配的项目内人工记录 | `200 { manualExecutions }` |
| `POST /api/projects/:projectId/test-plans` | 初始计划：`{ qualityTaskId, testcaseIds }`，非空且属于本项目；不允许 `profileId` | `201 { plan }`；已有计划 `409 QUALITY_TEST_PLAN_EXISTS` |
| `POST /api/projects/:projectId/test-plans/:planId/review` | `{ expectedRevision, actorLabel }`；只有当前计划可评审 | `200 { plan }` |
| `POST /api/projects/:projectId/test-plans/:planId/versions` | `{ expectedRevision, testcaseIds }`；只能从唯一当前版本派生，旧版本设为 `superseded` | `201 { plan }`；旧版本/重复版本冲突 `409` |
| `POST /api/projects/:projectId/test-plans/:planId/run-preview` | `{ profileId }`；计划必须为当前已评审版本；若该任务存在当前回归集，实际范围取计划用例与回归集包含项的交集（已排除项不运行） | `200 { preview }`；计划/配置不合法为 `400`；预览含 `regressionSet`、`testcaseIds`、`planTestcaseIds`、`scopeEmpty` |
| `POST /api/projects/:projectId/test-plans/:planId/runs` | `{ previewToken }`；一次性消费预览并排队本地运行 | `202 { run }`；过期 `409`，目标缺口 `400` |

用例正文更新只在值实际变化时增加 `definitionRevision` 并追加 `definitionHistory`；已有历史不可覆盖。计划初始版本为 `draft`/`version: 1`，创建计划只写审计和 SSE，不自动评审。预览包含 `definitionDigest`、`testcaseTargets`（逐用例 `bound`/`missing-target`/`missing-file`/`invalid-target`/`outside-workspace`）、`unresolvedTestcaseIds` 和 `runnable`；存在目标缺口时预览可查看，但启动会被 `QUALITY_EXECUTION_TARGET_MISSING` 拒绝。计划所属任务存在当前回归集时，预览给出 `regressionSet: { id, qualityTaskId, version, status, selectedMode, testcaseIds, includedTestcaseIds, excludedTestcaseIds, outOfPlanTestcaseIds }`，`testcaseIds` 为实际运行范围（计划范围内且回归集未排除），排除/重算改变版本会使旧预览失效；全部排除时 `runnable:false` 且 `scopeEmpty:true`，不会退回配置目标。运行记录 `testcaseIds` 并在 provenance 保存 `regressionSetId`/`regressionSetVersion`，Host 请求同样校验并传递这两个字段。

人工执行记录独立于 `testruns`，`actorLabel` 和 `manual-attested` 都是操作者自报，不构成受控自动化或门禁通过。记录保存用例的 `definitionRevision`；正文变化后报告把旧记录标为 `stale`。交付报告返回 `manualExecutions` 和 `manualExecutionSummary`，其中 `result` 计数不会进入受控运行或门禁结论；人工记录引用的证据会阻止产物清理，缺证据/缺陷引用按项目内现有对象校验。

## 5. 执行配置、Host 执行和本地运行

| 方法与路径 | 请求/语义 | 成功 |
| --- | --- | --- |
| `POST /api/projects/:projectId/execution-profiles` | 本地：`{ name, executor: node-test\|playwright, cwdRelative, targetFiles, networkIntent?, timeoutMs? }`；Host：`{ name, kind: "host", provider, capabilities, targetPolicy, artifactPolicy, timeoutMs }` | `201 { profile }` |
| `POST /api/projects/:projectId/execution-profiles/:profileId/versions` | 上述字段加 `expectedRevision`；追加不可变版本 | `201 { profile: version }`；旧版本 `409` |
| `POST /api/projects/:projectId/execution-profiles/:profileId/disable` | `{ expectedRevision }` | `200 { profile }` |
| `POST /api/projects/:projectId/quality-tasks/:taskId/host-executions/preview` | Host 请求字段：`profileId, provider, capability, target, timeoutMs?, artifactPolicy?, expectedRevision, attemptGroupId?, regressionSetId?, regressionSetVersion?`；回归集字段若提供须匹配当前版本，否则 `HOST_REGRESSION_STALE`；校验适配器和边界，但不启动 | `200 { preview }` |
| `POST /api/projects/:projectId/quality-tasks/:taskId/host-executions` | 同上，需有注入的适配器；无适配器时按受控状态落库 | `202 { execution, testRun }` |
| `GET /api/projects/:projectId/host-executions/:executionId` | 查询 Host 执行和对应运行 | `200 { execution, testRun }` |
| `POST /api/projects/:projectId/host-executions/:executionId/cancel` | `{ expectedRevision }`；仅 queued/running | `200`；非取消状态 `409` |
| `POST /api/projects/:projectId/host-executions/:executionId/retry` | `{ expectedRevision, qualityTaskRevision? }`；仅最新未替代终态可重试，旧记录写 `supersededBy` | `202`；并发重试/过期 `409` |
| `POST /api/projects/:projectId/test-runs/:runId/cancel` | `{ expectedRevision }` | `200 { run }` |
| `POST /api/projects/:projectId/test-runs/:runId/evidence/finalize` | `{ expectedRunRevision }`；终结证据并校验哈希 | `201 { evidence }` 或 `200`；无效/不完整 `400`/`409` |
| `GET /api/projects/:projectId/test-runs/:runId/evidence` | 列出该运行的证据（先做完整性刷新） | `200 { evidence }` |

本地运行只能从匹配的计划预览启动；预览授权绑定项目、质量任务、计划版本、配置版本、来源摘要、commit、用例定义摘要和逐用例目标，5 分钟过期，每个项目最多保留 20 个活动预览。本地运行同一项目同时最多 1 个、全局最多 2 个；取消和超时均写终态日志后持久化。Host 执行只使用注入适配器，不会无边界启动命令；模型输出、命令和 staging 路径不会出现在公开项目详情中。

## 6. 证据、比较、失败分析与回归

| 方法与路径 | 请求/语义 | 成功 |
| --- | --- | --- |
| `GET /api/projects/:projectId/evidence` | 项目证据列表（公开投影） | `200 { evidence }` |
| `GET /api/projects/:projectId/evidence/:evidenceId/items/:itemId/download` | 先校验完整性，再流式返回证据文件；损坏时拒绝 | 文件响应；完整性失败 `409` |
| `POST /api/projects/:projectId/test-runs/:runId/compare` | `{ otherRunId }`；同一计划、同项目终态运行对比 | `200 { comparison }` |
| `GET /api/projects/:projectId/test-runs/:beforeRunId/compare/:afterRunId` | 查询已有对比（GET 版本） | `200 { comparison }` |
| `POST /api/projects/:projectId/test-runs/:runId/failure-analysis` | 失败分析字段：`category, summary, rootCause?, suspectedCause?, confidence?, decision?, failureStep?, errorSummary?, historicalDefectIds?`；单数和复数路由均支持 | `201 { analysis }` |
| `POST /api/projects/:projectId/failure-analyses/:analysisId/promote-defect` | `{ expectedRevision, confirmed: true, actor / actorLabel? }`；未确认不能升级 | `201 { defect }`；重复升级 `409` |
| `GET /api/projects/:projectId/regression-sets` | 列出回归集 | `200 { regressionSets }` |
| `POST /api/projects/:projectId/regression-sets` | `{ name, testCaseIds }` 手工建立 | `201 { regressionSet }` |
| `POST /api/projects/:projectId/quality-tasks/:taskId/regression-sets` | `{ name?, inputDigest? }` 按需求关联、任务风险、未关闭缺陷与历史失败生成可解释回归集；每例 `cases[].reasons` 记录依据，`selection.mode` 为 `targeted`/`full-fallback`/`empty`，依据不足时明确全量降级 | `201` 或已存在时 `200` |
| `POST /api/projects/:projectId/regression-sets/:setId/recalculate` | `{ expectedRevision, inputDigest? }` | `200 { regressionSet }` |
| `POST /api/projects/:projectId/regression-sets/:setId/exclude` | `{ expectedRevision, testCaseId, actor, reason }`；排除必须写理由 | `200 { regressionSet }` |

## 7. 门禁、报告和清理

| 方法与路径 | 请求/语义 | 成功 |
| --- | --- | --- |
| `GET /api/projects/:projectId/quality-gate` | 项目级聚合质量门禁（扫描项目运行/证据/高风险）与当前 `closure` 发布评估；无任务时回退历史项目级判定 | `200 { gate, closure }` |
| `POST /api/projects/:projectId/quality-tasks/:taskId/gates/evaluate` | 可传 `{ rulesetVersion?: "gate-rules-v1"\|"gate-rules-v2" }`，默认 `gate-rules-v2`；按当前任务事实计算并保存带规则版本和事实依据的门禁 | `201 { gate }`；未知规则版本 `400 QUALITY_GATE_RULE_UNKNOWN` |
| `GET /api/projects/:projectId/gates/:gateId` | 查询门禁；计算门禁按当前时间投影例外，审批门禁不暴露不可信历史审批人 | `200 { gate }` |
| `POST /api/projects/:projectId/gates/:gateId/exceptions` | `{ expectedRevision, checkKey, actorLabel, reason, expiresAt }`；只接受可豁免的失败检查，保存原始 checks 并追加例外；计算门禁不能绕过阻断项 | `201 { gate }`；响应为按当前时间投影的 `gate` |
| `GET /api/projects/:projectId/quality-tasks/:taskId/reports` | 从该任务最新保存的计算门禁生成交付报告，不重新计算门禁；引用按运行/证据/风险/需求/缺陷分类 | `200 { report }` |
| `GET /api/projects/:projectId/quality-tasks/:taskId/gate-trends` | 按当前时间投影各计算门禁后生成趋势 | `200 { trend }` |
| `POST /api/projects/:projectId/artifact-cleanup` | 无请求体；排队清理不被引用的产物 | `202 { job }` |
| `POST /api/projects/:projectId/artifact-cleanup/:jobId/run` | 执行清理任务并记录重试 | `200 { job }` |

计算门禁固定字段 `verdict`（`PASS`/`WARN`/`BLOCK`）、`checks`、`rulesetVersion`、`inputDigest`、`inputProvenance` 和 `staleFields`（来源不一致时写入 `stale-evidence` 检查）。已保存的 `checks`/`verdict` 是计算时的原始依据，例外只追加到 `exceptions`；读取门禁、项目详情、趋势和报告时按当前时间计算有效状态，并返回 `originalChecks`、`originalVerdict`、`effectiveAt` 以及每条例外的 `effectiveStatus`（`active`/`expired`/`invalid`）。报告返回 `references: { runs, evidence, risks, requirements, defects }`，并兼容旧记录中把运行 ID 放在 `evidenceRefs` 的形态；缺失或损坏的证据仍产生告警。过期例外自动失效，但不能把阻断项豁免为 PASS。

`gate-rules-v2` 在 v1 的五项检查上增加 `open-defects`（未关闭 critical/major/high 缺陷阻断、其余未关闭缺陷 WARN）和 `requirement-coverage`（未覆盖需求的 WARN），并写入 `factBasis`（关键运行、覆盖、风险、未关闭缺陷的引用依据）。`gate-rules-v1` 的旧门禁保持原 checks/verdict；趋势点保留每条历史记录的 `rulesetVersion`，重评或规则切换不重写旧记录。项目结项记录在项目详情的 `closure`：`outcome` 为 `release-verified`/`archive-unverified`/`release-blocked`，`verified` 只在质量放行成功时为 true；历史关闭但没有 closure 的项目为 `legacy-unverified`。归档可保留未解决的 `qualityBlockers` 以便审计，但 `blockers` 为空且不会被标为已验证放行。

## 8. 退役与兼容入口

| 方法与路径 | 当前行为 |
| --- | --- |
| `POST /api/projects/:projectId/chat` | `410`：对话统一通过 DSH 测试模式进入 |
| `POST /api/projects/:projectId/chat/stop` | `410`：停止任务使用 DSH 原生会话 |
| `DELETE /api/projects/:projectId/conv` | `410`：工作台不再维护独立对话记录 |
| `/api/settings` 及其子路径（任意方法） | `410`：模型、服务商与凭据由 DSH 设置管理 |
| `GET /api/projects/:projectId/evidence/:evidenceId/download` | `404`：只支持按 evidence item 下载的路径 |

`data/conv/` 下的历史文件不会被这些路由删除；`store.js` 的旧读写函数保留为 Pending 的历史数据兼容层，不应重新接入新的 HTTP 对话入口。

## 9. DSH 宿主侧路由

`lib/index.js` 额外注册（不是上表 `/api` 服务端路由）：

- `GET /api/dsh-qa/info`：返回工作台 URL、端口和实际数据目录；要求 loopback Host。
- `GET /api/dsh-qa/workbench`：`302` 到 `.../workbench/`。
- 任意 `/api/dsh-qa/workbench/*`：反向代理到内嵌 QA 服务的 HTTP/SSE；同样执行 loopback、Origin 与跨站护栏。

## 10. 尚未实现的草案边界

当前没有 HTTP 接口用于绑定用例与需求的额外编辑、计划删除，以及 M3/M4 仍在打开的跨入口集合操作。草案来源见 [Issue #27 需求](./quality-workbench/2026-12-11-testcase-update-test-plan-create-api-requirements.md) 与 [Backlog](./quality-workbench/backlog.md)。
