# Edu-ERP Architecture

Status: target architecture and current-boundary map, updated 2026-12-25.
Architecture style: modular monolith with explicit vertical modules and a shared platform kernel.

## Runtime Topology

- `apps/api`: NestJS HTTP composition root; owns request authentication, authorization guards, controllers, and dependency injection.
- `apps/web`: React/Vite browser client; calls the API through shared contracts/client adapters.
- `apps/worker`: BullMQ workers for asynchronous delivery and processing.
- `apps/scheduler`: scheduled job production.
- `packages/database`: generated Prisma client, schema, ordered forward migrations, and seed entry point.
- `packages/core`: platform capabilities such as configuration, navigation, permissions, workflows, sequences, and governance.
- `packages/domain` and `modules/school`: school vertical business rules and school-specific workflows.
- `packages/contracts`, `packages/shared`, `packages/identity`, `packages/security`, `packages/workflows`, `packages/audit`, and other foundation packages: reusable cross-cutting capabilities.

## Dependency Direction

Target direction:

```text
apps/web  --------------------------> API contracts / API client
apps/api  --------------------------> Core application ports + vertical application services
apps/api  --------------------------> Database (Prisma composition root)
Core application ------------------> Core domain
Core infrastructure ---------------> Core application ports
School application ----------------> School domain
School infrastructure --------------> School application ports
Foundation packages ---------------> No dependency on school verticals
```

Rules:
1. Domain packages do not import NestJS, Prisma, HTTP, or UI frameworks.
2. Application services depend on ports, not concrete database adapters.
3. Infrastructure adapters implement ports and must not convert infrastructure failures into successful domain results.
4. Only the API composition root wires Prisma-backed adapters.
5. The school vertical may depend on platform foundations; platform foundations must not depend on school-only types.
6. Keep the modular monolith. Do not create a network boundary or microservice for every package.

## Module Ownership

| Capability | Owner | Boundary |
|---|---|---|
| Tenant, membership, authenticated context | `packages/identity` | Tenant/user identity and branch scope |
| Authorization and record/field rules | `packages/security` | Permission evaluation and data access rules |
| Dynamic module manifests and lifecycle | `packages/kernel` | Module registration, dependency order, lifecycle |
| Platform configuration and governance | `packages/core` | Settings, navigation, sequences, approvals, platform controls |
| School admissions, SIS, academics and operations | `modules/school` / school domain | School-specific business invariants |
| Persistence schema and migrations | `packages/database` | Database schema and generated client |
| HTTP API and runtime composition | `apps/api` | Transport, guards, request context, adapter wiring |
| Asynchronous processing | `apps/worker` / `apps/scheduler` | Durable jobs and scheduled work |

## Persistence Contract

Production persistence is fail-closed:
- A successful write means the durable database write completed.
- A database read failure remains an error; it is never returned as an empty result.
- Production repositories never seed or mutate in-memory demo snapshots.
- In-memory repositories are explicit test/preview adapters only.
- A durable operation must be covered by a PostgreSQL integration test that reads the value back using a newly constructed repository instance.
- Preserve the migration parity CI gate: fresh PostgreSQL + `prisma migrate deploy` + seed + `prisma migrate diff --exit-code`.

## Verified Current-State Risks

The Core module currently has a deliberate boundary in its public API (`CoreRepository` + `CoreUseCases`), but its Prisma adapter violates the production persistence contract:
- `PrismaCoreRepository` owns a seeded fallback snapshot.
- Several write methods mutate only that snapshot.
- Other writes catch database errors and return the in-memory value.
- Optional Prisma delegates and `.catch(() => [])` hide missing models or read failures.
- `apps/api/src/modules/core/core.module.ts` wires this hybrid adapter into the production API.

See `docs/DESIGN-REVIEW.md` for evidence, impact, alternatives, and acceptance criteria. Phase 5 must correct the adapter before claiming the persistence boundary is complete.

## Transaction and Event Rules

- A business write and its audit/outbox record must share one database transaction when the audit/event is part of the business invariant.
- External delivery is asynchronous: persist an outbox event first, then dispatch through BullMQ.
- Retries must be idempotent and bounded; dead-letter outcomes must remain observable.
- Do not send email, SMS, WhatsApp, or webhooks inside the database transaction.

## Tenancy and Branch Scope

- Every tenant-owned read and write must carry tenant scope.
- Branch scope must be derived from the authenticated context and validated before persistence.
- Global/platform records must be explicitly distinguished from tenant-owned records.
- A missing tenant or branch scope must not silently broaden a query.
- Repository integration tests must include cross-tenant and cross-branch denial cases.

## Phase 5 Work Plan

1. Make Core's production Prisma adapter strict and persistence-only.
2. Add PostgreSQL persistence/restart tests for the Core operations currently served by fallback state.
3. Remove school-vertical type dependencies from `packages/core` without changing API JSON contracts.
4. Keep `InMemoryCoreRepository` explicit for tests and preview composition.
5. Run workspace/API tests, PostgreSQL migration and integration checks, typecheck, lint, web build, and production container builds.

