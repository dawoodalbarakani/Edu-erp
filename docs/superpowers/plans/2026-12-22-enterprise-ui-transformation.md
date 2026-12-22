# Edu-ERP Enterprise UI Transformation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a coherent, accessible, responsive Manara enterprise design system and apply it across Edu-ERP without changing backend contracts or business rules.

**Architecture:** Extend the existing semantic-token layer in `apps/web/src/index.css` and the shared UI package in `packages/ui`. Keep application composition and route integration in `apps/web`; use existing localization, RBAC, query and domain contracts. Migrate shared patterns before migrating individual feature views.

**Tech Stack:** React 19, Vite, TypeScript, Tailwind CSS 4, Radix UI, Lucide React, Motion, TanStack Query/Table, React Hook Form, Zod, i18next, Vitest/Testing Library, Node test runner, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-enterprise-design-system.md`

## Global Constraints

- Preserve React 19, Vite, TypeScript, Tailwind CSS 4, Radix UI and current package boundaries.
- Preserve Arabic RTL and English LTR behavior.
- Preserve existing routes, API contracts, authentication, RBAC and branch-scope enforcement.
- Use semantic CSS variables; do not introduce arbitrary color values in feature components.
- Do not add dependencies unless an existing capability demonstrably cannot satisfy a requirement.
- Use native semantic controls where practical; all interactive controls must be keyboard accessible.
- Support 320px, 768px, 1024px and 1440px viewport widths.
- Target WCAG 2.1 AA contrast and interaction requirements.
- Keep server state in TanStack Query, shareable view state in URL parameters, and transient state local.
- Do not change backend/database behavior or deploy to production as part of these tasks.

## Review Focus

1. Long Arabic labels and mixed Arabic/Latin identifiers must wrap or truncate intentionally without breaking action placement or table geometry.
2. Narrow screens with wide ERP tables must preserve access to all columns and row actions without hiding data or causing page-level overflow.
3. Missing, malformed or unavailable theme/locale preferences must fall back to safe defaults without blanking the workspace.
4. Users with restricted roles or branch scope must not gain access through hidden menus, direct routes or bulk actions.
5. Slow, empty and failed API responses must produce explicit loading, empty and retry/error states without presenting stale or fabricated success.

---

## File Map and Responsibilities

The following paths are based on the current repository structure. Confirm nearby naming conventions before adding a file; prefer extending an existing equivalent over creating duplicates.

- Modify `apps/web/src/index.css`: canonical semantic tokens, typography, direction, density, radius, responsive and focus foundations.
- Modify `packages/ui/src/components/primitives.tsx`: refine shared primitive variants and accessible defaults.
- Modify `packages/ui/src/index.ts`: export only stable shared public components.
- Create `packages/ui/src/components/empty-state.tsx`: reusable empty state with title, description and optional action.
- Create `packages/ui/src/components/error-state.tsx`: reusable recoverable error state with retry callback.
- Create `packages/ui/src/components/loading-state.tsx`: reusable skeleton/loading patterns.
- Create `packages/ui/src/components/page-header.tsx`: page title, description, breadcrumbs and action slot.
- Modify `packages/ui/src/components/analytical-list-page.tsx`: align table/list chrome and states with design tokens and accessible interaction.
- Modify `packages/ui/src/components/object-page.tsx`: align record header, sections, actions and responsive behavior.
- Modify `apps/web/src/components/erp/app-shell.tsx`: shared navigation/header/context responsive behavior.
- Modify `apps/web/src/components/erp/erp-workspace.tsx`: only where route integration or page composition is required; preserve route mappings and authorization checks.
- Modify existing feature views under `apps/web/src/components/erp/views/`: migrate repeated page headers, cards, filters and status presentation to shared components.
- Create tests adjacent to the owning component using the existing Vitest/Testing Library conventions; pure state helpers belong beside existing Node test files.
- Modify existing test files only when extending an established test suite; do not replace test infrastructure.

## Task 1: Establish UI baseline and inventory

**Files:**
- Create: `docs/superpowers/reviews/2026-12-22-ui-baseline.md`
- Inspect: `apps/web/src/index.css`
- Inspect: `packages/ui/src/components/primitives.tsx`
- Inspect: `packages/ui/src/components/analytical-list-page.tsx`
- Inspect: `packages/ui/src/components/object-page.tsx`
- Inspect: `apps/web/src/components/erp/app-shell.tsx`
- Inspect: `apps/web/src/components/erp/erp-workspace.tsx`

**Interfaces:**
- Consumes: current tokens, UI exports, route map, localization and permission helpers.
- Produces: inventory of existing tokens/components/patterns and a list of duplicate or inconsistent patterns; no runtime API change.

- [ ] **Step 1: Capture current verification baseline.** Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:ui` and `pnpm build`; record exact pass/fail and known baseline failures in the review document.
- [ ] **Step 2: Inventory current design foundations.** Record existing CSS variables, theme presets, density/radius/font-scale selectors and direction rules from `apps/web/src/index.css`.
- [ ] **Step 3: Inventory shared UI contracts.** Record exported primitives and public props from `packages/ui/src/components/primitives.tsx` and `packages/ui/src/index.ts`.
- [ ] **Step 4: Inventory page patterns and routes.** Record current AppShell, page header, analytical list, object page and route/permission ownership.
- [ ] **Step 5: Add baseline document.** Include duplicates, gaps, high-risk migration points and screenshots/viewport notes when browser tooling is available.
- [ ] **Step 6: Verify documentation only.** Review the inventory against the spec; no application behavior should change.

