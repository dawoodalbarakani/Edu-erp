# Edu-ERP — Enterprise Design System Specification

**Project:** Manara Education ERP  
**Repository:** `momkencom/Edu-ERP`  
**Target:** `edu.momken.com`  
**Strategy:** Enterprise UI Transformation (A)  
**First priority:** Design System  
**Status:** Approved by project owner on 2026-12-22

## 1. Problem and desired outcome

Edu-ERP already has a React-based ERP workspace, semantic CSS variables, several theme presets, Arabic/English direction support, reusable UI primitives, and Fiori-inspired analytical-list/object-page patterns. The next step is to consolidate these capabilities into a coherent, distinctive enterprise design system and apply it consistently across the product.

Deliver a modern institutional interface for school operators, administrators, teachers, finance/HR staff, parents, and students. Use proven enterprise interaction patterns as evidence, not as templates; do not copy competitors' branding or proprietary layouts.

## 2. Actors and user stories

- Super Admin: navigate platform configuration, identity, roles, audit and tenant context.
- Branch Admin: monitor branch operations and complete daily administrative work.
- Academic Director: manage admissions, students, academics, attendance and exams.
- Accountant: inspect fees, balances, payments, approvals and finance records.
- HR Manager: manage employees and HR workflows.
- Teacher: access teaching, attendance and grading tasks.
- Parent: understand student progress, notices and payment actions.
- Student: access timetable, grades, tasks and notices.

Each actor sees only permitted navigation/actions and only data within the authorized tenant/branch scope. UI visibility is convenience; API authorization remains authoritative.

## 3. Goals

1. Establish one semantic token system for color, typography, spacing, density, radius, elevation, motion and direction.
2. Provide Arabic RTL and English LTR as first-class experiences.
3. Standardize reusable primitives and ERP-specific page patterns.
4. Improve information hierarchy and high-density data workflows.
5. Provide responsive layouts from 320px to 1440px.
6. Meet WCAG 2.1 AA expectations for contrast, keyboard access, labels, focus and assistive technology.
7. Provide loading, empty, error, success, disabled and permission-denied states.
8. Preserve current routes, API contracts, authentication, RBAC, branch scope and business behavior.
9. Keep components composable, focused, typed and testable.
10. Avoid unnecessary dependencies and avoid speculative abstractions.

## 4. Non-goals and anti-goals

- No backend, database, Prisma schema or authentication rewrite.
- No replacement of React, Vite, TypeScript, Tailwind, Radix, TanStack Query/Table, React Hook Form, Zod or i18next.
- No removal of existing business modules or route behavior.
- No client-side authorization as a substitute for server checks.
- No broad data model changes to accommodate presentation.
- No generic AI visual style, gratuitous gradients, excessive rounded cards, heavy shadows or arbitrary spacing.
- No deployment or production data changes as part of design-system implementation without a separate release approval.

## 5. Approaches considered

- **A — Enterprise UI Transformation (selected):** establish the design system and shared ERP patterns, then migrate all major product surfaces in controlled increments. This creates a coherent product-wide experience while retaining staged verification.
- **B — Vertical slice:** perfect one end-to-end module before generalizing. Lower initial risk, but delays consistency across the product.
- **C — Module by module:** redesign each module independently. Easier to parallelize, but risks repeated components and inconsistent UX.

The owner selected A, with Design System as the first priority. Delivery remains incremental; each stage must keep the application usable and testable.

## 6. Current implementation constraints

Repository inspection on 2026-12-22 confirmed:
- React 19, Vite, TypeScript, React Router, Tailwind CSS 4, Radix UI, Lucide, Motion, TanStack Query/Table, React Hook Form, Zod and i18next are present.
- `apps/web/src/index.css` already defines semantic CSS variables, light/dark values, five named theme presets, radius/density/font-scale presets, and Arabic/English font families.
- `packages/ui/src/components/primitives.tsx` exports reusable primitives including Button, Input, Textarea, NativeSelect, Label, Card, status text and Radix-backed dialogs.
- `packages/ui/src/components/analytical-list-page.tsx` and `object-page.tsx` provide existing ERP patterns.
- `packages/ui/src/analytical-list-page-state.test.ts` and `object-page-state.test.ts` cover state helpers.
- `apps/web/src/components/erp/erp-workspace.tsx` composes the workspace, route state, permission checks and views; `AppShell` is its shared shell.
- Root scripts include `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm test:ui`, `pnpm typecheck` and `pnpm test:e2e`.

The implementation must extend and rationalize existing patterns rather than duplicate or replace them. Confirm exact paths and local conventions before adding files.

## 7. Functional requirements

### 7.1 Foundations
- Semantic tokens: background, foreground, surface, elevated surface, border, input, focus ring, primary, secondary, muted, accent, destructive, success, warning, danger and info.
- Consistent typography roles, spacing scale, layout grid, radius, elevation and motion.
- Density presets for comfortable and compact data work.
- Theme modes: light, dark and system; existing presets retained unless an explicit design review approves consolidation.
- Direction-aware layout using CSS logical properties and existing direction providers.

