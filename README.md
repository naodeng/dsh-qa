<div align="right"><strong>🇨🇳 中文</strong> | <strong><a href="./README_EN.md">🇬🇧 English</a></strong></div>

# dsh-qa · 质量工作台

[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-blue)](./LICENSE)
[![Version](https://img.shields.io/badge/version-0.8.2-informational)]()
[![NPM 总下载量](https://img.shields.io/npm/dt/dsh-qa?label=NPM%20%E6%80%BB%E4%B8%8B%E8%BD%BD%E9%87%8F&logo=npm)](https://www.npmjs.com/package/dsh-qa)
[![Zero Runtime Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)]()
[![DSH qa Host Smoke](https://img.shields.io/badge/DSH-qa%20Host%20Smoke%206%20passed-0A7EA4)](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.1)

<p align="center">
  <img src="./assets/dsh-qa-github-social-preview.jpg" alt="dsh-qa：DeepSeek Harness 本地 QA 工作台" width="960">
</p>

**dsh-qa** 是运行在 DeepSeek Harness（DSH）中的本地 QA 工作台，面向在个人工作环境中管理质量流程的 QA 和测试负责人。它把测试项目、需求、用例、执行、证据与交付门禁放在一个工作区，并复用 DSH 原生会话、模型、技能和命令。

## 目录

- [项目简介与职责边界](#项目简介与职责边界)
- [核心功能与工作流](#核心功能与工作流)
- [安装与快速开始](#安装与快速开始)
- [配套 QA Skills](#配套-qa-skills)
- [数据、集成与兼容性](#数据集成与兼容性)
- [开发与验证](#开发与验证)
- [文档](#文档)
- [常见问题](#常见问题)
- [贡献](#贡献)
- [许可证](#许可证)

## 项目简介与职责边界

| 工作台 | 主要职责 | 与 dsh-qa 的关系 |
| --- | --- | --- |
| DeepSeek Harness | 提供 AI 会话、模型、技能、命令和插件运行环境 | dsh-qa 作为插件运行在 DSH 中，沿用这些原生能力 |
| dsh-qa | 在本机管理 QA 项目、测试材料、执行证据和质量门禁 | 为单个 QA 的日常质量工作提供结构化流程 |
| 团队项目或测试管理系统 | 承载团队共享流程和跨系统记录 | 需要团队同步时继续使用现有系统；dsh-qa 当前不提供 WPS、禅道连接器或远端数据同步 |

dsh-qa 适合希望在 DSH 项目会话旁维护测试材料、执行记录和交付依据的 QA。项目数据保存在本机；它不承担团队协作平台、远端仓库监控或跨系统数据同步的职责。

## 核心功能与工作流

~~~mermaid
flowchart LR
  A[需求与验收标准] --> B[需求与测试用例]
  B --> C[质量任务与执行准备]
  C --> D[受控执行]
  D --> E[证据、失败分析与回归]
  E --> F{质量门禁}
  E -->|需要复测| D
  F -->|PASS| G[交付报告]
  F -->|WARN / BLOCK| H[负责人评审]
~~~

| 环节 | 工作内容 |
| --- | --- |
| 项目与计划 | 管理测试项目或迭代，并通过首页、看板和日历跟踪进度 |
| 测试材料 | 维护需求、测试用例、缺陷、里程碑、知识和报告 |
| DSH 协作 | 每个项目使用独立 DSH 会话并自动进入 qa 测试模式；该 preset 同时包含测试与研发全流程质量控制协议 |
| 执行与证据 | 管理质量任务与执行配置，启动受支持的 Host 执行，归档证据并处理失败与回归 |
| 交付评审 | 按运行来源、证据、测试结果和风险计算 PASS / WARN / BLOCK，由负责人审核待处理项 |

界面提供执行配置、Host 执行和门禁评估；测试用例正文修改、测试计划创建/评审和本地运行预览目前仍需要通过服务端 API 完成。

质量门禁综合检查运行来源、已验证证据、关键测试结果与风险状态；未完成的运行不会作为最终结果。外部 provider 的真实执行能力需单独验收。

<details>
<summary>查看工作台界面截图</summary>

<img src="./assets/dsh-qa-workbench.png" alt="dsh-qa 测试首页与项目质量信息" width="1200">
</details>

## 安装与快速开始

### 在 DSH Web 中安装（推荐）

~~~bash
npx --yes @deepseek-ai/dsh plugin --profile web add dsh-qa
npx --yes @deepseek-ai/dsh web
~~~

重启 DSH Web 后，从侧边栏打开「质量工作台」。安装主 bundle 会提供统一的 `qa` preset（测试模式，含研发全流程质量控制协议）。使用 Harness 源码仓库或官方 macOS 客户端时，请按[中文使用指南](./docs/quality-workbench/user-guide-zh-CN.md)中的对应步骤安装。

### 独立运行

需要 Node.js 18 或更新版本。独立模式可查看和管理本地 QA 项目；DSH 对话、模型、技能与命令需从 DSH 插件入口使用。

~~~bash
npm install -g dsh-qa
qabench
~~~

### 首次使用

新建测试项目或迭代，补充需求、验收标准和可访问的代码上下文，再维护用例与风险、创建质量任务。后续执行和门禁操作见[中文使用指南](./docs/quality-workbench/user-guide-zh-CN.md)。

## 配套 QA Skills

[awesome-qa-skills](https://github.com/naodeng/awesome-qa-skills) 是面向 AI 编码 Agent 的双语 QA Agent Skills / AI 测试技能库，覆盖需求分析、测试策略与用例、功能/API/UI、回归、性能、安全，以及 AI、LLM 与 Agent 测试。dsh-qa 用于组织 QA 项目、执行记录、证据和质量门禁；需要具体测试方法时，可从该技能库中选择适用的 Skill。工具支持范围和安装方式请以[上游 README](https://github.com/naodeng/awesome-qa-skills)为准。

## 数据、集成与兼容性

- 插件模式的项目与材料保存在本机的 `~/.dsh/dsh-qa/`；DSH 对话由 DSH 自己保存。
- 看板实时更新用于同一台机器上的多个窗口，不会同步给其他团队成员。
- 质量任务可采集受支持的本地 Git diff 快照；dsh-qa 不监听远端仓库变化，也不会自动拉取代码。
- 当前没有 WPS 或禅道连接器。模型、密钥和权限由 DSH 管理。
- 已在 DeepSeek Harness `dsh-v0.4.0-rc.1` 上验证：qa Host Smoke 6 passed（验证日期：2026-12-27），单元/API 与 E2E 测试通过（验证日期：2026-12-27）。当前开发版移除了 Harness 0.3.0-rc.3 已退役的 workflow/Ralph preset 行，修复在 Harness 0.4.0-rc.1 上恢复旧 QA 会话失败的问题；dsh-qa 0.8.2 修复了 QA Skills 官网卡片结构调整后的目录解析问题；0.8.1 已改用 `models/catalog`，修复 0.8.0 在 Harness 0.3.0-rc.1 上因 `session/modelCatalog` 退役而出现的模型目录 404。
- 原 `quality-control` preset 已合并到统一的 `qa` preset：已有 `quality-control` 会话需要新建会话；如曾单独安装过 `dsh-qa-quality-control` bundle 或 `preset/quality-control`，请先从对应 profile 移除或禁用该 bundle，并把 profile 默认 preset 改回 `qa`。
- dsh-qa 已在 DeepSeek Harness `v0.2.3-alpha.2` 上测试通过（验证日期：2026-12-03）。
- 已在 DeepSeek Harness Desktop [v0.2.2-rc.1](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.2.2-rc.1) 上手动验证 dsh-qa 插件集成（验证日期：2026-11-06）。
- 已在 DeepSeek Harness v0.2.0-rc.2 官方 macOS 客户端验证插件加载、qa 测试模式和已有会话展示；同版本 qa Host Smoke 为 6 passed。

## 开发与验证

~~~bash
npm ci
npm start
npm run check
npm test
~~~

`npm run check` 覆盖语法、当前文档本地链接/锚点、版本徽标、中英文入口及 npm 包入口文档。`public/project-detail-model.js` 将需求与用例关联投影为覆盖状态、计数和验证点，不改动项目数据。更多约定见 [贡献指南](./CONTRIBUTING.md)。

## 文档

- [统一需求池与 62 项任务](./docs/quality-workbench/backlog.md) · [M0–M5 迭代路线图](./docs/quality-workbench/2026-09-15-version-map.md#roadmap)
- [完整安装与使用指南](./docs/quality-workbench/user-guide-zh-CN.md)
- [架构与关键决策](./docs/architecture.md) · [HTTP API 契约](./docs/api.md)
- [质量工作台设计与路线文档](./docs/quality-workbench/README.md)
- [质量交付流程图](./docs/diagram/quality-workflow/dsh-qa-quality-workflow.svg)
- [版本记录](./CHANGELOG.md)

## 常见问题

- **侧边栏没有入口**：重启 DSH Web，让插件重新加载。
- **模型不可用或鉴权失败**：在 DSH 设置中检查服务商、模型和凭据。
- **看不到技能或命令**：从 DSH 侧边栏打开插件；独立运行模式不提供 DSH 会话能力。
- **质量门禁为 BLOCK**：先查看交付报告中的失败检查、证据缺口或风险，再由负责人处理。

## 贡献

欢迎提交 Issue 与 PR。开始前请阅读 [贡献指南](./CONTRIBUTING.md)；发布、Tag 与 npm 发布需要单独授权。

## 许可证

[PolyForm Noncommercial License 1.0.0](./LICENSE)，仅限非商业用途。

[English README](./README_EN.md) · [中文使用指南](./docs/quality-workbench/user-guide-zh-CN.md) · [English user guide](./docs/quality-workbench/user-guide-en.md)
