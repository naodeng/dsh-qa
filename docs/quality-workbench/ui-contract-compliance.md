# UI Contract Compliance & High-fidelity Refinement

Date: 2026-11-30 · Scope: existing DSH QA workbench only · Source of truth: `DESIGN.md`

This pass treats `DESIGN.md` as a contract, not a starting point. No navigation, workflow, data model, approval semantics, theme model, or DSH integration was redesigned. The work was: inventory the real UI, compare it with the contract, repair implementation drift, and verify the rendered result at the host widths and themes that actually ship.

## 1. UI Inventory

| Surface | Variants checked | Result |
|---|---|---|
| Shell | top bar, four destinations, chat entry, search icon, mobile nav row, status/version | compliant |
| 测试首页 | attention queue + DSH suggestions, metrics, mini calendar, active projects, activity, empty states, sample notice | refined |
| 项目看板 | six stages, all/project/iteration filters, side-panel horizontal columns, phone stack, empty stages, long names | refined |
| 日历排期 | month/week/day, toolbar, selected-day agenda, month summary, overflow, phone toolbar | refined |
| QA Skills | loading, loaded, filters, search, install/uninstall, pagination, empty catalog | refined |
| DSH 对话 | three-panel workspace, project sidebar, chat head, radar, composer, empty/placeholder states | refined |
| 项目详情 | header, six tabs, overview, requirements/cases, quality tasks, defects/risks, delivery/gate, activity | refined |
| 项目详情 · 门禁 | pending decision panel, approve/reject note, audit fields, computed gates | compliant |
| Overlays | settings, command palette, action desk, quick-preview drawer, create project, confirm/input dialogs | refined |
| Themes | light, dark, system at 720–1440 and 390 | verified |

Not applicable in this repository: native iOS/Android surfaces, marketing pages, marketplace checkout.

## 2. Design Compliance Matrix

| Dimension | Contract | Evidence | Status |
|---|---|---|---|
| Brand / action colour | `#004AC6` only | computed accent on buttons, links, selected nav | pass |
| Palette | warm-neutral page, white panel, semantic success/warning/danger | token audit + both themes | pass |
| Typography | page 28, section 18, labels 12–14, functional floor 12 | automated walk of visible text at 1440/1024/720/390 | pass (documented calendar + brand exceptions) |
| Icons | inline SVG, 18px, 1.8px stroke | 1135/1135 visible SVGs are 18×18 with 1.8px stroke | pass |
| Radii | controls 6–8, panels 12, status pills | representative computed audit | pass |
| Spacing | 2/4/8/12/16/24/32/48 scale | page insets, panel padding, row gaps | pass |
| Control heights | compact 28, default 32, input 36, tabs 38 | toolbar and form measurements | pass |
| Alignment | one page inset per breakpoint; shared panel edges | 24px desktop, 16px ≤960; page heads and panels aligned | pass |
| Board | six stages, internal horizontal scroll, phone stack, neutral stages | 720/834/1024/1440 + phone scroll test | pass |
| Calendar | full month reachable < 1180, 11px only for weekdays/pills | 42 cells at every width, no clipping | pass |
| Inspector | hidden < 1280, visible at 1280 | breakpoint test | pass |
| Long content | no host overflow, controls stay reachable | long Chinese/English project test | pass |
| Scroll ownership | one owner per region; no page-level horizontal scroll | 8 widths × pages; no overflow | pass |
| Overlays | fit host, focus enters, no clipping | settings/palette at 720 and 390 | pass |
| Themes | same structure, readable surfaces, no layout change | light/dark screenshots + dark overflow test | pass |
| Embedded host | container-driven layout, no fixed viewport sizing | browser simulation at host widths | partial (real DSH frame not automated) |

## 3. Findings Repaired

### P1 — Contract violations visible across the product

