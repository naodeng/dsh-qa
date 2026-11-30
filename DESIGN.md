---
version: alpha
name: DSH QA Quality Control Room
description: Visual identity and interaction system for the local DSH QA workbench.
colors:
  primary: "#004AC6"
  ink: "#191B23"
  muted: "#4B505E"
  muted-strong: "#3D4250"
  faint-strong: "#5D6170"
  page: "#F7F7F5"
  panel: "#FFFFFF"
  panel-soft: "#F3F3F0"
  line: "#E2E4E9"
  line-strong: "#B9BDC8"
  action: "#004AC6"
  action-hover: "#0039A0"
  success: "#15803D"
  success-soft: "#DCFCE7"
  warning: "#B45309"
  warning-soft: "#FEF3C7"
  danger: "#BA1A1A"
  danger-soft: "#FFDAD6"
  dark-page: "#0F1117"
  dark-panel: "#171A23"
  dark-panel-soft: "#1D212C"
  dark-ink: "#F1F3F7"
  dark-muted: "#A7AEBE"
  dark-faint: "#8B93A7"
  dark-success: "#4ADE80"
typography:
  display:
    fontFamily: "var(--dsw-font-family, -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif)"
    fontSize: 1.75rem
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: normal
  section:
    fontFamily: "var(--dsw-font-family, -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif)"
    fontSize: 1.125rem
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "var(--dsw-font-family, -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif)"
    fontSize: 1rem
    lineHeight: 1.6
  label:
    fontFamily: "var(--dsw-font-family, -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif)"
    fontSize: 0.875rem
    lineHeight: 1.45
  code:
    fontFamily: "SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: 0.8125rem
    lineHeight: 1.4
rounded:
  none: 0px
  xs: 4px
  sm: 6px
  md: 8px
  control-lg: 8px
  lg: 12px
  panel: 12px
  panel-large: 12px
  pill: 999px
spacing:
  3xs: 2px
  2xs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
    height: 32px
  status-success:
    backgroundColor: "{colors.success-soft}"
    textColor: "{colors.success}"
    rounded: "{rounded.pill}"
  status-warning:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.warning}"
    rounded: "{rounded.pill}"
  status-danger:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger}"
    rounded: "{rounded.pill}"
  theme-light:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
  theme-dark:
    backgroundColor: "{colors.dark-page}"
    textColor: "{colors.dark-ink}"
    rounded: "{rounded.panel}"
  surface-panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
  secondary-copy:
    textColor: "{colors.muted}"
  divider:
    backgroundColor: "{colors.line}"
  action-primary:
    backgroundColor: "{colors.action}"
    textColor: "#FFFFFF"
---

## Overview

DSH QA is a local quality control room, not a generic project tracker. The interface should help a test lead answer what is risky, what is due, which project is active, and which decisions still require a human. The primary surface is the DSH side panel (roughly 720–1180px); 1440px is the widest desktop layout and phones stay usable. The shell is a top bar with four primary destinations (dashboard, board, calendar, skills), a chat entry, a mobile navigation row, and a scrollable work area. Search is a compact icon that opens the command palette instead of a persistent input. The QA Skills catalog is a top-level destination; three relevant skills are also recommended in context during the 用例设计 stage. The dashboard keeps a live DSH chat rail on wide screens; project detail keeps a risk-summary inspector on wide screens.

## Colors