**Acceptance:** baseline commands and existing failures are recorded accurately; no unsupported assumption is recorded as fact.

## Task 2: Define and test semantic design tokens

**Files:**
- Modify: `apps/web/src/index.css`
- Create: `apps/web/src/lib/design-tokens.test.ts` (or the nearest existing CSS/token test location)
- Inspect: `apps/web/src/main.tsx` and theme initialization before altering selectors.

**Interfaces:**
- Consumes: existing CSS variables and theme preset selectors.
- Produces: stable semantic token names and documented token contract; no component API change.

- [ ] **Step 1: Add token contract tests.** Assert required semantic variables exist for light and dark themes: background, foreground, card, popover, primary, secondary, muted, accent, destructive, border, input, ring, sidebar, success, warning, danger and info.
- [ ] **Step 2: Run the token test and verify the expected missing-token failures.**
- [ ] **Step 3: Normalize semantic token definitions.** Extend existing `:root` and `.dark` variables; retain current theme presets and ensure every preset resolves the semantic contract.
- [ ] **Step 4: Add token coverage for surface/elevation, focus, typography and spacing only where current usage requires it.** Avoid speculative token families.
- [ ] **Step 5: Verify all preset combinations.** Test default, dark, fiori-horizon, corporate-slate, royal-emerald, deep-sapphire and warm-amber; ensure readable foreground/background pairings.
- [ ] **Step 6: Run `pnpm test:ui` and `pnpm build`.**

**Acceptance:** all presets resolve required tokens; no feature view needs new arbitrary hex colors; existing appearance remains usable.

## Task 3: Normalize typography, direction and layout primitives

**Files:**
- Modify: `apps/web/src/index.css`
- Modify: `packages/ui/src/components/primitives.tsx`
- Create: `packages/ui/src/components/primitives.test.tsx`

**Interfaces:**
- Consumes: existing IBM Plex Sans Arabic, Plus Jakarta Sans and IBM Plex Mono font variables; existing DirectionProvider.
- Produces: consistent heading/body/metadata typography and direction-safe primitive defaults.

- [ ] **Step 1: Add tests for primitive semantics.** Verify labels are associated with controls in test fixtures, disabled controls remain disabled, and direction-aware content retains logical alignment.
- [ ] **Step 2: Run the tests to confirm the missing/incorrect expectations.**
- [ ] **Step 3: Normalize typography roles and logical spacing.** Use existing font variables; do not add remote font dependencies.
- [ ] **Step 4: Replace direction-sensitive left/right assumptions in shared primitives with logical start/end utilities where needed.**
- [ ] **Step 5: Add explicit visible focus and reduced-motion-safe behavior to shared primitives.**
- [ ] **Step 6: Run component tests, typecheck and build.**

**Acceptance:** primitives work in RTL/LTR, retain native semantics, and expose consistent focus/disabled states.

## Task 4: Standardize accessible primitive variants

**Files:**
- Modify: `packages/ui/src/components/primitives.tsx`
- Modify: `packages/ui/src/index.ts`
- Create/modify: adjacent primitive tests.

**Interfaces:**
- Consumes: Task 2 token contract and Task 3 typography/direction rules.
- Produces: stable Button, Input, Textarea, NativeSelect, Label, Card, StatusText and dialog primitive behavior; do not break existing exports.

