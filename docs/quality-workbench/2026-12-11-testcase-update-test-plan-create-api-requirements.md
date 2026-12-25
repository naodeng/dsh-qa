# 用例正文更新与测试计划创建 API 需求

状态：需求草案，基于 `v0.8.0` 源码核对

关联：[#27](https://github.com/naodeng/dsh-qa/issues/27)

创建：2026-12-11

修订：2026-12-12

## 1. 决策摘要

本切片只补齐两项 HTTP 能力：更新现有测试用例正文、创建一个质量任务的初始测试计划。复用现有 JSON Store、计划领域函数、运行预览、计划评审和证据流程；不改 UI，不新增 Agent 专用工具。

用例正文会增加独立 revision 和变更记录。运行与门禁需识别计划所选用例的正文版本，避免正文更新后旧运行仍被当作当前证据。

新计划仍从 `draft` 开始，运行预览仍要求计划已评审。现有评审 API 接受调用者自报的 `actorLabel` 且没有身份认证，因此这是工作流程前置条件，不是服务端可验证的人工身份边界；本切片不改变这一现状。

## 2. `v0.8.0` 现状

- `POST /api/projects/:projectId/testcases/:testcaseId/status` 只更新状态；没有正文 `PATCH` 路由。
- `createTestPlan(project, qualityTaskId, testcaseIds)` 已存在，但没有对应的初始计划创建 HTTP 路由。
- 测试计划创建后状态为 `draft`；运行预览要求计划处于 `reviewed` 状态。
- 运行预览单独接收 `profileId`，测试计划本身不保存执行配置。
- 现有运行摘要没有绑定测试用例正文版本，门禁也没有比较该版本。
- 当前 gate decide API 不验证调用者身份。默认 loopback 绑定限制远程访问，但本地 API 调用仍不能据此证明审批者是人。本切片不修复身份认证，也不宣称实现了技术上的“人工专属审批”。

## 3. 目标与非目标

### 目标

1. Agent 或其他 HTTP 客户端可以在乐观并发控制下修改用例标题、优先级、前置条件、步骤和预期结果。
2. 每次正文修改都能追溯修改时间、修改来源、修改字段及字段原值和新值；可选记录调用者自报的标签，但不将其视为已验证身份。
3. Agent 或其他 HTTP 客户端可以为有效质量任务创建初始测试计划。
4. 用例正文或活动计划版本改变后，旧运行或证据不能继续作为当前质量结论的依据。

### 非目标

- 不增加前端编辑器、计划创建界面或双语 UI。
- 不增加 `testcase_update`、`test_plan_create` 等 DSH 工具；如宿主 Agent 无法直接调用本地 API，再单独评估。
- 不自动把新计划标记为已评审，不修改现有评审或门禁决定流程。
- 不让 `expected` 文本直接驱动测试断言。当前执行器按执行配置和目标文件启动 Node 或 Playwright；实际断言仍由项目测试代码完成。
- 不在本切片引入 HTTP 身份认证。`actorLabel` 只能作为调用者自报的归属信息，不能作为人工审批证明。

## 4. API 契约

### 4.1 更新测试用例正文

```http
PATCH /api/projects/:projectId/testcases/:testcaseId
Content-Type: application/json
```

请求体：

```json
{
  "expectedRevision": 1,
  "actorLabel": "QA Agent",
  "title": "支付失败后重试",
  "priority": "P1",
  "preconditions": "账户已登录",
  "steps": "提交订单\n模拟支付失败\n重新发起支付",
  "expected": "订单只创建一次，支付最终成功"
}
```

规则：

- `expectedRevision` 必填，必须是正整数，并与用例当前 `definitionRevision` 相等；不匹配返回 `409 QUALITY_REVISION_CONFLICT`。
- 至少提供一个正文字段。仅修改请求中出现的正文字段；未出现的字段保持原值。`actorLabel` 为可选归属标签，不计作正文字段。
- 只允许 `expectedRevision`、`actorLabel`、`title`、`priority`、`preconditions`、`steps`、`expected`。`actorLabel` 如提供必须是字符串；未知字段或类型无效返回 `400`。
- `title` 必须是非空字符串；`priority` 仅接受 `P0`、`P1`、`P2`、`P3`。其他正文值为字符串，空字符串可用于清空字段。
- 成功修改后 `definitionRevision` 加一，并更新 `updatedAt`。请求内容与当前值相同则不增加 revision，也不追加变更记录。
- 成功返回 `200 { "testcase": ... }`，响应包含新的 `definitionRevision`。
- 项目不存在返回 `404`；用例不属于该项目或不存在返回 `404`。

兼容规则：读取旧项目时，缺少 `definitionRevision` 的用例按 `1` 初始化；新建用例也必须以 `definitionRevision: 1` 和 `definitionHistory: []` 初始化。所有创建入口都遵守该规则，包括 `testcase_add`、`createPlannedTestCase` 和样例数据初始化；无需离线修改用户数据文件。旧用例缺少 `definitionHistory` 时按空数组处理。

每条正文变更记录至少包含：

```json
{
  "fromRevision": 1,
  "toRevision": 2,
  "at": "ISO-8601 timestamp",
  "source": "http",
  "actorLabel": "optional, caller-reported",
  "changedFields": {
    "expected": { "from": "旧预期", "to": "新预期" }
  }
}
```

服务端生成 `at` 和 `source`；`actorLabel` 可省略，并明确标为调用者自报。变更记录只追加，不接受客户端直接传入或覆盖。

### 4.2 创建质量任务的初始测试计划

```http
POST /api/projects/:projectId/test-plans
Content-Type: application/json
```

请求体：

```json
{
  "qualityTaskId": "qt_...",
  "testcaseIds": ["tc_...", "tc_..."]
}
```

规则：

- `qualityTaskId` 必须属于该项目；`testcaseIds` 必须是至少包含一个元素的字符串数组，所有用例必须属于该项目。空数组返回 `400`。
- 重复用例 ID 按现有领域函数行为去重。本接口只创建至少绑定一个用例的初始计划。
- 该接口只创建初始计划。若该质量任务已存在计划（包括已 superseded 的版本），返回 `409 QUALITY_TEST_PLAN_EXISTS`；后续范围调整继续使用现有 `POST /api/projects/:projectId/test-plans/:planId/versions`。
- 创建成功返回 `201 { "plan": ... }`。计划的初始状态为 `draft`，版本为 `1`。
- 不接受 `profileId`。运行预览继续通过现有请求单独提供 profile；不在计划模型中引入新的 profile 绑定。
- 请求只接受 `qualityTaskId` 与 `testcaseIds`；未知字段、类型无效或缺少必填字段返回 `400`。无效质量任务或用例 ID 返回 `404`。

## 5. 运行与证据一致性

- 创建运行预览时，服务端按稳定顺序计算计划所选用例的定义摘要。摘要至少覆盖用例 ID、`definitionRevision`、`title`、`priority`、`preconditions`、`steps`、`expected` 和执行目标 `target`。
- 预览消费时重新计算摘要；摘要变化则返回 `409 QUALITY_RUN_PREVIEW_STALE`，不启动运行。
- 成功启动的 TestRun 与其证据 provenance 保存该摘要。门禁根据质量任务的活动计划和当前用例定义重新计算摘要；运行引用已 superseded 的计划或摘要不匹配时，`stale-evidence` 必须失败，不能得到 `PASS`。
- `v0.8.0` 的历史运行没有用例定义摘要，不得事后伪造历史摘要。若某历史运行所选用例在该运行之后新增了正文变更记录，则门禁将其视为 stale，要求重新执行并验证证据；未发生相关正文修改的旧运行保留现有判断行为。

## 6. 计划评审与审批边界

- 创建接口只返回 `draft` 计划，不设置 `reviewedBy`、`reviewedAt`，也不自动调用评审函数。
- 运行预览仍要求现有评审流程完成。该评审 API 接收 `actorLabel`，但不验证身份；具备 HTTP 访问权限的调用者可自报标签并调用它。因此，本需求只能保留既有工作流程，不能技术上保证计划由人评审。
- 本切片不增加审批 API、不增加 AI 工具，也不改变 gate decide API。`v0.8.0` 的 gate decide API 同样没有调用者身份校验；若必须由技术手段保证计划评审或最终审批由人执行，应另立包含身份认证和授权的需求。

## 7. 验收标准

1. 旧格式项目能够读取；旧用例和所有新建用例的 `definitionRevision` 初值为 `1`，`definitionHistory` 初值为空数组。
2. PATCH 只修改白名单中的字段；未提供字段保持不变，非法字段、类型和优先级返回 `400`。
3. 有效正文变更返回新的 revision，并追加带时间、来源、字段前后值的记录；冲突返回 `409` 且不修改用例或历史。
4. 为有效质量任务创建初始计划返回 `201`、`draft`、版本 `1`；空用例列表或无效请求返回 `400`；无效质量任务/用例引用返回 `404`；同一任务重复创建返回 `409 QUALITY_TEST_PLAN_EXISTS`。
5. 新计划未经现有评审不能生成运行预览；创建计划接口不能伪造评审人或 gate 决策。
6. 用例正文在预览后变化会使预览失效；正文在运行后变化或活动计划版本改变，会使旧运行/证据不能通过 `stale-evidence`。
7. 正文未变化时，`expected` 仍只是用例说明；运行通过与否仍由实际测试命令的退出结果决定。

## 8. 最小验证范围

- 单元测试：PATCH 白名单、部分更新、revision 冲突、无变更请求、审计记录；初始计划重复保护及 ID 校验。
- API 测试：成功、400、404、409 响应；旧数据兼容。
- 质量门禁测试：预览后编辑、运行后编辑、计划版本 supersede、旧运行兼容及重新运行恢复有效。

本需求不要求新增浏览器 E2E；没有 UI 改动。实现交付仍需按仓库规范运行完整测试与 `git diff --check`。