Use graphite text on a quiet, warm-neutral page with clean white work surfaces. Engineering blue (#004AC6) is the single action and selection accent. The standalone palette is explicit so a host application's unrelated theme cannot change the workbench colors. Blue-gray means healthy or passed, amber means attention is needed, and red is reserved for a real risk, failure, or overdue item. Project workflow stages stay neutral; they do not imply a test result. Never use color alone to communicate a state: pair it with text, an icon, or a position.

The workbench supports light, dark, and system themes. Dark mode uses charcoal surfaces and a lighter engineering-blue accent. Theme changes affect appearance only; the information architecture and QA workflow remain the same.

## Typography

Use the DSH host font token when available, with the platform sans stack for Chinese and English as the standalone fallback. Use the code stack only for code and terminal output. Keep ordinary interface copy at 14–16px, labels and secondary metadata at 12–14px, section headings at 18px, and page titles at 28px. Functional text must never drop below 12px; month-grid weekdays and compact calendar pills are the only documented 11px exception. Use regular (400) for body copy, medium (500) for controls and secondary emphasis, and semibold (600) for headings and key values. Keep tracking neutral on Chinese text; reserve tight tracking for numeric data. Risk lists, tables, and forms use the same sans family and role-appropriate sizes so long work sessions remain easy to read.

## Layout

The shell is a top bar with four primary destinations, a chat entry, a compact search icon, a mobile navigation row, and a scrollable work area. The dashboard prioritizes attention items, then quality summary, then active projects and activity, with a live DSH chat rail on wide screens only. The dashboard shows scope on every metric and separates required actions from DSH suggestions. The board shows six stages; on tablets and side-panel widths it becomes horizontally scrollable, and on phones it stacks as a scrollable list with non-empty stages kept compact. Calendar supports month, week, and day views; below 1180px the full month flows with the page so it is never clipped. Project detail shows four KPI cards before the action queue, uses horizontal section tabs, and keeps one visible primary action plus an overflow menu; the risk-summary inspector collapses below 1280px. Skills are recommended in the 用例设计 stage inside 需求与用例, while the full catalog remains a primary destination for management.

Use the spacing scale for consistent rhythm. Page padding is generous enough for scanning, while risk and activity rows stay compact. Primary actions sit near their relevant heading and should not compete with more than one other primary action in the same region.

## Elevation & Depth

Panels use a thin border and a restrained neutral shadow. Depth indicates containment or an active overlay, not importance. Drawers and modals sit above the workbench with a clear backdrop. Focus rings remain distinct from elevation shadows.

## Shapes

Controls use 6–8px radii and panels use 12px radii. Status labels are pills. Focus rings remain visible in every theme.

## Components

Primary buttons are reserved for the main action of a region. Secondary and subtle buttons handle navigation and supporting actions. Status badges use the semantic success, warning, danger, and neutral roles. Toasts must state what happened and what the user can do next when an action fails. Triage rows name the actual verb (更新里程碑 / 去审批 / 准备里程碑) and show due-day context; the same deadline is never described as both overdue and upcoming. Gate approval is a decision panel: it records an approver, timestamp, and note, requires a note when rejecting, and states what approval unlocks.

The assistant distinguishes user messages, DSH analysis, DSH recommendations, and pending human confirmation. The dashboard chat rail supports expand, new conversation, skills/commands, attachments, stop, and project context. The command palette is the global search and jump surface (⌘K / Ctrl K), including pages, actions, and projects. A model suggestion must never look like a final release decision. Empty states explain why the region is empty and provide one next action. Disabled controls explain why they are unavailable.

Use the existing inline SVG icon family with a consistent 18px size and 1.8px stroke. Buttons, inputs, tabs, and theme choices use short transitions for hover, active, and selected states; reduced-motion preferences are respected.

The theme picker provides light, dark, and system options and states that themes change appearance only; project data, DSH models, skills, and testing mode are unchanged.

## Do's and Don'ts

- Do put overdue work, high-risk defects, and pending approvals above decorative summaries.
- Do keep action labels explicit and pair status color with text.
- Do preserve the current project and testing stage in the assistant header.
- Do support keyboard focus, reduced motion, and narrow screens.
- Do recommend the three most relevant skills inside the stage where they are used, not only in the catalog.
- Do give every empty state one visible next action.
- Don't introduce a new color for every feature.
- Don't present DSH suggestions as approved test conclusions.
- Don't change navigation or workflow semantics when switching themes.
- Don't use large decorative gradients, oversized icons, or dense unexplained metric grids.
- Don't ship functional text below 12px, or hide a destructive action in the primary header row.

## Implementation Layer

`public/style.css` remains the legacy component stylesheet. `public/v6.css` is loaded after it and is the v6 visual layer; the cascade order is intentional. Keep critical shell, dashboard, board, calendar, assistant and form contracts covered by `test/e2e/visual-contract.spec.js` when changing this layer. Pixel snapshots are not committed because sample data, dates and host fonts differ between local and CI runs; the contract assertions pin computed type, layout, visibility and overflow behavior instead.

## Contract Additions

These rules make the existing design contract executable. They refine the sections above; they do not replace the visual world, palette, type hierarchy, or workflow semantics.

### Alignment & Visual Rhythm

The workbench uses one alignment baseline across page headers, section headings, panels, toolbars, tables, and assistant surfaces. At 1440px the work area insets content by 24px; at side-panel widths up to 960px it uses 16px. Page titles, panel outer edges, and toolbar outer edges share that inset. Inner panel padding may differ by component, but sibling panels in the same region use the same padding.

Controls within one toolbar share a height and vertical centre. Icons align optically with their label and keep their box when the label changes. Metric cards in a group align label, value, and scope baselines; a longer scope may wrap but must not push the value baseline out of line. Use the existing spacing scale (`2/4/8/12/16/24/32/48`) instead of page-specific values, and prefer a divider, tint, or spacing over nesting another card.

### Embedded Workspace

The DSH content container is the layout boundary. The workbench sizes from the container it is given, not from the browser window: 720–1180px is the primary side-panel range, 1440px is the widest desktop layout, and phones stay usable. Navigation, required actions, the active task surface, and the assistant composer must remain reachable as the host resizes. Secondary regions collapse according to the existing breakpoints. Avoid fixed `100vw`/`100vh` workspace dimensions, unintended horizontal overflow, and overlapping scroll containers; full-screen overlays are allowed to use the container viewport because they are inside the host frame.

### Component Consistency

Controls use three heights: compact 28px (chips, card actions in dense lists), default 32px (toolbars, top bar, header actions, form buttons), and input 36px (text fields, selects, textareas). Navigation tabs use 38px. The same control in the same role keeps its height across pages. Panels use 12px radius; controls use 6–8px; status labels are pills. Buttons, inputs, selects, and tabs share border, focus, hover, and disabled treatment. A content difference may change a component's natural height, but not its padding rhythm or baseline.

### Icon Usage

Use the existing inline SVG family at 18px with a 1.8px stroke. Icons are recognition aids, not decoration. Navigation, frequent actions, panel controls, file actions, assistant controls, and semantic quality states use icons; icon-only controls have accessible names and titles. The same action uses the same icon everywhere. Do not introduce another icon library, emoji, or a second stroke weight.

### Content Density & Long Text

Prefer usable information density over decorative whitespace. Long project names, model names, skill identifiers, file paths, requirement titles, and activity descriptions must not expand the host container or hide critical controls. Use wrapping, ellipsis with a title, line clamping, and local overflow. Critical business content remains reachable in a detail view or tooltip. Functional text never drops below 12px to solve a space problem; the only documented 11px exceptions are month-grid weekdays and compact calendar pills. On phones, page titles stay 28px and the project entity title steps to 22px to keep the first viewport usable.

### Scroll Ownership

Each region has one intended scroll owner. Dashboard, board, calendar, skills, project detail, assistant messages, sidebars, inspector, and overlays must not create accidental nested scrolling. The board may scroll horizontally inside the board viewport at tablet and side-panel widths; tables and code blocks may scroll locally. Sticky headers, footers, and composers must not cover actionable content. Do not use global `overflow: hidden` to hide a layout defect.

### Overlay Behavior

Dialogs, drawers, dropdowns, popovers, tooltips, and the command palette stay usable inside the DSH host frame. They use the shared 12px radius, thin border, restrained shadow, and consistent close/control treatment. Overlays adapt their width and internal scrolling when space is tight and must not be clipped by an ancestor. Focus enters the overlay, stays inside while it is open, and returns to the trigger when it closes.

### Visual Quality Contract

A page is visually complete when:

- its layout respects the host container and the page insets above;
- adjacent regions and shared components align;
- typography, spacing, radii, borders, and icons follow this document;
- functional text is readable and no unintended horizontal scroll exists;
- light, dark, and system themes share the same structure and remain legible;
- hover, active, selected, focus-visible, disabled, and loading do not shift layout;
- long content does not obscure controls;
- empty, loading, and error states explain themselves and offer one relevant next action;
- existing QA workflow, human approval, and DSH test-mode semantics are unchanged;
- relevant visual-contract and regression tests pass.

Pixel snapshots are not committed; evidence comes from rendered-page review and stable computed-style, geometry, visibility, and overflow assertions. Independent-browser checks are labelled as such and are not presented as DSH host verification.

### Hierarchy and Action Weight

The dashboard reads attention first, then the quality summary, then active projects and activity; the summary is not the first surface. Project detail KPI cards share label/value/scope structure, with secondary evidence reduced to a compact corner chip. The risk inspector is one panel with divided rows, not a stack of nested cards. Calendar date controls are one grouped cluster. Board stage counts are plain data, and drop hints appear only while dragging. Catalog installation uses a tonal action; the brand blue is not repeated on every card. Settings keeps its done action visible with a sticky footer. On course-pointer devices, icon-only controls get a 40px minimum target.

### Interaction & Accessibility

The command palette is a combobox/listbox: arrow keys move an announced active option, Enter opens it, and Escape closes. On phones, chat-head project actions collapse to named icon buttons so the model selector and actions stay on one 32px row.

The project name in the DSH workspace header is the primary context. At tablet/desktop pane widths it shares one row with a compact model selector and icon-only project actions; the title may wrap to two lines rather than ellipsize. Only below 560px do the actions move to a full second row, with the mobile pane controls staying beside the title. Selected project rows use the existing soft accent tint with no border or elevation.

The assistant composer sends on Enter only when the input method is not composing; Shift+Enter inserts a newline. A busy turn disables the composer and send control, exposes a named stop control, and marks the transcript busy without moving layout. The transcript is a polite live log so new DSH output is announced, while message authors and kinds remain distinguishable.

Stage recommendations are ranked from the actual Skill catalog; their titles, descriptions and install state come from that data, never from fixture names. The catalog is re-resolved when the interface language changes so recommendations follow the active language. The workspace header does not repeat the DSH test-mode label; the runtime status bar is the single source for connection, mode, model, skills and commands. Project detail section tabs expose tablist/tab/tabpanel semantics, keep the active tab in the tab order, and move with Left/Right arrows. A skip link reaches the main work area. Icon-only controls have accessible names; form labels are programmatically associated with their fields; inline validation and recovery messages are announced.

Switching the dashboard chat context announces the selected project. The assistant never presents a DSH suggestion as an approved result; approvals stay in the gate decision surface with approver, timestamp and note.

The shell brand mark uses the existing project logo asset (the vector mark behind `qa-workbench-favicon.svg`), not a text placeholder; the wordmark beside it carries the product name and version. The package/plugin icon at the repository root is the DSH package metadata mark, intentionally separate from the in-app brand mark.

## Revision Notes

- 2026-11-30: Added the Contract Additions above, normalised the functional type floor to 12px, the icon family to 18px/1.8px, control heights to 28/32/36px, page title to 28px, and unified page insets (24px desktop / 16px side panel). Clarified scroll ownership, overlay behaviour, long-content handling, and the phone entity-title exception (22px). Added the interaction and accessibility contract: IME-safe composition, live transcript, tab semantics, skip link, labelled forms, and context-switch feedback.

### Dashboard DSH Rail

The dashboard rail is a focused conversation surface, not a second project dashboard. Its header keeps only the project name, project key/stage, and model selector plus the compact full-screen/new-chat actions. Counts, assistance policy, product line and repeated mode labels stay in the full workspace and project surfaces. The project name may use two lines; the project key/stage and the compact model selector share the metadata row. The rail is hidden in standalone mode and is verified at its embedded width as a browser simulation, not as a live host-frame assertion.
