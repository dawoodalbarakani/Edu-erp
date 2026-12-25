# Pragmatic Programmer Review

Updated: 2026-12-25

## Decisions implemented

| Principle | Evidence in Edu-ERP | Result |
|---|---|---|
| DRY / one authoritative source | `packages/shared/src/core-permissions.ts` is consumed by Core preview fixtures and database seeding | Role/action policy no longer has two independently maintained copies |
| Orthogonality | `packages/core` depends on `@momken/shared`, not the school-specific domain package; persistence is behind `CoreRepository` | Core platform contracts remain independent of the school vertical |
| Tracer bullet | `apps/api/test/core-repository.integration.test.ts` writes a configuration row to PostgreSQL and reads it through a newly constructed repository | Verifies a complete persistence slice rather than only mocked methods |
| Contracts / fail fast | `PrismaCoreRepository` validates required delegates on construction; unsupported user writes return HTTP 501 | Missing composition and unsupported behavior are explicit |
| Broken windows | CI requires migration/schema parity, typecheck, lint, unit/integration tests, E2E, Compose validation, backup script syntax, and production image builds | Regression gates remain visible and mandatory |
| Reversibility | `CoreRepository` port separates use cases from Prisma; `InMemoryCoreRepository` is explicit for tests/preview | Persistence implementation can change without leaking Prisma into Core use cases |

## Constraints and deliberate non-claims

- No delivery estimate is provided because no throughput history or requested deadline was established.
- No production deployment, rollback rehearsal, restore rehearsal, load test, or RPO/RTO measurement was performed.
- Worker/scheduler process healthchecks do not prove queue-consumer progress.
- User provisioning and user-group membership remain explicit identity-domain gaps in `docs/TECH-DEBT.md`.

## Evidence

- Core persistence and architecture gates: CI run `51688578110`.
- Shared policy, runtime composition contract, and pragmatic engineering gates: CI run `51690014091`.
- Reliability and backup/restore hardening: CI run `51692258165`.
