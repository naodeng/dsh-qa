# 历史文档核销（2026-12-25）

基线：`8413638`（`v0.8.2`），覆盖 `git ls-tree -r --name-only 8413638 -- docs` 的 74 份文件，其中 29 份计划、9 份规格、8 份评审。当前路线与发布边界见 [版本语义与路线图](./2026-09-15-version-map.md)，任务与证据见 [Backlog](./backlog.md)，当前实现契约见 [架构](../architecture.md) 与 [API](../api.md)。

处置口径：

- **Keep**：仍有设计或验证参考价值，保留原位；不是当前入口。
- **Update**：本轮已修订内容或修复链接。
- **Merge**：唯一有效内容已并入当前 Backlog、Roadmap 或实现契约，原文件保留为历史依据，不物理合并。
- **Archive**：已实施、被取代或只保留历史证据，不再作为现行依据；不删除原文。
- **Pending**：需负责人决定去留，本轮不删除。
- **Delete**：本轮 0 份；没有未经确认删除历史文档。

数量：Keep 29、Update 7、Merge 5、Archive 32、Pending 1、Delete 0，合计 74。

## 逐文件去向

| 基线文档 | 去向 | 映射 ID | 依据 / 后续行动 |
| --- | --- | --- | --- |
| [README.md](../README.md) | Update | ENG-002; GOV-007 | 补充当前实现契约、历史核销与静态预检入口。 |
| [dsh-qa-quality-workflow.svg](../diagram/quality-workflow/dsh-qa-quality-workflow.svg) | Keep | ENG-002 | README 使用的质量流程图，随打包资源交付。 |
| [2026-08-25-requirements.md](./2026-08-25-requirements.md) | Keep | QA-001–022（质量域历史基线） | 0.2–0.5 质量域原始需求、方案与契约；仍为 QA-001–022 的背景依据。 |
| [2026-08-25-solution-design.md](./2026-08-25-solution-design.md) | Keep | QA-001–022（质量域历史基线） | 0.2–0.5 质量域原始需求、方案与契约；仍为 QA-001–022 的背景依据。 |
| [2026-08-25-technical-design.md](./2026-08-25-technical-design.md) | Keep | QA-001–022（质量域历史基线） | 0.2–0.5 质量域原始需求、方案与契约；仍为 QA-001–022 的背景依据。 |
| [2026-08-27-implementation-status.md](./2026-08-27-implementation-status.md) | Keep | QA-023; ENG-002 | v0.4.0 质量域实现状态，历史验证范围明确。 |
| [2026-09-08-getting-started.md](./2026-09-08-getting-started.md) | Merge | ENG-002; QA-024 | 旧 0.6–1.0 草案；有效目标已归并到统一 Backlog/Roadmap，原文件保留为历史草案。 |
| [2026-09-08-requirements.md](./2026-09-08-requirements.md) | Merge | ENG-002; QA-024 | 旧 0.6–1.0 草案；有效目标已归并到统一 Backlog/Roadmap，原文件保留为历史草案。 |
| [2026-09-08-solution-design.md](./2026-09-08-solution-design.md) | Merge | ENG-002; QA-024 | 旧 0.6–1.0 草案；有效目标已归并到统一 Backlog/Roadmap，原文件保留为历史草案。 |
| [2026-09-08-technical-design.md](./2026-09-08-technical-design.md) | Merge | ENG-002; QA-024 | 旧 0.6–1.0 草案；有效目标已归并到统一 Backlog/Roadmap，原文件保留为历史草案。 |
| [2026-09-15-getting-started.md](./2026-09-15-getting-started.md) | Keep | QA-023; TASK-035 | 0.4.1–1.0 Harness 集成路线的实施起点与验证步骤。 |
| [2026-09-15-harness-compatibility.md](./2026-09-15-harness-compatibility.md) | Keep | QA-023; TASK-035 | Panel/Slot 兼容矩阵与真实宿主证据，保留历史基线。 |
| [2026-09-15-requirements.md](./2026-09-15-requirements.md) | Keep | QA-024; TASK-035; TASK-036 | Harness 集成与 1.0 目标的设计依据；当前实现契约由 architecture.md/api.md 承接。 |
| [2026-09-15-solution-design.md](./2026-09-15-solution-design.md) | Keep | QA-024; TASK-035; TASK-036 | Harness 集成与 1.0 目标的设计依据；当前实现契约由 architecture.md/api.md 承接。 |
| [2026-09-15-technical-design.md](./2026-09-15-technical-design.md) | Keep | QA-024; TASK-035; TASK-036 | Harness 集成与 1.0 目标的设计依据；当前实现契约由 architecture.md/api.md 承接。 |
| [2026-09-15-version-map.md](./2026-09-15-version-map.md) | Update | GOV-017; ENG-002 | 当前版本语义、M0–M5 路线与发布边界的唯一入口；本轮补充进度。 |
| [2026-09-22-harness-0.1.7-impact-assessment.md](./2026-09-22-harness-0.1.7-impact-assessment.md) | Keep | QA-023; TASK-035 | Harness 升级影响证据与兼容性记录，限定版本和验证范围。 |
| [2026-09-24-harness-0.1.7-rc1-impact-assessment.md](./2026-09-24-harness-0.1.7-rc1-impact-assessment.md) | Keep | QA-023; TASK-035 | Harness 升级影响证据与兼容性记录，限定版本和验证范围。 |
| [2026-09-30-harness-discussion-8340-reference.md](./2026-09-30-harness-discussion-8340-reference.md) | Keep | QA-023; TASK-035 | Harness 升级影响证据与兼容性记录，限定版本和验证范围。 |
| [2026-12-13-harness-0.3.0-rc1-impact-assessment.md](./2026-12-13-harness-0.3.0-rc1-impact-assessment.md) | Keep | QA-023; TASK-035 | Harness 升级影响证据与兼容性记录，限定版本和验证范围。 |
| [README.md](./README.md) | Update | ENG-002; GOV-007 | 当前文档入口：区分当前实现契约、发布基线与历史实施依据。 |
| [final-ui-polish-2026-11-30.md](./final-ui-polish-2026-11-30.md) | Archive | ENG-005 | 已实施的 UI 收尾记录，保留设计证据。 |
| [post-1.0-capability-roadmap.md](./post-1.0-capability-roadmap.md) | Keep | EXP-001–006 | Post-1.0 长期候选与启动条件，不计入当前 62 个任务。 |
| [2026-08-21-ui-critique-impeccable.md](./reviews/2026-08-21-ui-critique-impeccable.md) | Archive | ENG-005 | 历史 UI 草稿评审链，保留原结论和版本边界。 |
| [2026-11-27-ui-revision-plan.md](./reviews/2026-11-27-ui-revision-plan.md) | Archive | ENG-005 | 历史 UI 草稿评审链，保留原结论和版本边界。 |
| [2026-11-27-ui-v2-review.md](./reviews/2026-11-27-ui-v2-review.md) | Archive | ENG-005 | 历史 UI 草稿评审链，保留原结论和版本边界。 |
| [2026-11-27-ui-v3-review.md](./reviews/2026-11-27-ui-v3-review.md) | Archive | ENG-005 | 历史 UI 草稿评审链，保留原结论和版本边界。 |
| [2026-11-27-ui-v4-review.md](./reviews/2026-11-27-ui-v4-review.md) | Archive | ENG-005 | 历史 UI 草稿评审链，保留原结论和版本边界。 |
| [2026-11-27-ui-v5-final-prompt.md](./reviews/2026-11-27-ui-v5-final-prompt.md) | Archive | ENG-005 | 历史 UI 草稿评审链，保留原结论和版本边界。 |
| [2026-11-27-ui-v5-review.md](./reviews/2026-11-27-ui-v5-review.md) | Archive | ENG-005 | 历史 UI 草稿评审链，保留原结论和版本边界。 |
| [ui-critique-zh.md](./reviews/ui-critique-zh.md) | Update | ENG-005; GOV-012 | 历史 UI 评审；修复失效的绝对路径链接为仓库相对链接。 |
| [ui-contract-compliance.md](./ui-contract-compliance.md) | Archive | ENG-005 | 历史 UI 契约符合性记录，不覆盖当前可访问性和视觉测试。 |
| [user-guide-en.md](./user-guide-en.md) | Keep | GOV-008 | 双语安装与使用指南；与 README 入口同步。 |
| [user-guide-zh-CN.md](./user-guide-zh-CN.md) | Keep | GOV-008 | 双语安装与使用指南；与 README 入口同步。 |
| [ai-novel-writer-character-settings.md](../superpowers/explorations/ai-novel-writer-character-settings.md) | Pending | — | 与 dsh-qa 当前需求无直接关联的探索记录；不删除，等待负责人决定保留/归档。 |
| [figma-high-fidelity-review-process.md](../superpowers/figma-high-fidelity-review-process.md) | Keep | ENG-002 | 设计审查流程参考，不属于产品运行时契约。 |
| [2026-08-20-testing-and-agents.md](../superpowers/plans/2026-08-20-testing-and-agents.md) | Update | GOV-002; GOV-003; GOV-004; GOV-012 | 测试与协作文档已按当前命令、CI 和文档检查更新到 AGENTS.md/CONTRIBUTING.md。 |
| [2026-08-21-quality-control-room-ui.md](../superpowers/plans/2026-08-21-quality-control-room-ui.md) | Archive | ENG-005; ENG-002 | 已实施或被后续设计取代的历史计划。 |
| [2026-08-24-quality-control-preset.md](../superpowers/plans/2026-08-24-quality-control-preset.md) | Keep | QA-024; TASK-035 | quality-control preset 的设计与实施依据；独立 bundle 真实验收仍按 TASK-035。 |
| [2026-08-25-quality-workbench-0.2.0.md](../superpowers/plans/2026-08-25-quality-workbench-0.2.0.md) | Archive | QA-001–022（质量域历史基线） | 质量任务、执行、证据/回归/门禁的早期实施计划，原始证据保留。 |
| [2026-08-25-quality-workbench-0.3.0.md](../superpowers/plans/2026-08-25-quality-workbench-0.3.0.md) | Archive | QA-001–022（质量域历史基线） | 质量任务、执行、证据/回归/门禁的早期实施计划，原始证据保留。 |
| [2026-08-25-quality-workbench-0.4.0.md](../superpowers/plans/2026-08-25-quality-workbench-0.4.0.md) | Archive | QA-001–022（质量域历史基线） | 质量任务、执行、证据/回归/门禁的早期实施计划，原始证据保留。 |
| [2026-08-25-quality-workbench-0.5.0.md](../superpowers/plans/2026-08-25-quality-workbench-0.5.0.md) | Archive | QA-016; QA-017 | 历史质量门禁 0.5.0 计划（不是 Harness Panel 0.5.0）；在版本路线中已说明。 |
| [2026-08-25-quality-workbench-iterations.md](../superpowers/plans/2026-08-25-quality-workbench-iterations.md) | Archive | ENG-005; ENG-002 | 已实施或被后续设计取代的历史计划。 |
| [2026-08-28-quality-workbench-review-fixes.md](../superpowers/plans/2026-08-28-quality-workbench-review-fixes.md) | Archive | ENG-005; ENG-002 | 已实施或被后续设计取代的历史计划。 |
| [2026-09-08-workbench-0.6.0.md](../superpowers/plans/2026-09-08-workbench-0.6.0.md) | Archive | ENG-002; QA-024 | 0.6–1.0 体验路线历史草案；当前排期以统一 Roadmap 为准。 |
| [2026-09-08-workbench-0.7.0.md](../superpowers/plans/2026-09-08-workbench-0.7.0.md) | Archive | ENG-002; QA-024 | 0.6–1.0 体验路线历史草案；当前排期以统一 Roadmap 为准。 |
| [2026-09-08-workbench-0.8.0.md](../superpowers/plans/2026-09-08-workbench-0.8.0.md) | Archive | ENG-002; QA-024 | 0.6–1.0 体验路线历史草案；当前排期以统一 Roadmap 为准。 |
| [2026-09-08-workbench-0.9.0.md](../superpowers/plans/2026-09-08-workbench-0.9.0.md) | Archive | ENG-002; QA-024 | 0.6–1.0 体验路线历史草案；当前排期以统一 Roadmap 为准。 |
| [2026-09-08-workbench-1.0.0.md](../superpowers/plans/2026-09-08-workbench-1.0.0.md) | Archive | ENG-002; QA-024 | 0.6–1.0 体验路线历史草案；当前排期以统一 Roadmap 为准。 |
| [2026-09-08-workbench-iterations.md](../superpowers/plans/2026-09-08-workbench-iterations.md) | Archive | ENG-002; QA-024 | 0.6–1.0 体验路线历史草案；当前排期以统一 Roadmap 为准。 |
| [2026-09-15-quality-workbench-roadmap-docs.md](../superpowers/plans/2026-09-15-quality-workbench-roadmap-docs.md) | Archive | ENG-002; GOV-017 | Roadmap 文档整合的历史完成记录，保留原始验证依据。 |
| [2026-09-15-workbench-0.4.1.md](../superpowers/plans/2026-09-15-workbench-0.4.1.md) | Archive | QA-023; TASK-035 | Harness 兼容性加固/Panel 历史实施记录。 |
| [2026-09-15-workbench-0.5.0.md](../superpowers/plans/2026-09-15-workbench-0.5.0.md) | Archive | QA-023; TASK-035 | Harness 兼容性加固/Panel 历史实施记录。 |
| [2026-09-15-workbench-0.6.0.md](../superpowers/plans/2026-09-15-workbench-0.6.0.md) | Keep | QA-024; TASK-035; TASK-036 | 1.0 主路径与 AI-Native 规划的设计依据；未完成项按 Backlog 跟踪。 |
| [2026-09-15-workbench-0.7.0.md](../superpowers/plans/2026-09-15-workbench-0.7.0.md) | Keep | QA-024; TASK-035; TASK-036 | 1.0 主路径与 AI-Native 规划的设计依据；未完成项按 Backlog 跟踪。 |
| [2026-09-15-workbench-1.0.0.md](../superpowers/plans/2026-09-15-workbench-1.0.0.md) | Keep | QA-024; TASK-035; TASK-036 | 1.0 主路径与 AI-Native 规划的设计依据；未完成项按 Backlog 跟踪。 |
| [2026-09-15-workbench-iterations.md](../superpowers/plans/2026-09-15-workbench-iterations.md) | Merge | ENG-002; GOV-017 | 分版实施顺序已并入当前 Roadmap；原文件保留为迭代设计背景。 |
| [2026-09-22-harness-0.1.7-compatibility.md](../superpowers/plans/2026-09-22-harness-0.1.7-compatibility.md) | Archive | QA-023; TASK-035 | Harness 兼容性加固/Panel 历史实施记录。 |
| [2026-09-23-workbench-quiet-studio-ui-redesign.md](../superpowers/plans/2026-09-23-workbench-quiet-studio-ui-redesign.md) | Archive | ENG-005; ENG-002 | 已实施的设计/文档整理计划，保留历史实现依据。 |
| [2026-09-27-workbench-0.7-deterministic-quality-insights.md](../superpowers/plans/2026-09-27-workbench-0.7-deterministic-quality-insights.md) | Archive | QA-024; QA-020 | 已实施的确定性 Insight 与 DSH 附件功能计划。 |
| [2026-11-06-dsh-attachment-upload.md](../superpowers/plans/2026-11-06-dsh-attachment-upload.md) | Archive | QA-024; QA-020 | 已实施的确定性 Insight 与 DSH 附件功能计划。 |
| [2026-11-11-workbench-typography-refinement.md](../superpowers/plans/2026-11-11-workbench-typography-refinement.md) | Archive | ENG-005; ENG-002 | 已实施的设计/文档整理计划，保留历史实现依据。 |
| [2026-11-15-project-detail-workspace.md](../superpowers/plans/2026-11-15-project-detail-workspace.md) | Archive | ENG-005; ENG-002 | 已实施的设计/文档整理计划，保留历史实现依据。 |
| [2026-12-03-readme-standard-restructure.md](../superpowers/plans/2026-12-03-readme-standard-restructure.md) | Archive | ENG-005; ENG-002 | 已实施的设计/文档整理计划，保留历史实现依据。 |
| [2026-08-20-testing-and-agents-design.md](../superpowers/specs/2026-08-20-testing-and-agents-design.md) | Update | GOV-002; GOV-003; GOV-004; GOV-012 | 测试与协作文档已按当前命令、CI 和文档检查更新到 AGENTS.md/CONTRIBUTING.md。 |
| [2026-08-24-quality-control-preset-design.md](../superpowers/specs/2026-08-24-quality-control-preset-design.md) | Keep | QA-024; TASK-035 | quality-control preset 的设计与实施依据；独立 bundle 真实验收仍按 TASK-035。 |
| [2026-09-23-workbench-0.6-native-execution-action-desk-design.md](../superpowers/specs/2026-09-23-workbench-0.6-native-execution-action-desk-design.md) | Keep | QA-024; QA-020; ENG-005 | 与当前执行、Insight、附件或 UI 能力相关的设计规格，保留为历史依据。 |
| [2026-09-23-workbench-quiet-studio-ui-redesign-design.md](../superpowers/specs/2026-09-23-workbench-quiet-studio-ui-redesign-design.md) | Keep | QA-024; QA-020; ENG-005 | 与当前执行、Insight、附件或 UI 能力相关的设计规格，保留为历史依据。 |
| [2026-09-27-workbench-0.7-deterministic-quality-insights-design.md](../superpowers/specs/2026-09-27-workbench-0.7-deterministic-quality-insights-design.md) | Keep | QA-024; QA-020; ENG-005 | 与当前执行、Insight、附件或 UI 能力相关的设计规格，保留为历史依据。 |
| [2026-11-06-dsh-attachment-upload-design.md](../superpowers/specs/2026-11-06-dsh-attachment-upload-design.md) | Keep | QA-024; QA-020; ENG-005 | 与当前执行、Insight、附件或 UI 能力相关的设计规格，保留为历史依据。 |
| [2026-11-11-workbench-typography-refinement-design.md](../superpowers/specs/2026-11-11-workbench-typography-refinement-design.md) | Keep | QA-024; QA-020; ENG-005 | 与当前执行、Insight、附件或 UI 能力相关的设计规格，保留为历史依据。 |
| [2026-11-15-project-detail-workspace-design.md](../superpowers/specs/2026-11-15-project-detail-workspace-design.md) | Keep | QA-024; QA-020; ENG-005 | 与当前执行、Insight、附件或 UI 能力相关的设计规格，保留为历史依据。 |
| [2026-12-03-readme-structure-design.md](../superpowers/specs/2026-12-03-readme-structure-design.md) | Update | GOV-008; ENG-002 | README 结构设计已落地，并由 GOV-008 同步当前入口和双语说明。 |

