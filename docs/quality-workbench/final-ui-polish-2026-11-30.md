# Final UI Polish — 2026-11-30

Scope: visual refinement only. No information architecture, navigation, workflow, API, or DSH session changes.

## Problems found and fixed

| # | Page / surface | Problem confirmed in render | Fix |
| --- | --- | --- | --- |
| 1 | QA Skills | Page title was 24px while the other primary pages were 28px. | Unified the catalog title to the existing 28px page-title scale. |
| 2 | Global top bar | “+ 新建” used a text plus instead of the existing inline SVG family. | Replaced it with an 18px / 1.8px-stroke SVG plus and kept the text label / accessible name. |
| 3 | Calendar | Selected day used a 2px outline that read as a heavy focus ring. | Kept a clear selected state with a 1px accent outline, soft accent background and filled day number; focus-visible remains 2px. |
| 4 | Assistant / standalone mode | Model selector showed “正在读取 DSH 模型…” indefinitely when opened outside the DSH sidebar. | Standalone mode now shows a disabled “请从 DSH 打开” option; embedded mode still shows the loading state while resolving the host model list. |
| 5 | Assistant / project detail | Long project titles could run against the edge of the header. | Added local wrapping for the workspace title and project-detail title without reducing font size. |
| 6 | QA Skills toolbar | The install target path could overflow in a narrow host panel. | Kept the path on one line with local ellipsis and min-width constraints. |
| 7 | Project board | All six stage headers used the blue accent dot, implying every stage was active. | Stage markers are now neutral; workflow position is still carried by the header and count. |
| 8 | Assistant project radar | `2 / 6` could be read as a completion ratio. | The label now reads “第 2 阶段 / 共 6 阶段” (or the English equivalent). |
| 9 | Assistant materials | Material rows used a single Hanzi as decoration. | Material and activity rows now use the existing inline SVG icon family. |
| 10 | Assistant standalone state | The status bar, empty state and composer note repeated the same DSH-open instruction. | The status bar is shortened and the duplicate composer note is hidden in standalone mode. |
| 11 | QA Skills cards | Install/uninstall actions were text-only. | Added the existing inline SVG download/remove icons; labels and accessible names are unchanged. |
| 12 | Project detail KPI | Verified evidence used a nested bordered chip. | Reduced it to a compact auxiliary label so the KPI group shares one visual structure. |
| 13 | New schedule modal | The native date input was taller than the type select on the same row. | Both controls now share a 40px height and one vertical baseline. |

## Verification

- Page title scale: 28px on dashboard, board, calendar and QA Skills.
- Calendar selected day: computed outline width `1px`; background is not transparent.
- Standalone assistant: model select is disabled and its first option is “请从 DSH 打开”.
- Top-bar new action: inline SVG resolves at 18×18px with 1.8px stroke.
- Board stage dots are neutral, not engineering blue.
- Skills install and uninstall actions keep their labels and gain semantic SVG icons.
- Project-detail verified evidence is a compact auxiliary label, not a nested card.
- Project radar position reads “第 2 阶段 / 共 6 阶段”.
- Standalone assistant hides the duplicate composer note and keeps one clear unavailable reason.
- Schedule modal date and type controls both measure 40px high.
- Existing visual-contract checks for 18px icons, 12px functional text, 28/32px control heights, page insets, calendar month visibility, 1280px inspector, overflow, focus rings, themes and sticky surfaces remain green.
- `git diff --check` passes.
- Unit tests: 319 passed.
- E2E: 179 passed.

## Files

- `public/index.html`
- `public/i18n.js`
- `public/app.js`
- `public/v6.css`
- `test/e2e/visual-contract.spec.js`

## Screenshots

Before/after captures were reviewed from the installed local service at `127.0.0.1:8899` at 1472×1000:

- Before: `tmp/dsh-pages/00-six-pages.png`
- After: `tmp/dsh-pages-after/00-after-six-pages.png`

These are review artifacts and are intentionally not committed.

## DSH host validation scope

The six pages were rendered against the real installed local workbench service, but the DSH host frame/session was not available to this review run. The assistant capture is therefore a **standalone browser capture**, not a live DSH-host conversation validation. Actual DSH test-mode chat remains unverified in this pass.

## Remaining risks

- No pixel-snapshot baseline is committed; computed-style, geometry and overflow contracts are the regression gate.
- Dark/system themes are covered by automated token/overflow checks, not a full manual visual pass.
- The v6 visual layer remains a large override layer; further polish should stay incremental and keep the existing contract tests green.
- Actual DSH-host chat behavior should be spot-checked once from the DSH sidebar.
