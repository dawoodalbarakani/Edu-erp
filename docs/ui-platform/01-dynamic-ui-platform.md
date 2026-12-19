# Dynamic UI Platform & Visual Page Builder

## 1. Current State vs Target State
- **Current**: `apps/web` runs Vite + React 19 with `@manara/ui` (`DynamicForm`, `DynamicDataTable`, `SlideOverDrawer`, `MetricStrip`, 3 shell styles + 3 page frame styles + 4 color presets), hardcoding module screens in JSX views.
- **Target**: Migrate `apps/web` to **Next.js 15/16 App Router** + **React 19** + **shadcn/ui** + **TanStack Query** + **TanStack Table** + **React Hook Form + Zod** + **react-i18next**, and power runtime pages via `@momken/ui-platform`.

## 2. Dynamic UI Architecture (`@momken/ui-platform`)
1. **Declarative Renderers**:
   - `ListViewEngine` (TanStack Table + server pagination + saved views + safe CSV/JSON export + bulk actions)
   - `FormViewEngine` (React Hook Form + Zod schemas generated from `IrField` + conditional visibility via safe AST expressions + `SlideOverDrawer` or full-page edit)
   - `Detail360Engine` (Summary header, tabs, related child grids, chatter/messaging thread, attachments, audit timeline)
   - `KanbanViewEngine` (Stage columns backed by state machine transitions)
   - `DashboardEngine` (KPI strip, Recharts visualizations, operational alert feeds)
2. **Visual Page Builder & Safe Governance**:
   - No arbitrary JS, JSX, or raw CSS stored in DB.
   - Controlled component whitelist (`Section`, `Grid`, `MetricStrip`, `DataTable`, `Form`, `Tabs`, `RecordTimeline`, `ActionBar`, `EmbedReport`).
   - **Immutable Publishing Lifecycle**:
     `Draft -> Schema Validate (Zod) -> Sandbox Preview -> Approval Workflow -> Published (Immutable Version N) -> One-Click Rollback`
   - Supports tenant/branch/role overrides and `shellLayoutStyle` (`classic-sidebar | compact-rail | top-menubar`), `pageFrameStyle` (`fluid | editorial | dense-grid`), and bilingual RTL/LTR mirroring.
