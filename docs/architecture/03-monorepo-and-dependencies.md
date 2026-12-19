# Monorepo Layout & Dependency Governance

## 1. Consolidation Strategy
Current `/app/applet` uses `@manara/*` packages (`domain`, `core`, `contracts`, `api-client`, `database`, `ui`, `configuration`, `modules/sis`). Rather than creating 35 empty directories upfront, packages are introduced incrementally only when real contracts and tests justify a boundary.

### Target Monorepo Topology (`momken-erp`)
| Path | Status (Current -> Target) | Responsibility |
| --- | --- | --- |
| `apps/web` | Migrate Vite -> Next.js App Router (Phase 7) | UI Platform runtime, Studio/Page Builder, Localization, Auth shell |
| `apps/api` | Fix NestJS build/tsconfig + modularize (Phase 1+) | NestJS REST API, OpenAPI/Swagger, Tenant/RBAC/Record Guards |
| `apps/worker` | Wire real handlers + outbox consumer (Phase 5) | BullMQ async PDF, S3 scan, import/export, notifications |
| `apps/scheduler` | Wire tenant-aware repeatable schedules (Phase 5) | Cron & SLA escalation jobs |
| `apps/cli` | New (Phase 8) | `momken` CLI for module scaffolding, schema sync, seed, doctor |
| `packages/shared` | Consolidate generic types from `@manara/contracts` + `@manara/domain` | Pagination, `Result`, error envelopes, generic bilingual primitives |
| `packages/kernel` | Refactor from `@manara/core` (remove `@manara/domain` dep) | Module lifecycle, dependency topological sort, hook & event registry |
| `packages/identity` | Extract from `@manara/core` + `apps/api/auth` | Tenants, Users, Memberships, Org/Branch scopes, Argon2id, Sessions, MFA |
| `packages/security` | Extract & expand | RBAC matrix, UserGroups, Record Rules (AST), Field-level ACL, Policy |
| `packages/metadata` | New (Phase 3) | `ModelRegistry`, `FieldRegistry`, `RelationRegistry`, safe AST `Domain` & `Expression` engine |
| `packages/configuration` | Populate existing empty package (Phase 2) | Typed Configs, Scoped Global Variables, Sequences, Secrets vault abstraction |
| `packages/localization` | Extract from `@manara/core` + `@manara/domain/i18n` | Locale packs, DB translation overrides, RTL/LTR formatting, System Messages |
| `packages/navigation` | Extract from `@manara/core` | Dynamic Menu trees, Command registry, System Actions |
| `packages/workflows` | Expand `@manara/core` workflows | Generic State Machines, Multi-stage Approvals, Automation Rules, Outbox |
| `packages/documents` | Consolidate `AdmissionDocument` + `Document` + `BatchIO` | S3 storage port, MIME/magic-byte validation, Document previews, CSV/JSON IO |
| `packages/reporting` | Consolidate reporting + print templates | Dataset query runner, Print templates, PDF job contracts |
| `packages/messaging` | New (Phase 4) | Comments, internal notes, follower threads, Notification templates & dispatch |
| `packages/audit` | Consolidate audit & structured logging | Immutable JSON diff ledger, Correlation IDs, System Logs |
| `packages/ui-platform` | Evolve `@manara/ui` | shadcn/ui primitives, `UIDocument` renderer, Form/Table/Kanban/View engines |
| `packages/database` | Refactor into Base Core + Module migration tracks | Prisma client, Tenant-scoped middleware/extensions, Seeds |
| `packages/sdk` | New (Phase 8) | `defineErpModule()`, typed hooks, testing helpers (`packages/testing`) |
| `modules/base` | New (Phase 1) | Base generic entities (`Country`, `Currency`, `Company`, `Party/Contact`) |
| `modules/school` | Migrate `@manara/modules/sis` + school controllers/views | First reference application (Admissions, SIS, Academics, School Finance, HR) |

## 2. Dependency Hygiene Rules
- **Single Package Manager**: Standardize on `pnpm@10` (`pnpm-lock.yaml`); remove `bun.lock` and legacy root `firebase*`/`@google/genai` dependencies.
- **No Circular Dependencies**: Enforce via ESLint `import/no-cycle` / Turborepo build graph (`shared -> metadata -> security -> kernel -> modules/* -> apps/*`).
- **Workspace Typecheck**: Remove `apps/api`, `apps/worker`, `apps/scheduler`, `packages/database` from root exclusions; every workspace package must pass `turbo run typecheck`.