- **Icons were 13–17px with mixed optical weight.** 326 icons at 14px, 225 at 16px, 182 at 17px, plus 15px and 25px outliers. All visible icons now render at 18×18 with a 1.8px stroke; search glyphs no longer shrink inside flex toolbars.
- **Functional text below the 12px floor.** Board badges and feet were 10px; tab counts, due chips, project keys, live/radar labels, assistant metadata, palette hints and form notes were 10–11px. They are now 12px. Remaining 11px is limited to month-grid weekdays, compact calendar pills and the decorative logo letters, which the contract names as exceptions.
- **Control heights drifted inside toolbars.** The calendar toolbar mixed 26/28/31/32/34; skills mixed 26/28; the top bar mixed 28/30/34. Now: 32px top-bar controls, 32px calendar/skills/detail actions, 36px form fields, 30px nav items, 38px section tabs.
- **Page insets disagreed.** Dashboard was 18px at 1024/834 while other pages were 24/16; detail was 14px when other pages were 16px. Now 24px for desktop/side-panel and 16px for narrow widths, including the project detail header and layout.
- **Page titles were 24px while the contract says 28px.** Board, calendar, skills and project detail now use 28px; the phone detail entity title uses the documented 22px adaptation.
- **Radii drifted off the 6/8/12 scale.** 10px KPI cards, 7px form controls, 10px status selects, 9–10px rows and 5px filter chips were normalised. Calendar event pills keep 4px and status pills keep the pill radius.
- **Board cards carried five equal badges and a 10px foot.** They now use one 12px stat line (需求/用例/里程碑/缺陷), keep only semantic flags (待审批), and a 14px title. Empty stages on phones collapse from a fixed 230px to a 57px header.
- **Nested priority card.** The “优先处理” block inside the action queue was an inset card inside a card; it is now a divided row inside the queue surface.
- **High-frequency actions lacked icons.** Project detail primary/chat/files/edit/settings/delete, chat-head project detail/files, dashboard chat full/new, skills refresh and gate approve/reject now use the existing SVG family. Labels moved into spans so language switching preserves the icon.

### P2 — Polish and density

- `border-radius` and `font-size` guards were added at the end of `public/v6.css` for the specific legacy rules that won by specificity, without changing the cascade order or adding a second design system.
- Calendar toolbar is a two-row grid on phones, skills toolbar is one row, and the phone drawer hides the duplicated inner sidebar and uses a 2-column KPI grid.
- Sample-data strip is one row on phones; controls do not wrap into full-width bars.

## 4. CSS and Component Changes

- `public/v6.css`: icon contract, functional text floor, control heights/radii, page insets, board stat line, flattened queue, calendar/skills phone toolbars, drawer/mobile refinements, cascade guards.
- `public/index.html`: icon markup for high-frequency actions and label spans for i18n-safe icons.
- `public/app.js`: board card anatomy, labelled folder button span, gate action icons; no business logic change.
- `DESIGN.md`: Contract Additions (alignment, embedded workspace, component consistency, icons, density, scroll, overlays, visual DoD) and revision note.
- `test/e2e/visual-contract.spec.js`: seven new stable contract tests (tokens, control heights/insets, host widths/themes, inspector breakpoint, long content, overlays, focus ring).

## 5. Verification

| Command | Result |
|---|---|
| `npm run test:unit` | 319 passed |
| `npm run test:e2e` | 176 passed (baseline + prior feature tests + visual contract, three-page interaction/a11y, command palette, chat-header layout, logo asset, stage i18n, embedded rail, dashboard order, settings footer and skills toolbar) |
| `git diff --check` | pass |
| Overflow audit | 0 page-level horizontal overflow at 720/800/960/1024/1180/1280/1440/390, light + dark |
| Icon audit | 1135/1135 visible SVGs at 18×18, 1.8px stroke |
| Text audit | no functional text below 12px except the documented calendar/brand exceptions (11px remains only for 7 weekdays, 5 calendar pills and the decorative logo letters) |
| Calendar audit | 42 month cells reachable at every tested width |
| Visual review | before/after captures at 1440, 1180, 1024, 834, 720 and 390; light/dark; overlays and detail surfaces |

The verification uses a real Chromium render of the standalone workbench with the same CSS and DOM loaded inside the DSH host. It is **browser simulation**, not live DSH frame automation; the real host frame was not instrumented.

## 6. Remaining Issues / Not Verified

