# Technical Debt Register & Architecture Decision Log

## 1. Verified Technical Debt (Step 1 Audit)
| ID | Severity | Location | Finding | Target Remediation |
| --- | --- | --- | --- | --- |
| TD-01 | High | Workspace root | `/app/applet` has no `.git`; `Edu-erp` on GitHub has diverged `main` vs `rebuild/nextjs-react19`. | Reconnect git remote and branch `feat/erp-core-platform` in Phase 0. |
| TD-02 | High | `apps/api`, `tsconfig.json` | `apps/api` lacks `tsconfig.json`/`nest-cli.json`/installed deps and is excluded from root `tsc --noEmit`. | Restore NestJS build/typecheck config and verify in CI (Phase 0). |
| TD-03 | High | `apps/web` | Running Vite SPA (`localStorage`-backed) instead of target Next.js App Router + live API client. | Migrate to Next.js App Router + TanStack Query/Table + RHF/Zod (Phase 7). |
| TD-04 | High | `packages/core` | Imports school types (`SystemRole`, `NavSectionId`) from `@manara/domain`; mixes Core & School seeds. | Decouple `@momken/kernel` from verticals completely (Phase 1). |
| TD-05 | High | `PrismaCoreRepository` | Swallows DB errors into `this.fallback` and omits persistence for Groups, Actions, Variables, PrintTemplates, BatchJobs. | Persist all Core tables in PostgreSQL; remove silent fallbacks in API runtime (Phase 1). |
| TD-06 | High | `schema.prisma` | Single-org model with no `Tenant` isolation, no `OutboxEvent`, and 1,657-line mixed Core+School schema. | Add `Tenant`/RLS/Outbox and split schemas logically (Phase 1 & 6). |
| TD-07 | Medium | `AdmissionsController` | Stores uploaded files on local container disk (`UPLOAD_ROOT`) instead of S3-compatible storage. | Switch to S3/MinIO signed URLs + async malware scan (Phase 5). |
| TD-08 | Medium | `packages/configuration`, `apps/worker` | `packages/configuration` is an empty stub; `apps/worker` handlers are console log placeholders. | Implement real configuration/secrets package and worker job processors (Phase 2 & 5). |
| TD-09 | Medium | `package.json`, `bun.lock` | Unused `firebase*`, `@google/genai`, `next` alongside `vite`; mixed lockfiles. | Standardize on `pnpm@10`; remove unused deps (Phase 0). |

## 2. Key Architecture Decisions (ADRs)
- **ADR-001 (Modular Monolith First)**: Deploy `apps/api` + `apps/worker` + `apps/scheduler` + `apps/web` as a modular monolith with strict package boundaries instead of premature microservices.
- **ADR-002 (Hybrid Static + Dynamic Models)**: Use Prisma static tables for core ledgers/transactions and `IrModel`/`IrField`/`customValues` JSONB for runtime extensibility.
- **ADR-003 (Safe AST Evaluation)**: All dynamic domains, expressions, and record rules use a typed recursive-descent AST compiled to parameterized Prisma queries — never `eval()`, `Function()`, or raw SQL interpolation.
- **ADR-004 (Transactional Outbox + BullMQ)**: All domain events and automation triggers persist in PostgreSQL `OutboxEvent` inside the business transaction before BullMQ dispatch.
- **ADR-005 (Preview Environment Compatibility)**: During Next.js migration in Phase 7, verify AI Studio port `3000` compatibility (`npm run dev` / `compile_applet`) so local preview never regresses.