- [ ] **Step 1: Add tests for button variants/sizes and accessible names.**
- [ ] **Step 2: Add tests for form controls, invalid/disabled states and visible labels.**
- [ ] **Step 3: Add tests for dialog title/description, Escape close, focus containment and focus restoration using Radix behavior.**
- [ ] **Step 4: Run targeted tests and confirm any missing behavior.**
- [ ] **Step 5: Implement minimal token-based variants and accessible defaults without changing public prop compatibility.**
- [ ] **Step 6: Export only the stable public additions from `packages/ui/src/index.ts`.**
- [ ] **Step 7: Run `pnpm test:ui`, `pnpm typecheck` and `pnpm build`.**

**Acceptance:** existing import sites continue compiling; controls are keyboard accessible and use semantic tokens.

## Task 5: Add reusable loading, empty and error states

**Files:**
- Create: `packages/ui/src/components/loading-state.tsx`
- Create: `packages/ui/src/components/empty-state.tsx`
- Create: `packages/ui/src/components/error-state.tsx`
- Modify: `packages/ui/src/index.ts`
- Create: adjacent component tests.

**Interfaces:**
- Produces:
  - `LoadingStateProps = { label?: string; rows?: number; variant?: 'page' | 'inline' | 'table' }`
  - `EmptyStateProps = { title: string; description?: string; action?: React.ReactNode; icon?: React.ReactNode }`
  - `ErrorStateProps = { title: string; description?: string; onRetry?: () => void }`
- Components must not fetch data or own API retry policy.

- [ ] **Step 1: Write render and accessibility tests for all three state components.**
- [ ] **Step 2: Run tests to verify missing exports/components fail.**
- [ ] **Step 3: Implement the three focused presentation components using semantic tokens.**
- [ ] **Step 4: Verify action buttons are keyboard operable and retry is invoked exactly once per activation.**
- [ ] **Step 5: Export the components and run `pnpm test:ui` and `pnpm typecheck`.**

**Acceptance:** each component renders meaningful content, uses correct status semantics and has no data-fetching side effects.

## Task 6: Build shared PageHeader and breadcrumb pattern

**Files:**
- Create: `packages/ui/src/components/page-header.tsx`
- Modify: `packages/ui/src/index.ts`
- Create: `packages/ui/src/components/page-header.test.tsx`

**Interfaces:**
- Produces: `PageHeaderProps = { title: string; description?: string; breadcrumbs?: Array<{ label: string; href?: string }>; actions?: React.ReactNode; meta?: React.ReactNode }`
- Navigation is rendered through links supplied by the caller; permission checks remain in the caller.

- [ ] **Step 1: Test one page-level heading, breadcrumb semantics, optional description and action rendering.**
- [ ] **Step 2: Test RTL/LTR alignment and long Arabic title wrapping.**
- [ ] **Step 3: Implement PageHeader with semantic heading hierarchy and logical layout.**
- [ ] **Step 4: Export it and run its component tests.**

**Acceptance:** page headers are consistent, accessible and do not make authorization decisions.

## Task 7: Align Analytical List Page with the design system

**Files:**
- Modify: `packages/ui/src/components/analytical-list-page.tsx`
- Modify: `packages/ui/src/analytical-list-page-state.ts` only if a tested state gap requires it.
- Modify: `packages/ui/src/analytical-list-page-state.test.ts`
- Create/modify: adjacent UI component tests.

**Interfaces:**
- Consumes: shared primitives, state helpers and caller-supplied column/filter/data contracts.
- Produces: consistent list toolbar/table chrome; preserve existing public props and state helper signatures unless a compatibility-safe additive change is required.

- [ ] **Step 1: Add tests for loading, empty, error, filtered-empty and populated states.**
- [ ] **Step 2: Add tests for search reset, sort direction, page bounds, column visibility and keyboard-operable row actions.**
- [ ] **Step 3: Add tests for narrow viewport behavior and intentional table overflow container.**
- [ ] **Step 4: Run focused tests and record failing cases.**
- [ ] **Step 5: Implement tokenized toolbar, table header, row, pagination and state slots.**
- [ ] **Step 6: Ensure row activation is not implemented with a non-semantic clickable table row when nested actions exist; use explicit accessible controls.**
- [ ] **Step 7: Run analytical-list state tests, UI tests, typecheck and build.**

**Acceptance:** existing consumers compile; search/sort/column/page behaviors remain correct; all data states are explicit.

## Task 8: Align Object Page pattern

**Files:**
- Modify: `packages/ui/src/components/object-page.tsx`
- Modify: `packages/ui/src/object-page-state.ts` only when a failing test identifies a state defect.
- Modify: `packages/ui/src/object-page-state.test.ts`
- Create/modify: adjacent UI component tests.