## 本轮范围说明

- 74 份基线文件全部有去向；其中唯一 `Pending` 是与当前产品无直接关联的 `docs/superpowers/explorations/ai-novel-writer-character-settings.md`，保留等待负责人决定，不删除。
- 当前新文档（Backlog、Issue #27 需求草案、`docs/architecture.md`、`docs/api.md`、`CONTRIBUTING.md`、本核销和用户草稿 `docs/blog/`）不在 74 份基线统计内；`docs/blog/` 仍作为未提交用户草稿保留，未被实现提交混入。
- 历史文件保留原始日期、验证范围和未知字段；本轮仅修复失效的本地链接并在当前索引说明去向，没有改写历史结论。
- 自动检查：`npm run check:docs` 验证全部当前 Markdown 的本地路径、锚点和版本/双语入口；`npm run check:docs:package` 区分仓库专用链接与 npm 包内入口链接。

## 生成物、原型与忽略规则核对（GOV-013 / GOV-014）

- **旧会话实现**：`store.js` 的 `loadConv`、`saveConv`、`clearConv` 与 `CONV_DIR` 仍是历史本地 `data/conv/` 的读写兼容层；检索当前 `server/`、`lib/`、`public/` 和路由后，没有新入口调用它。独立对话、停止、`/conv` 和 `/api/settings` 相关路由返回 `410`；`http-api.test.js` 验证旧 `conv/<projectId>.json` 在请求后原样保留。删除旧辅助函数列为 **Pending**，本轮不删除历史数据。
- **原型**：`public/prototype-dsh-session-error.html` 是 DSH 会话错误状态的交互原型，当前没有从运行时代码或 README 入口直接引用；仍随 `public/` 打包。未确认是否继续保留，列 **Pending**，不删除。
- **截图与展示素材**：`assets/dsh-qa-github-social-preview.jpg`、`assets/dsh-qa-workbench.png` 被双语 README 引用；`screenshots.json` 只登记工作台截图，交付包已包含 `assets/`；`public/assets/qa-workbench-*` 被工作台界面引用。保留现有素材，不删除未引用文件。
- **启动与安装脚本**：`start.command` 是独立的 macOS 本地启动器；`scripts/install-qa-preset.sh`、`scripts/install-quality-control-preset.sh`、`scripts/install-qa-skills.sh` 被文档/兼容性测试引用并随 `scripts/` 打包；`preset/qa/` 与 `preset/quality-control/` 是 DSH 打包入口。未删除或移动安装脚本。（2026-12-27 后续去向：单 preset 合并已删除 `scripts/install-quality-control-preset.sh` 与 `preset/quality-control/`，统一使用 `preset/qa/` 与 `scripts/install-qa-preset.sh`。）
- **忽略规则**：`.gitignore` 覆盖 `data/`、`test/.data/`、`test/results/`、`playwright-report/`、`test-results/`、`.playwright-cli/`、`.superpowers/`、`.impeccable/`、`tmp/`、`output/playwright/` 和 `.DS_Store`；`git check-ignore` 对 `data/`、`test/results/`、`docs/.DS_Store` 生效。仓库中跟踪的 `.jpg`/`.png` 仅用于 README 与界面展示，属于有意素材。
