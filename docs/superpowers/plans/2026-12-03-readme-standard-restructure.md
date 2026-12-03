# README Standard Structure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganize the Chinese and English project READMEs into a standard, scannable open-source project structure without losing current project details.

**Architecture:** Keep the two Markdown files as the only content deliverables. Reorder their existing sections into matched Chinese and English headings, retain the approved NPM badge, companion Skills recommendation, compatibility record, commands, and caveats, and update the tables of contents.

**Tech Stack:** GitHub-flavored Markdown.

**Spec:** `docs/superpowers/specs/2026-12-03-readme-structure-design.md`

## Global Constraints

- Preserve current product behavior descriptions, install commands, and compatibility facts.
- Keep the Chinese and English section order and factual content aligned.
- Preserve the NPM total-download badge, awesome-qa-skills recommendation, and DSH `v0.2.3-alpha.2` pass record.
- Do not add test scope or compatibility claims that the user did not provide.
- Run `npm test` and `git diff --check` as required by the repository delivery rules.

## Review Focus

- Contents links must match the final GitHub heading anchors.
- DSH Web and standalone install instructions must remain in their correct sections.
- NPM badge must continue to point to the total-download route and package page.
- Compatibility versions and dates must remain accurate and aligned across languages.
- Scope limits and warnings must remain visible, not disappear during reordering.

---

### Task 1: Reorganize both project READMEs

**Files:**
- Modify: `README.md`
- Modify: `README_EN.md`

**Interfaces:**
- Consumes: the approved structure in `docs/superpowers/specs/2026-12-03-readme-structure-design.md`.
- Produces: two READMEs with matched section order and updated contents links.

- [x] **Step 1: Reorder the Chinese README** into project overview and boundaries, features and workflow, installation and quick start, companion Skills, data and compatibility, development and verification, documentation, FAQ, contribution, and license.
- [x] **Step 2: Reorder the English README** to the same section order, translating headings and updating its contents links.
- [x] **Step 3: Review both documents side by side** for preserved commands, links, caveats, badges, dates, and version claims; confirm each contents link points to an existing heading.
- [x] **Step 4: Verify the change.** Run `npm test` and `git diff --check`; record the suite result and expect no whitespace errors.
