# Prioritized Implementation Roadmap (Phases 0–10)

## Proposed Git Branch Strategy
- `/app/applet` currently lacks `.git`. Before Phase 0 edits: initialize/attach remote `https://github.com/dawoodalbarakani/Edu-erp`, align base commit, and create feature branch **`feat/erp-core-platform`**.
- Deliver in incremental vertical slices; keep existing School ERP routes and all 31 domain/core/SIS tests passing at every phase boundary.

## Phase Backlog

### Phase 0 — Workspace Hygiene, Git Alignment & Build Repair
- Align local `/app/applet` with `Edu-erp` git history on branch `feat/erp-core-platform`.
- Standardize on `pnpm@10`; remove `bun.lock` and unused `firebase*` / `@google/genai` dependencies from `package.json`.
- Add missing `apps/api/tsconfig.json`, `apps/api/nest-cli.json`, `apps/worker/tsconfig.json`, `apps/scheduler/tsconfig.json`; remove exclusions from root `tsconfig.json` so `turbo run typecheck` covers all apps and packages.

### Phase 1 — Multi-Tenant Identity, Security & Kernel Foundations
- Introduce `Tenant`, `TenantMembership`, `TenantModuleInstallation`, `SecretRef`, and `OutboxEvent` in `packages/database`.
- Refactor `@manara/core` into industry-agnostic `@momken/kernel`, `@momken/identity`, `@momken/security` (zero imports from `@manara/domain` or school enums).
- Remove silent in-memory fallback swallowing errors in `PrismaCoreRepository`; make PostgreSQL authoritative in `apps/api` and separate explicit local-demo provider only for preview/offline dev.

### Phase 2 — Core Enterprise Configuration, Sequences, Localization & Messages
- Populate `@momken/configuration` (replace empty `packages/configuration` stub): typed Configs, scoped Global Variables, gapless/atomic PostgreSQL Sequences, encrypted Secrets vault.
- Extract `@momken/localization` and System Messages catalog with canonical error codes.

### Phase 3 — Metadata Model Engine, Safe AST Domains & Expressions
- Implement `@momken/metadata`: `IrModel`, `IrField`, `IrRelation`, `DynamicRecord`, safe AST `DomainNode` parser/Prisma compiler, and safe AST expression evaluator (zero `eval`/`Function`).
- Implement server-side **Record-Level Rules** and **Field-Level ACL** enforcement + generic `/api/v1/core/records/:model` endpoint.

### Phase 4 — Workflow, Approvals, Transactional Outbox, Messaging & Audit
- Generalize `@momken/workflows` to any registered `modelCode` with AST guard expressions and multi-stage approvals.
- Implement PostgreSQL `OutboxEvent` relay -> BullMQ + DLQ replay + `@momken/messaging` chatter threads & multi-channel notification rules.

### Phase 5 — Worker, Scheduler, S3 Object Storage & Documents/Printing
- Add MinIO/S3 service to `docker-compose*.yml`; replace local disk `UPLOAD_ROOT` with `ObjectStoragePort` + signed URLs + magic-byte & scan hooks.
- Implement real `apps/worker` handlers (PDF rendering, CSV/JSON batch import/export, notification dispatch) and tenant-aware `apps/scheduler` jobs.

### Phase 6 — `modules/base`, `modules/party` & `modules/school` Boundary Extraction
- Extract `Organization/Branch` into `modules/base` / `modules/company` and `Guardian/Contacts` into `modules/party`.
- Package all School ERP domains (Admissions, SIS 360, Academics, Finance, HR/Ops) into `modules/school` registering cleanly via `ErpModuleManifest`.

### Phase 7 — Next.js App Router Migration & Dynamic UI Platform (`apps/web`)
- Migrate `apps/web` from Vite SPA to **Next.js 15/16 App Router** + **React 19** + **shadcn/ui** + **TanStack Query** + **TanStack Table** + **React Hook Form + Zod** + **react-i18next**.
- Implement `@momken/ui-platform` (`UIDocument` schema store, Visual Page Builder, `Draft -> Validate -> Preview -> Publish -> Rollback`, switchable shells/themes/RTL).
- Wire `apps/web` end-to-end to `apps/api` via `@momken/api-client` (while retaining clean offline demo fallback flag if needed for sandbox preview).

### Phase 8 — Developer SDK, CLI & Unified Search / Dashboards
- Deliver `@momken/sdk`, `@momken/testing`, and `apps/cli` (`momken module create|validate`, `tenant bootstrap`, `doctor`).
- Deliver metadata-driven unified Search Engine (`tsvector`) and Dashboard Builder.

### Phase 9 — Production Hardening, Observability & CI/CD
- Structured JSON logging, `/health/live` & `/health/ready`, Redis rate-limiting/idempotency, `.github/workflows/ci.yml` gating typecheck + lint + unit/integration/E2E tests + Docker builds.

### Phase 10 — Reference Expansion Proof (Second Lightweight Module Smoke Test)
- Install a minimal second module manifest (e.g., `modules/inventory` or `modules/clinic-lite`) via SDK/CLI in integration tests to prove zero Core modifications are required to host multiple business applications.