### 7.2 Components
Standardize buttons, icon buttons, text inputs, textareas, selects, comboboxes, labels, validation messages, checkboxes, switches, dialogs, drawers, tabs, menus, badges, status indicators, tooltips, toasts, skeletons, empty states, error states, tables and pagination.

Components must use semantic tokens, have typed APIs, preserve native semantics where possible, and expose accessible names and focus states.

### 7.3 ERP patterns
- Application Shell: navigation, top bar, global search entry point, notifications, user menu, tenant/branch context and responsive mobile navigation.
- Page Header: title, description, breadcrumbs and permission-aware primary actions.
- Analytical List Page: search, filters, sorting, pagination, column controls, selection, empty/loading/error states and permission-aware bulk actions.
- Object Page: record identity/status, actions, structured sections, related records, activity and audit history.
- Dashboard: role-aware KPIs, actionable tasks, alerts, recent activity and relevant analytics.
- Workflow/Approval: status, decision actions, validation messages and activity history.

### 7.4 Localization and direction
- Arabic RTL and English LTR across shell, menus, tables, dialogs, forms and charts.
- Localized labels, dates, numbers and currency formatting using established localization/domain contracts.
- Avoid hard-coded user-facing strings in shared components.
- Test mixed Arabic/Latin identifiers, long labels and numeric columns.

### 7.5 Responsive behavior
Test 320px, 768px, 1024px and 1440px. Navigation, tables, forms, dialogs and page headers must adapt without unintended horizontal overflow. Dense tables may use intentional horizontal scrolling with accessible affordances.

### 7.6 Accessibility
Target WCAG 2.1 AA: 4.5:1 normal-text contrast, 3:1 large-text contrast, keyboard access, visible focus, semantic headings/landmarks, associated labels, accessible icon-only controls, focus management for modal dialogs, and non-color-only status communication.

### 7.7 Performance
Use existing tooling. Prefer route/feature-level lazy loading where already supported, server-backed pagination for large datasets, stable query keys, focused component boundaries and no unnecessary global state. Avoid adding dependencies without a demonstrated gap.

## 8. Architecture and interfaces

Keep the existing package boundaries:
- `apps/web`: application shell, route integration, feature screens and composition.
- `packages/ui`: shared primitives, reusable ERP components and UI state helpers.
- Existing localization/configuration/domain/API-client packages remain authoritative for their respective contracts.

Separation:
- Presentation components receive typed data and callbacks.
- Container/page components orchestrate permissions, query state and API data.
- TanStack Query owns remote/server state.
- URL search parameters own shareable filters, sorting and pagination when appropriate.
- Local React state owns transient component state.
- Context is reserved for cross-cutting, read-heavy state such as theme, locale and authenticated context.

Do not invent new APIs for backend data. Preserve existing API client and contract types.

## 9. Security and operational requirements

- Server/API remains the source of truth for authorization.
- Navigation and actions respect existing role and branch-scope helpers.
- Never infer permission from visual role labels.
- Do not log sensitive student, guardian, employee or financial information.
- No credentials or secrets in UI state, URLs, fixtures or snapshots.
- Keep route behavior and deep links stable.
- Release behind existing environment/feature controls if available; do not invent a new feature-flag dependency.

## 10. Test strategy and seams

Use existing scripts and test tools:
- Node test runner through `pnpm test` for pure state helpers and domain-independent logic.
- Vitest/Testing Library through `pnpm test:ui` for component behavior.
- Playwright through `pnpm test:e2e` for critical user journeys where configured.
- `pnpm typecheck`, `pnpm lint`, `pnpm build` for static and production checks.

Tests should cover semantic token application, theme switching, direction switching, keyboard interaction, accessible names, validation, loading/empty/error/success states, responsive navigation, URL state, role/branch restrictions and preservation of existing route/API behavior.

## 11. Acceptance criteria

- Shared primitives and ERP patterns consume semantic tokens rather than arbitrary colors.
- Arabic and English render with correct direction, typography and alignment.
- Theme, density and radius settings remain coherent and do not regress existing presets.
- All interactive controls are keyboard-operable and have visible focus.
- Dialogs manage and restore focus.
- Forms expose labels and field-level validation.
- Tables expose usable search/filter/sort/pagination and meaningful empty/error/loading states.
- Role/branch restrictions remain enforced by the existing authorization model.
- Critical routes and deep links continue to work.
- No unintended horizontal overflow at 320, 768, 1024 and 1440 pixels.
- Root typecheck, lint, test and build pass; UI/E2E suites pass where configured.
- Production deployment is a separate approved release gate.

## 12. Open implementation choices

The implementer may decide exact token values, component APIs and file splits after inspecting current usage, provided they preserve the goals and constraints above. Any choice that changes business behavior, API contracts, permission semantics, route semantics or user-visible workflow requires a separate approval.
