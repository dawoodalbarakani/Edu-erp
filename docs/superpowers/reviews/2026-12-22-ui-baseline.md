# Enterprise UI baseline — 2026-12-22

## Scope inspected

Repository: `momkencom/Edu-ERP`  
Branch: `feat/enterprise-design-system-foundations` (created from `main`)  
Specification: `docs/superpowers/specs/2026-12-22-enterprise-design-system.md`

Inspected source files:
- `package.json` — root scripts and dependency inventory.
- `apps/web/package.json` — web app scripts and workspace dependencies.
- `apps/web/src/index.css` — semantic colors, theme presets, density, radius, font scale and RTL/LTR typography.
- `apps/web/src/main.tsx` — app bootstrap, i18next, React Query and global stylesheet entry.
- `apps/web/vite.config.ts` — Vite aliases and API development proxy.
- `vitest.config.ts` — jsdom, setup file and UI test discovery.
- `tsconfig.json` — source inclusion and package aliases.
- `packages/ui/src/components/primitives.tsx` — shared buttons, form controls, cards, status text and Radix dialog primitives.
- `packages/ui/src/index.ts` — public shared UI exports.
- `packages/ui/src/analytical-list-page-state.test.ts` and `packages/ui/src/object-page-state.test.ts` — existing Node test conventions.
- `apps/web/src/components/erp/erp-workspace.tsx` — route parsing, section composition, authorization gate and direction provider.
- `apps/web/src/components/erp/app-shell.tsx` — current application shell and navigation composition.

## Existing capabilities confirmed

- React 19, TypeScript, Vite, Tailwind CSS 4, Radix UI, Lucide, Motion, TanStack Query/Table, React Hook Form, Zod and i18next are already dependencies.
- Root scripts include `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm test:ui`, `pnpm typecheck` and `pnpm test:e2e`.
- CSS already defines light/dark semantic color variables and five named theme presets: `fiori-horizon`, `corporate-slate`, `royal-emerald`, `deep-sapphire` and `warm-amber`.
- CSS already defines `sharp`, `balanced` and `soft` radius presets; `compact` and `comfortable` density presets; and `sm`, `md`, `lg` font scales.
- Arabic and English body font stacks already use IBM Plex Sans Arabic and Plus Jakarta Sans respectively.
- Shared UI exports include primitives, dynamic UI, Fiori elements, floorplans, object pages and analytical list patterns.
- Workspace routing and permission checks already exist in the application composition. They must be preserved.

## Verification baseline

**Not executed in this environment.** The available development host does not contain a checkout of `momkencom/Edu-ERP`; therefore no baseline command is reported as passing or failing. The commands to run in a repository checkout are:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm test:ui
pnpm build
```

A CI run on the feature branch will be used as the first executable verification gate. Any CI failure must be classified as pre-existing or introduced before continuing.

## Gaps and migration risks

1. The existing semantic palette has status colors and elevated surfaces, but no explicit semantic `surface`, `surface-foreground` or `focus-ring` aliases.
2. Existing global CSS hides scrollbars for all elements. Do not change this globally without a separate UX decision; ensure scroll affordances remain discoverable in any table work.
3. The shell and ERP workspace are substantial compositions with routing, permissions, context and command search. Prefer small additive changes and avoid shell rewrites.
4. Shared page patterns already exist. Extend their contracts rather than creating competing list/object abstractions.
5. Root test and lint scripts enumerate specific package paths; a new Node test may require explicit script registration. UI tests are discovered by Vitest from `apps/web/src/**/*.test.{ts,tsx}`.
6. The repository has workspace package aliases. New tests and shared components must follow the existing alias and export conventions.

## Task 1 outcome

Inventory completed. No application runtime files changed as part of the inventory. The next implementation task is to add the missing semantic surface/focus aliases with a focused contract test.
