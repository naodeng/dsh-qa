<div align="right"><strong><a href="./README.md">🇨🇳 中文</a></strong> | <strong>🇬🇧 English</strong></div>

# dsh-qa · QA Workbench

[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-blue)](./LICENSE)
[![Version](https://img.shields.io/badge/version-0.8.2-informational)]()
[![NPM total downloads](https://img.shields.io/npm/dt/dsh-qa?label=NPM%20total%20downloads&logo=npm)](https://www.npmjs.com/package/dsh-qa)
[![Zero Runtime Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)]()
[![DSH qa Host Smoke](https://img.shields.io/badge/DSH-qa%20Host%20Smoke%206%20passed-0A7EA4)](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.1)

<p align="center">
  <img src="./assets/dsh-qa-github-social-preview.jpg" alt="dsh-qa: local QA workbench for DeepSeek Harness" width="960">
</p>

**dsh-qa is a local QA workbench for QA engineers and test leads who manage quality work on their own workstation.** It organizes test projects, requirements, cases, execution, evidence, and delivery gates in one workspace while reusing native DeepSeek Harness (DSH) sessions, models, skills, and commands.

## Contents

- [Project overview and scope](#project-overview-and-scope)
- [Core features and workflow](#core-features-and-workflow)
- [Install and get started](#install-and-get-started)
- [Companion QA Skills](#companion-qa-skills)
- [Data, integrations, and compatibility](#data-integrations-and-compatibility)
- [Development and verification](#development-and-verification)
- [Documentation](#documentation)
- [FAQ](#faq)
- [Contributing](#contributing)
- [License](#license)

## Project overview and scope

| Workbench | Primary role | How it relates to dsh-qa |
| --- | --- | --- |
| DeepSeek Harness | Provides AI sessions, models, skills, commands, and the plugin runtime | dsh-qa runs as a plugin and uses these native capabilities |
| dsh-qa | Manages local QA projects, test materials, execution evidence, and quality gates | A structured workflow for one QA user's day-to-day quality work |
| Team project or test management system | Holds shared team workflows and cross-system records | Keep using an existing system when you need team synchronization; dsh-qa has no WPS or ZenTao connector or remote data sync |

dsh-qa is for QA engineers who want to manage test materials, execution records, and delivery evidence alongside DSH project conversations. Project data stays on the local machine. The workbench does not provide team collaboration, remote repository monitoring, or cross-system data synchronization.

## Core features and workflow

~~~mermaid
flowchart LR
  A[Requirements and acceptance criteria] --> B[Requirements and test cases]
  B --> C[Quality task and execution setup]
  C --> D[Controlled execution]
  D --> E[Evidence, failure analysis, and regression]
  E --> F{Quality gate}
  E -->|Retest needed| D
  F -->|PASS| G[Delivery report]
  F -->|WARN / BLOCK| H[Owner review]
~~~

| Stage | What it covers |
| --- | --- |
| Projects and plans | Manage test projects or iterations, with progress shown on the dashboard, kanban, and calendar |
| Test materials | Maintain requirements, cases, defects, milestones, knowledge, and reports |
| DSH collaboration | Each project uses its own DSH session and automatically enters qa Test Mode; the preset also carries the end-to-end quality-control protocol |
| Execution and evidence | Manage quality tasks and profiles, run supported Host jobs, archive evidence, and work through failures and regression |
| Delivery review | Calculate PASS / WARN / BLOCK from run provenance, evidence, test results, and risks; owners review actionable items |

The UI provides execution-profile setup, Host execution, and gate evaluation. Testcase definition edits, test-plan creation/review, and local run previews still require server API calls.

Quality gates check run provenance, verified evidence, critical test results, and risks; an unfinished run is not treated as a final result. Real execution through an external provider requires provider-specific acceptance.

<details>
<summary>View the workbench screenshot</summary>

<img src="./assets/dsh-qa-workbench.png" alt="dsh-qa dashboard and project quality information" width="1200">
</details>

## Install and get started

### Install in DSH Web (recommended)

~~~bash
npx --yes @deepseek-ai/dsh plugin --profile web add dsh-qa
npx --yes @deepseek-ai/dsh web
~~~

After restarting DSH Web, open **QA Workbench** from the sidebar. The main bundle provides the unified `qa` preset (Test Mode with the end-to-end quality-control protocol). For a Harness source checkout or the official macOS client, follow the corresponding steps in the [English user guide](./docs/quality-workbench/user-guide-en.md).

### Run standalone

Node.js 18 or newer is required. Standalone mode manages local QA projects; DSH sessions, models, skills, and commands are available through the DSH plugin.

~~~bash
npm install -g dsh-qa
qabench
~~~

### First use

Create a test project or iteration, add requirements, acceptance criteria, and accessible code context, then maintain cases and risks and create a quality task. See the [English user guide](./docs/quality-workbench/user-guide-en.md) for execution and gate-evaluation steps.

## Companion QA Skills

[awesome-qa-skills](https://github.com/naodeng/awesome-qa-skills) is a bilingual library of QA Agent Skills for AI coding agents. It covers requirements analysis, test strategy and cases, functional/API/UI testing, regression, performance, security, and AI, LLM, and agent testing. Use dsh-qa to organize QA projects, execution records, evidence, and quality gates; use the skill library for task-specific testing guidance. Check the [upstream README](https://github.com/naodeng/awesome-qa-skills) for supported tools and installation instructions.

## Data, integrations, and compatibility

- In plugin mode, projects and materials are stored locally in `~/.dsh/dsh-qa/`; DSH stores its own conversations.
- Live kanban updates support multiple windows on the same machine. Project data is not synchronized with a team.
- A quality task can capture supported local Git diff snapshots. dsh-qa does not monitor remote repository changes or pull code.
- There is no WPS or ZenTao connector. DSH manages models, credentials, and permissions.
- Verified on DeepSeek Harness `dsh-v0.4.0-rc.1`: qa Host Smoke passed 6 tests (2026-12-27), with unit/API and E2E tests passing (2026-12-27). The current development build removes the workflow/Ralph preset rows retired in Harness 0.3.0-rc.3, fixing old QA session resume failures on Harness 0.4.0-rc.1; dsh-qa 0.8.2 fixes QA Skills website catalog parsing after the website changed its card class; 0.8.1 uses `models/catalog`, fixing the model-catalog 404 that affected 0.8.0 after Harness 0.3.0-rc.1 retired `session/modelCatalog`.
- The former `quality-control` preset is merged into the unified `qa` preset: existing `quality-control` sessions need a new session; if you previously installed the standalone `dsh-qa-quality-control` bundle or `preset/quality-control`, remove or disable it from the profile and set the profile default preset back to `qa`.
- dsh-qa passed testing with DeepSeek Harness `v0.2.3-alpha.2` (verified on 2026-12-03).
- The dsh-qa plugin integration was manually verified with DeepSeek Harness Desktop [v0.2.2-rc.1](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.2.2-rc.1) on 2026-11-06.
- Plugin loading, Test Mode (qa), and existing-session display were verified in the official macOS client running DeepSeek Harness v0.2.0-rc.2. The authenticated qa Host Smoke passed 6 tests on the same version.

## Development and verification

~~~bash
npm ci
npm start
npm run check
npm test
~~~

`npm run check` covers syntax, local documentation links/anchors, version badges, bilingual entry points, and npm entry documentation. `public/project-detail-model.js` projects requirement-to-case links into coverage states, counts, and verification points without changing project data. See the [contributing guide](./CONTRIBUTING.md) for the full workflow.

## Documentation

- [Backlog and 62 tasks](./docs/quality-workbench/backlog.md) · [M0–M5 roadmap](./docs/quality-workbench/2026-09-15-version-map.md#roadmap) (in Chinese)
- [Full installation and user guide](./docs/quality-workbench/user-guide-en.md)
- [Architecture and key decisions](./docs/architecture.md) · [HTTP API contract](./docs/api.md)
- [Quality Workbench design and roadmap docs](./docs/quality-workbench/README.md)
- [Quality delivery workflow diagram](./docs/diagram/quality-workflow/dsh-qa-quality-workflow.svg)
- [Changelog](./CHANGELOG.md)

## FAQ

- **No sidebar entry:** Restart DSH Web to load the plugin.
- **Model unavailable or authentication fails:** Check the provider, model, and credentials in DSH settings.
- **Skills or commands are missing:** Open the plugin from the DSH sidebar. Standalone mode does not provide DSH sessions.
- **The quality gate is BLOCK:** Review the delivery report for failed checks, evidence gaps, or risks, then have the owner decide what to address.

## Contributing

Issues and pull requests are welcome. Read the [contributing guide](./CONTRIBUTING.md) first; releases, tags, and npm publication require separate approval. Review the project license below before using or contributing to the project.

## License

[PolyForm Noncommercial License 1.0.0](./LICENSE), for non-commercial use only.

[中文 README](./README.md) · [中文使用指南](./docs/quality-workbench/user-guide-zh-CN.md) · [English user guide](./docs/quality-workbench/user-guide-en.md)
