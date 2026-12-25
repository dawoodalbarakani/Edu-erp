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

## Verified Core Persistence Boundary (implemented 2026-12-25)

The Core production adapter now follows the persistence contract:
- `PrismaCoreRepository.getSnapshot()` reads live persisted rows; it does not return demo users, groups, navigation, workflows, sessions, or audit data when tables are empty.
- No in-memory fallback state remains in `PrismaCoreRepository`. The remaining static module metadata is descriptive metadata only.
- Database errors propagate. Successful writes are backed by Prisma operations; there are no catch-and-return-success fallbacks.
- Core role and navigation identifiers are platform-owned dynamic string contracts. `packages/core` depends on `@momken/shared`, not the school-specific `@manara/domain`.
- Fine-grained role action permissions are persisted through `Permission` and `RolePermission`; seed defaults are added only for roles with no existing grants.
- User provisioning is deliberately delegated to Identity. The Core user-write endpoint returns HTTP 501 instead of pretending to persist.
- `apps/api/test/core-repository.integration.test.ts` verifies configuration survives repository reconstruction against PostgreSQL and verifies the seeded teacher grant.
- `InMemoryCoreRepository` remains the explicit test/preview adapter.

CI run `51688578110` passed the fresh PostgreSQL migration/seed/schema-parity gate, typechecks, builds, lint, 164 unit/integration tests, browser E2E, and all four production container builds. Production deployment was not performed.

See `docs/DESIGN-REVIEW.md` for the decision record. Remaining identity/user-group gaps are tracked in `docs/TECH-DEBT.md`.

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

## Phase 5 Implementation Result

All five Phase 5 work items are complete and verified in CI run `51688578110`. The remaining Core user provisioning and user-group membership limitations are explicit backlog items, not hidden fallback behavior.



## Shared Core Permission Policy and Runtime Contracts

- `packages/shared/src/core-permissions.ts` is the single source of truth for permission module codes, action keys, and baseline Core role grants. Both `packages/core` preview fixtures and `packages/database` seed logic consume it.
- Database seed adds baseline role grants only when a role has no existing grants, preserving administrator customization on subsequent seed runs.
- `PrismaCoreRepository` checks every required Prisma delegate at construction and fails fast if the API composition is incomplete.
- The Core persistence adapter remains behind the `CoreRepository` port; the in-memory adapter is explicit for tests/preview, while production uses the strict Prisma adapter.

## Runtime Readiness and Recovery Contract

- API liveness is distinct from readiness. Readiness requires PostgreSQL to be reachable; the database probe has a 2-second timeout. A missing database configuration is degraded/not-ready, not healthy.
- Redis is optional only in non-production modes; when configured and unavailable, readiness is false.
- Worker and scheduler Compose healthchecks verify that their PID 1 process is alive. This is process liveness, not queue-consumer readiness.
- Database backup/restore safety and the operational release checklist are documented in `docs/RELIABILITY.md`.


## Domain Model and Business Ownership

See `docs/DOMAIN-MODEL.md` for the schema-backed shared language, business-area ownership map, record lifecycles, handoffs, strong versus asynchronous rules, and migration approach. The map distinguishes facts present in the current schema from business rules that still require school-owner confirmation. It deliberately keeps the deployment as a modular monolith; business-area boundaries do not imply microservices.
