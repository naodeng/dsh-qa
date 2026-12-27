# 测试工作区

`test/` 是仓库唯一的测试工作区，集中放置测试代码、测试数据、测试结果和测试依赖安装说明。

```text
test/
├── playwright.config.js       # 独立 E2E 配置
├── playwright.host.config.js  # Harness Smoke 配置
├── unit/        # Node 内置测试运行器的业务、API 和兼容性测试
├── e2e/         # Playwright 独立工作台和可选 Harness 宿主测试
├── fixtures/    # 可控的测试输入和执行 fixture
├── helpers/     # 测试数据和领域辅助模块
├── support/     # 测试运行支持代码，例如 Harness 鉴权解析
├── .data/       # 本地测试数据（自动生成，不提交）
└── results/     # Playwright 报告、trace 和失败附件（自动生成，不提交）
```

## 安装测试依赖

在仓库根目录执行：

```sh
npm ci
npx playwright install chromium
```

`npm ci` 按 `package-lock.json` 安装可复现的开发依赖；只有在主动修改依赖版本时才使用 `npm install`。本地 E2E 测试只需要 Chromium，不需要登录 DSH、真实模型或 API Key。若 Chromium 已安装，可跳过第二条命令。CI/Linux 环境使用 `npx playwright install --with-deps chromium`。

## 执行测试

```sh
npm run test:unit
QA_E2E_PORT=8913 npm run test:e2e
```

聚合命令：

```sh
npm test
```

### 真实 Harness 宿主

使用独立的临时 Web profile。测试会创建会话、排队提示词并绑定临时项目，请勿使用个人 Desktop 或日常 Web profile。完整回归需要 DSH 0.4.0-rc.1 和 `zstd` 命令。在仓库根目录启动宿主（可用 `DSH_BIN` 指定 CLI 路径）：

```sh
bash test/support/start-isolated-host.sh
```

脚本创建新的 `DSH_HOME` 和 `QA_DATA_DIR`，将合成的 v4 历史记录逐帧压缩写入会话目录，只额外安装当前仓库的 bundle。另开终端，使用刚输出的完整认证地址，不要分享 token：

```sh
DSH_WEB_URL='http://127.0.0.1:3080/?token=...' \
DSH_HOST_VERSION='dsh-v0.4.0-rc.1' \
DSH_QA_ISOLATED=1 \
npm run test:host-smoke
```

确认恢复用例通过，覆盖 `session/resumeQueue`、原会话 ID 和 `qa` preset、历史消息快照及工作台展示。每次冷启动回归都重新运行脚本，避免复用内存中的会话。结束后按 Ctrl+C 停止宿主，可清理脚本输出的临时目录。

其他宿主省略 `DSH_QA_ISOLATED`，按实际版本设置 `DSH_HOST_VERSION`。此时跳过依赖预置会话的用例，通用测试只要求存在 `qa`。只有上述隔离环境才检查目录中没有 `quality-control`，因为其他 bundle 也能注册同名 preset。常规 `npm test` 不启动真实宿主。

## 结果位置

- 独立工作台 E2E 的 trace 和失败附件：`test/results/e2e/`
- Harness 宿主 Smoke 的 trace 和失败附件：`test/results/host-smoke/`
- 测试服务的 JSON 数据：`test/.data/`

这些内容均由 `.gitignore` 排除。产品运行时的 `data/`、质量执行器的 `output/playwright/` 和正式安装脚本 `scripts/install-*.sh` 不属于测试工作区，继续保持原位置。
