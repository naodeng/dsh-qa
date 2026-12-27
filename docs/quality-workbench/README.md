# 质量工作台文档索引

面向用户的逐步操作说明请参阅[中文版使用指南](./user-guide-zh-CN.md)或[English user guide](./user-guide-en.md)。

当前路线以 [版本语义与路线边界](./2026-09-15-version-map.md) 为准。当前发布基线是 `v0.8.3`。本版恢复 DSH 旧 QA 会话，统一测试预设，新增测试计划工作台、人工执行和按范围回归。外部 provider 的真实执行仍需按具体 provider 单独验收。

## 当前迭代

- [统一 Backlog](./backlog.md) 维护需求来源、优先级、62 个任务的依赖、状态与验证要求。
- [M0–M5 Roadmap](./2026-09-15-version-map.md#roadmap) 维护迭代完成条件及发布边界。M0、M1、M2 已关闭；M3 的 TASK-016、TASK-017、TASK-018、TASK-021 已完成，继续推进真实业务回归与跨入口契约。

## 当前实现契约与历史核销

- [架构与关键决策](../architecture.md)：当前运行形态、存储、会话、证据和信任边界。
- [HTTP API 契约](../api.md)：真实路由、版本约束、稳定错误码和退役入口。
- [贡献与发布指南](../../CONTRIBUTING.md)：测试、提交、文档维护和发布步骤。
- [2026-12-25 历史文档核销](./2026-12-25-documentation-audit.md)：基线 74 份文档的 Keep / Update / Merge / Archive / Delete / Pending 去向与需求 ID 映射。

## 已发布质量基线

| 文档 | 说明 |
| --- | --- |
| [2026-08-25-requirements.md](./2026-08-25-requirements.md) | `0.2–0.5` 质量域原始需求与事实边界 |
| [2026-08-25-solution-design.md](./2026-08-25-solution-design.md) | 质量域方案 |
| [2026-08-25-technical-design.md](./2026-08-25-technical-design.md) | 质量域技术契约 |
| [2026-08-27-implementation-status.md](./2026-08-27-implementation-status.md) | v0.4.0 基线中的实际实现边界 |
| [2026-08-25-quality-workbench-0.5.0.md](../superpowers/plans/2026-08-25-quality-workbench-0.5.0.md) | 已完成的历史质量门禁计划，不是当前 0.5.0 计划 |

这些文档描述证据、失败分析、回归、运行对比、`PASS/WARN/BLOCK`、例外和交付报告；它们不证明 Harness 0.1.6 宿主兼容性，也不替代本轮验证。

## 当前路线：`0.5.0`—`1.0.0`

### 后续需求草案

| 文档 | 说明 |
| --- | --- |
| [2026-12-11-testcase-update-test-plan-create-api-requirements.md](./2026-12-11-testcase-update-test-plan-create-api-requirements.md) | Issue #27：用例正文更新、初始测试计划创建及证据一致性要求 |

### 需求、方案与技术契约

| 文档 | 说明 |
| --- | --- |
| [2026-09-15-requirements.md](./2026-09-15-requirements.md) | 新路线的分版目标与验收范围 |
| [2026-09-15-solution-design.md](./2026-09-15-solution-design.md) | Harness 集成与 Workbench 演进方案 |
| [2026-09-15-technical-design.md](./2026-09-15-technical-design.md) | 兼容契约、Panel、执行、智能分析技术边界 |
| [2026-09-23-workbench-0.6-native-execution-action-desk-design.md](../superpowers/specs/2026-09-23-workbench-0.6-native-execution-action-desk-design.md) | 0.6 Native QA Execution & Action Desk 设计规格 |
| [2026-09-15-getting-started.md](./2026-09-15-getting-started.md) | 从 0.4.1 开始实施和验证 |
| [2026-09-15-harness-compatibility.md](./2026-09-15-harness-compatibility.md) | 0.5.0 Panel/Slot 兼容矩阵与证据记录（含 0.4.1 历史基线） |
| [2026-12-13-harness-0.3.0-rc1-impact-assessment.md](./2026-12-13-harness-0.3.0-rc1-impact-assessment.md) | `dsh-v0.3.0-rc.1` 升级影响：模型目录 RPC 迁移与实宿主 Smoke 记录 |
| [2026-12-27-harness-0.4.0-rc1-impact-assessment.md](./2026-12-27-harness-0.4.0-rc1-impact-assessment.md) | `dsh-v0.4.0-rc.1` 升级影响：移除已退役的 workflow/Ralph preset 行，修复旧会话恢复失败 |

### 分版设计与历史实施依据

| 计划 | 主题 |
| --- | --- |
| [2026-09-15-workbench-iterations.md](../superpowers/plans/2026-09-15-workbench-iterations.md) | Harness 分版规划背景，当前排期见上方 Roadmap |
| [2026-09-15-workbench-0.4.1.md](../superpowers/plans/2026-09-15-workbench-0.4.1.md) | Harness 0.1.6 兼容性加固 |
| [2026-09-15-workbench-0.5.0.md](../superpowers/plans/2026-09-15-workbench-0.5.0.md) | Native Harness Panel Integration |
| [2026-09-15-workbench-0.6.0.md](../superpowers/plans/2026-09-15-workbench-0.6.0.md) | Native QA Execution & Action Desk |
| [2026-09-15-workbench-0.7.0.md](../superpowers/plans/2026-09-15-workbench-0.7.0.md) | AI Quality Intelligence |
| [2026-09-15-workbench-1.0.0.md](../superpowers/plans/2026-09-15-workbench-1.0.0.md) | AI-Native QA Workbench 收口 |

`0.8.0` 已于 2026-12-01 发布为 v6 工作台界面改版。旧 `2026-09-08-workbench-0.8.0.md` 中的变更与回归范围，以及 `0.9.0` 草案，仍仅供历史追溯。

## 评审记录

- [界面评审](./reviews/ui-critique-zh.md)：0.6 首屏和信息层级的中文评审记录。
- [Impeccable 评审](./reviews/2026-08-21-ui-critique-impeccable.md)：2026-08-21 的历史静态审查结果。

## Post-1.0 Capability Roadmap

[Post-1.0 Capability Roadmap](./post-1.0-capability-roadmap.md) 记录 `1.0` 之后的 Quality Obligation、Evidence Graph、Adapter、Policy、Multi-Agent 和 Autonomous QE 方向。`Quality Intelligence` 已前移并在当前 `0.7.0` 首个可验证切片中交付，不再作为 Post-1.0 的首个 Release 目标。