- **DSH host frame**: the side-panel iframe itself was not driven; widths 720–1180 are simulated with the same container CSS. Treat the host-specific iframe behaviour as not verified.
- **Full WCAG audit**: contrast was sampled for the main token pairs; a complete axe/Lighthouse pass with all states is still outstanding.
- **Skills first load**: the catalog takes 2–4 seconds on first open in this environment; a loading state prevents a false empty state, but there is no cache.
- **Calendar exceptions**: weekday headers and event pills remain 11px by contract; day numbers and agenda labels are 12px.
- **Native select popups and OS-level tooltips** are outside browser control and were not visually audited.
- Dead legacy `.global-search` rules remain in CSS after the search field was removed; removing them is a separate cleanup with no visual effect.
- The chart/analytics surface is not present, so no chart audit applies.

## 7. UI Quality Gate

| Group | Item | Status |
|---|---|---|
| DESIGN | brand colour unchanged | pass |
| DESIGN | typography matches contract (12–28 + documented exceptions) | pass |
| DESIGN | icons 18/1.8 | pass |
| DESIGN | control 6–8, panel 12 | pass |
| DESIGN | CSS cascade order preserved | pass |
| Pixel | page regions aligned | pass |
| Pixel | metric baselines aligned | pass |
| Pixel | button/input heights consistent | pass |
| Pixel | icon/text alignment | pass |
| Pixel | spacing/radii/borders unified | pass |
| Pixel | no meaningless nested cards | pass |
| Host | 720–1180 primary range | pass (simulated) |
| Host | 1440 layout | pass |
| Host | 1180 calendar contract | pass |
| Host | 1280 inspector contract | pass |
| Host | composer reachable | pass |
| Host | no global horizontal scroll | pass |
| Host | phone capability retained | pass |
| Host | command palette announced and arrow-selectable | pass |
| States | light/dark/system | pass |
| States | hover/active/focus-visible | pass |
| States | long text safe | pass |
| States | overlay not clipped | pass |
| States | loading no jitter | pass |
| States | empty/error clear | pass |
| States | IME composition does not submit | pass |
| States | transcript announced; controls named; keyboard skip/tab semantics | pass |
| Engineering | all actual pages inspected | pass |
| Engineering | second visual review | pass |
| Engineering | visual contract tests | pass |
| Engineering | regression suite | pass |
| Engineering | no unnecessary dependency | pass |
| Engineering | not-verified items recorded | pass (host frame / full WCAG) |

Score: **28/30**, with two partial items: real DSH host-frame verification and a full accessibility audit.

## 8. Three-page production pass (2026-11-30)

Scope: 测试首页, 项目详情, DSH 项目测试工作区.

### Phase 0 gaps found

| Priority | Page | Gap | Resolution |
|---|---|---|---|
| P0 | DSH workspace | Enter during Chinese IME composition submitted the prompt | composer ignores composing Enter/229; covered by a synthetic composition test |
| P0 | DSH workspace | transcript had no live-log semantics; composer had no programmatic label; stop was an unlabeled glyph button | `role=log`/`aria-live`, aria-busy during turns, hidden `<label>`, named SVG stop |
| P1 | 测试首页 | switching chat context had no confirmation when the chat rail was hidden | success toast names the project |
| P1 | 项目详情 | section tabs were buttons without tab semantics or arrow navigation; 6 overview fields had visible but unassociated labels | tablist/tab/tabpanel + arrow keys; labels bound with `for`; skip link added |
| P2 | DSH workspace | send/stop states were visual only | disabled/busy states retained, names and live region added |
| P2 | all | no keyboard bypass of the top bar | skip link + focusable main landmark |
| P1 | 项目详情 | design-stage recommendations were hardcoded names/descriptions, including a skill absent from the catalog | recommendations rank the real catalog, use its titles/descriptions/install state, and fall back to real type skills |
| P2 | Skills / project search | search inputs had only placeholders, so their accessible name was empty | `aria-label` bound to existing i18n search copy |
| P2 | Command palette | arrow keys changed selection but the field did not expose combobox/listbox semantics | `role=combobox`/`listbox`/`option`, `aria-activedescendant`, `aria-selected` |
| P2 | DSH chat head at 390px | the second project action wrapped onto its own row and the model box was 44px while actions were 32px | project actions become named 32px icon buttons; model selector is 32px with full model name in its title |
| P1 | DSH workspace header | the project name was ellipsized while the model selector and two actions consumed the row; at 1440 with both side panels open the title lost its context | the header is a pane container: title and compact actions share one row, the title wraps to two lines instead of ellipsizing, project actions are named 32px icons, and the model keeps a 200px label-free selector; below 560px actions move to a second row |
| P2 | Project sidebar selected row | the active item used an elevated card shadow and a 9px radius, unlike the quiet list surface | active state is the existing soft accent tint with an 8px radius; no border or elevation |
| — | 项目详情 | AI suggestions vs human approval are already separated in the dashboard; gate approval carries approver/time/note | verified, no change |