**Interfaces:**
- Consumes: existing Object Page props, state helpers, sections, messages and actions.
- Produces: consistent responsive record header, status/actions, section navigation, message summary and footer behavior; preserve deep-link and draft behavior.

- [ ] **Step 1: Add tests for display/edit/create header states, message severity and action availability.**
- [ ] **Step 2: Add tests for section navigation at desktop and mobile widths.**
- [ ] **Step 3: Add tests for keyboard navigation, focus and long/mixed-direction content.**
- [ ] **Step 4: Run existing object-page state tests and new component tests.**
- [ ] **Step 5: Implement tokenized responsive structure and accessible navigation.**
- [ ] **Step 6: Verify draft persistence and deep-link adapters remain unchanged.**
- [ ] **Step 7: Run `pnpm test`, `pnpm test:ui`, `pnpm typecheck` and `pnpm build`.**

**Acceptance:** object pages retain state/deep-link behavior and work in RTL/LTR at target breakpoints.

## Task 9: Transform Application Shell

**Files:**
- Inspect/modify: `apps/web/src/components/erp/app-shell.tsx`
- Modify: `apps/web/src/components/erp/erp-workspace.tsx` only for composition.
- Create/modify: shell component tests.
- Inspect: existing navigation types and permission helpers under `apps/web/src/lib/erp/`.

**Interfaces:**
- Consumes: existing role, language, active branch/tenant context, navigation definitions and permission helpers.
- Produces: enterprise navigation shell with responsive collapse/drawer, header utilities and consistent workspace content region.

- [ ] **Step 1: Add tests for visible navigation by role and active section.**
- [ ] **Step 2: Add tests proving restricted sections remain inaccessible through direct route and shell navigation.**
- [ ] **Step 3: Add tests for mobile navigation open/close, Escape behavior and focus restoration.**
- [ ] **Step 4: Run targeted shell tests and inspect existing route snapshots/behavior.**
- [ ] **Step 5: Implement responsive shell using current route and permission contracts; do not invent a new permission model.**
- [ ] **Step 6: Verify tenant/branch context labels do not imply a context change unless an existing authorized selector performs it.**
- [ ] **Step 7: Run UI tests, typecheck and build.**

**Acceptance:** shell navigation is responsive, accessible, role-aware and preserves route/deep-link behavior.

## Task 10: Migrate feature views to shared page patterns

**Files:**
- Modify as appropriate under `apps/web/src/components/erp/views/`: dashboard, organization, admissions, students, academics, attendance, exams, finance, HR, operations, communication, portals, reports, settings and analytics views.
- Reuse: `PageHeader`, shared primitives, loading/empty/error states, Analytical List Page and Object Page.
- Create: focused tests for each migrated high-risk view; do not create one monolithic test file.

**Interfaces:**
- Consumes: stable shared component APIs from Tasks 4–8 and existing feature hooks/API contracts.
- Produces: consistent visual structure without changing domain behavior, route identifiers, API calls or role checks.

- [ ] **Step 1: Group views by repeated layout and identify the smallest safe migration batch (maximum three related views per batch).**
- [ ] **Step 2: For each batch, add or update tests for title/actions, loading/empty/error/data states and role restrictions.**
- [ ] **Step 3: Replace duplicated page headers and status presentation with shared components.**
- [ ] **Step 4: Replace duplicated table/list chrome only where existing data contracts fit the shared pattern; retain specialized views where they do not.**
- [ ] **Step 5: Verify Arabic/English rendering and responsive behavior for the batch.**
- [ ] **Step 6: Run relevant tests and typecheck after each batch before starting the next.**
- [ ] **Step 7: Record migrated views and deliberate exceptions in the baseline review document.**

**Acceptance:** migrated views share foundations and patterns; no business workflow or API contract changes; exceptions are documented with rationale.

## Task 11: Rebuild role-aware dashboard presentation

**Files:**
- Modify: `apps/web/src/components/erp/views/dashboard-view.tsx`
- Create/modify: adjacent dashboard tests.
- Reuse existing KPI/chart components and data hooks; do not invent demo data.

**Interfaces:**
- Consumes: existing role, branch context, dashboard data hooks and chart contracts.
- Produces: dashboard layout with role-relevant KPIs, pending tasks, alerts, recent activity and shortcuts backed by real available data.

- [ ] **Step 1: Inventory dashboard data sources by role and record unavailable metrics.**
- [ ] **Step 2: Add tests for role-specific sections and missing/empty metric data.**
- [ ] **Step 3: Add tests that loading and failed dashboard queries never render fabricated KPI values.**
- [ ] **Step 4: Implement the responsive dashboard using existing data hooks and shared components.**
- [ ] **Step 5: Verify charts have text summaries/accessible labels and do not rely on color alone.**
- [ ] **Step 6: Run dashboard tests, typecheck and build.**

