# Testing Strategy and Safety Net

## Test Strategy

Edu-ERP is a pnpm monorepo with a NestJS API, Prisma/PostgreSQL persistence, React/Vite web application, and background services. The safety net is layered:

| Layer | Current command / gate | Purpose | Current evidence |
|---|---|---|---|
| Domain and package unit tests | `pnpm test` | Pin domain rules, state transitions, adapters, and package behavior | CI run `51688578110`: 164 unit/integration tests passed, 0 failed |
| Prisma schema validation | `DATABASE_URL=... pnpm --filter @manara/database exec prisma validate --schema prisma/schema.prisma` | Validate Prisma model syntax and relations | Passed locally on 2026-12-25 and in CI |
| Database package build | `pnpm --filter @manara/database build` | Compile database package and generated-client integration | Passed locally on 2026-12-25 |
| Migration application | `pnpm --filter @manara/database db:migrate` | Apply the committed migration chain to PostgreSQL | Fresh PostgreSQL migration and seed passed in CI run `51688578110` |
| Database/schema parity | `pnpm --filter @manara/database exec prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --exit-code` | Fail when the migrated database differs from the Prisma data model | Passed in CI run `51688578110` with `prisma migrate diff --exit-code` |
| Workspace/API checks | `pnpm run typecheck`, API typecheck/build, worker/scheduler typecheck/build | Detect type and build regressions | CI steps exist |
| Static analysis | `pnpm run lint` | Enforce lint rules | Passed in CI run `51688578110` |
| Browser acceptance | `pnpm run test:e2e` | Verify browser workflows | CI step exists |

### Effect sketch — database change pinch points

```text
Prisma schema change
       |
       v
Prisma Client generation -----> database package build
       |
       v
Migration SQL committed
       |
       v
Fresh PostgreSQL migration deploy
       |
       v
Seed / representative data
       |
       v
migrate diff (database <-> Prisma schema)
       |
       +---- mismatch ----> stop CI; record exact drift
       |
       v
API / worker / web checks
```

The migration parity check is a release gate, not a warning. Do not bypass it or normalize a mismatch without identifying the intended data model and migration history.

## Safety Net Map

| Module / surface | Pinned behaviors | Test files / gates | Gaps |
|---|---|---|---|
| `packages/database` — Prisma schema | Model constraints, relation actions, defaults, unique/index names | `packages/database/prisma/schema.prisma`; CI Prisma validate + migrate deploy + seed + migrate diff | Fresh PostgreSQL schema parity passed in CI run `51688578110` |
| Database migrations | Ordered, repeatable fresh-database migration chain | `packages/database/prisma/migrations/*/migration.sql`; CI PostgreSQL service | Local disposable PostgreSQL workflow remains to be standardized |
| `packages/domain` | Domain invariants and business rules | `packages/domain/src/*.test.ts`; included by `pnpm test` | Expand only when a specific unpinned behavior is encountered |
| `apps/web` | UI state and adapter behavior | Web component node tests; browser E2E in CI | Full browser suite not run locally in Phase 1 |
| Core persistence adapter | Persisted snapshot reads and durable writes; explicit unsupported operations | `apps/api/test/core-repository.integration.test.ts`; fake-delegate characterization tests | User provisioning and user-group membership remain explicitly unsupported/open |\n| API / worker / scheduler | Contracts, guards, service compilation | CI typecheck/build and package tests | Runtime integration coverage to be expanded in later phases |

## Characterization Backlog

- [x] DB-CHAR-001: CI captures and evaluates the fresh migration/schema diff; zero diff is required by the `migrate diff --exit-code` gate.
- [x] DB-CHAR-002: Pin the intended `BiometricPunchLog.deviceId` FK behavior (`ON DELETE SET NULL ON UPDATE CASCADE`) and encode it in forward migration `202612260001`.
- [x] DB-CHAR-003: Use the Prisma-generated unique constraint names for `BiometricPunchLog` and `TeacherSubstitution` in forward migration `202612260001`.
- [x] DB-CHAR-004: Prisma schema is authoritative; remove the SQL-only `IntegrationApiClient.scopes` default in forward migration `202612260001`.
- [x] DB-CHAR-005: CI deploys the full migration chain to disposable PostgreSQL and requires a zero-diff Prisma comparison.