### Explicitly not inferred

- Chat messages are not automatically classified as “DSH analysis / recommendation / pending confirmation”: the host stream does not carry that classification, and inferring it from text would risk presenting AI suggestions as human decisions. The gate and action-queue surfaces remain the authoritative in-the-loop objects.
- Real DSH iframe and real IME candidate windows are not automated; the test uses browser simulation.

### Verification added

- composer ignores composing Enter and does not prevent the IME default.
- transcript exposes `role=log`, `aria-live=polite`; composer has an accessible name; stop is named.
- skip link reaches `#main-content`; detail tabs expose roles, ArrowRight moves focus and selection; project form labels resolve via `getByLabel`.
- Stage recommendation test now resolves the API catalog and asserts every recommended code exists there; the previously asserted `requirement-to-test` fixture name is gone.
- The previous 44px phone model-select assertion encoded the wrap defect; it now asserts 32px for the model selector and both project actions, so the toolbar cannot regress to two rows.
- Full run after these changes: **319 unit + 176 Playwright** (see results below).

### Residual risk

- The stop button is hidden when idle; its accessible name is asserted on the attribute rather than through the accessibility tree.
- The composer is disabled in standalone mode; embedded send/stop behaviour is covered by code review and the existing host tests, not by a live host in this run.

### Dashboard DSH rail follow-up

The embedded dashboard rail repeated the project name/key/stage in three bands (copilot header, radar strip, chat header), then also repeated the product, mode and counts. The rail now exposes only the contract's primary context:

- project name (two-line allowance, no ellipsis for the sample data);
- project key + workflow stage;
- model selector;
- compact icon-only full-screen and new-chat actions.

The radar strip, duplicate context label, product line and duplicate test-mode label are hidden in the rail; counts and policy remain available in the full DSH workspace. The same duplicate `DSH 测试模式` line was removed from the full workspace header: the runtime status bar remains the single place for connection/mode/model/skills/commands. Verified by a browser simulation of the embedded rail at 1498px; the live DSH host frame remains **Not Verified**.

### Review follow-up fixes

- Skills repository catalog now falls back to the markdown index when the GitHub tree is empty or yields no usable skills, not only on a failed request.
- Stage skill recommendations re-resolve the catalog after an interface-language switch; a regression test compares each recommended card with the English catalog title.
- `.service-status.standalone` now uses the defined `--v6-page` token.
- The embedded dashboard rail has a browser-simulation regression test (project name/key, stage, 180px model, 28px actions, hidden radar/context label, no overflow). The real DSH host frame remains **Not Verified**.
- Stage install buttons are disabled while an install is in flight.
- Removed two dead duplicate responsive rules; the broader v6 CSS consolidation remains a follow-up because it is a no-behavior refactor with visual risk.
- Documented that the in-app brand mark and the package/plugin icon are separate marks.

### Design-taste refinement

- Dashboard now follows attention → quality summary → projects; the metric strip is a full-width row inside the dashboard grid.
- KPI gate keeps the shared label/value/scope baseline; verified evidence is a corner chip with the same click target.
- Inspector risks are rows divided by rules inside one panel, not nested cards.
- Calendar year/month/date controls are one grouped cluster; board stage counts are plain text and drop hints only appear while dragging.
- Skills install actions are tonal, and skill cards use category icons; settings has a sticky footer.
- Runtime status no longer repeats “测试模式” inside the descriptive text.
- Coarse-pointer icon controls get a 40px minimum target.
- Added tests for dashboard order and the short-height settings footer. Broader v6 CSS consolidation remains a deferred engineering task.