**Acceptance:** every displayed metric has a real source; role visibility is preserved; empty or failed data is clearly represented.

## Task 12: Localization, responsive and accessibility audit

**Files:**
- Modify: relevant shared components and localization resources only where gaps are found.
- Create: `docs/superpowers/reviews/2026-12-22-accessibility-responsive-qa.md`
- Tests: component and E2E suites.

**Interfaces:**
- Consumes: completed shared components and migrated views.
- Produces: QA evidence and targeted fixes; no backend contract change.

- [ ] **Step 1: Run automated component accessibility checks available in the existing toolchain; do not add a new dependency solely for this step.**
- [ ] **Step 2: Test keyboard-only paths for shell, menus, dialogs, tables, filters and forms.**
- [ ] **Step 3: Test RTL/LTR with long Arabic strings, mixed identifiers, numeric values and dates.**
- [ ] **Step 4: Test 320px, 768px, 1024px and 1440px for shell, dashboard, list and object pages.**
- [ ] **Step 5: Fix contrast, focus, label, overflow and semantic-heading defects in the owning component.**
- [ ] **Step 6: Record any unavailable automated checks honestly and add manual verification evidence.**

**Acceptance:** no critical keyboard/accessibility defects; no unintended page-level horizontal overflow at target widths; localization is coherent.

## Task 13: End-to-end regression and release readiness

**Files:**
- Modify: existing Playwright specs under the repository's configured E2E test directory.
- Create: `docs/superpowers/reviews/2026-12-22-enterprise-ui-release-checklist.md`

**Interfaces:**
- Consumes: completed design-system components, app shell and migrated feature views.
- Produces: release evidence; does not itself deploy.

- [ ] **Step 1: Identify existing Playwright configuration and critical journeys before adding tests.**
- [ ] **Step 2: Add/adjust E2E coverage for login-to-workspace, role-restricted navigation, student list/detail, one finance workflow and locale/direction switching where those journeys already exist.**
- [ ] **Step 3: Run `pnpm typecheck`. Expected: exit 0.**
- [ ] **Step 4: Run `pnpm lint`. Expected: exit 0 or explicitly documented pre-existing warnings only.**
- [ ] **Step 5: Run `pnpm test`. Expected: all configured Node tests pass.**
- [ ] **Step 6: Run `pnpm test:ui`. Expected: all configured component tests pass.**
- [ ] **Step 7: Run `pnpm test:e2e` where the environment supports it. Expected: critical journeys pass; unavailable environment prerequisites are recorded.**
- [ ] **Step 8: Run `pnpm build`. Expected: production bundle completes successfully.**
- [ ] **Step 9: Review visual states, responsive screenshots and console/network errors in a real browser when browser tooling is available.**
- [ ] **Step 10: Create release checklist with pass/fail evidence, known limitations and rollback considerations.**

**Acceptance:** all applicable checks pass; no critical route, API, authentication, authorization or RTL/LTR regressions; production deployment remains a separate approval.

---

## Dependency Order

`Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → Task 6 → Tasks 7 and 8 → Task 9 → Task 10 → Task 11 → Task 12 → Task 13`

Tasks 7 and 8 can be implemented independently after Task 6, but integration into feature views waits until both shared page patterns are stable. Task 10 should proceed in small batches with a verification gate after each batch.

## Plan Self-Review

- **Spec coverage:** foundations (2–3), components (4–6), ERP patterns (7–11), localization/responsive/accessibility (3, 7–12), security and permissions (9–10, 13), performance and release verification (10–13).
- **Step granularity:** each task has a test-first cycle, implementation step and explicit verification; broad view migration is capped at three related views per batch.
- **Interface consistency:** shared component APIs are defined once and consumed by later tasks; permission checks remain in feature/shell callers.
- **Review focus coverage:** five high-risk input classes are named in the header and pinned to tasks 3, 7, 9, 11 and 12.
- **Scope:** this is one coordinated frontend transformation over the existing shared UI package; backend and data-model changes are excluded.

## Execution Handoff

Review this plan before implementation. Recommended execution: **native sequential execution with a fresh whole-branch review at the end**, because the tasks share token and component interfaces and must preserve a tightly coupled existing frontend. Use `superpowers:executing-plans` when implementation is authorized. Do not begin code changes or deploy until the owner explicitly approves execution.
