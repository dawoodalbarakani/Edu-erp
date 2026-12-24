# Testing Strategy and Safety Net

## Test Strategy

Edu-ERP is a pnpm monorepo with a NestJS API, Prisma/PostgreSQL persistence, React/Vite web application, and background services. The safety net is layered:

| Layer | Current command / gate | Purpose | Current evidence |
|---|---|---|---|
| Domain and package unit tests | `pnpm test` | Pin domain rules, state transitions, adapters, and package behavior | Baseline: 155 tests passed, 0 failed (2026-12-25) |
| Prisma schema validation | `DATABASE_URL=... pnpm --filter @manara/database exec prisma validate --schema prisma/schema.prisma` | Validate Prisma model syntax and relations | Passed locally on 2026-12-25 and in CI |
| Database package build | `pnpm --filter @manara/database build` | Compile database package and generated-client integration | Passed locally on 2026-12-25 |
| Migration application | `pnpm --filter @manara/database db:migrate` | Apply the committed migration chain to PostgreSQL | CI step exists; local PostgreSQL image not present in this run |
| Database/schema parity | `pnpm --filter @manara/database exec prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --exit-code` | Fail when the migrated database differs from the Prisma data model | CI currently fails; see characterization backlog |
| Workspace/API checks | `pnpm run typecheck`, API typecheck/build, worker/scheduler typecheck/build | Detect type and build regressions | CI steps exist |
| Static analysis | `pnpm run lint` | Enforce lint rules | CI step exists |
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
| `packages/database` — Prisma schema | Model constraints, relation actions, defaults, unique/index names | `packages/database/prisma/schema.prisma`; CI Prisma validate + migrate deploy + migrate diff | No dedicated database package test file found; add migration-focused coverage after baseline characterization |
| Database migrations | Ordered, repeatable fresh-database migration chain | `packages/database/prisma/migrations/*/migration.sql`; CI PostgreSQL service | Local PostgreSQL integration baseline not run in this environment |
| `packages/domain` | Domain invariants and business rules | `packages/domain/src/*.test.ts`; included by `pnpm test` | Expand only when a specific unpinned behavior is encountered |
| `apps/web` | UI state and adapter behavior | Web component node tests; browser E2E in CI | Full browser suite not run locally in Phase 1 |
| API / worker / scheduler | Contracts, guards, service compilation | CI typecheck/build and package tests | Runtime integration coverage to be mapped in later phases |

## Characterization Backlog

- [ ] DB-CHAR-001: Capture the exact Prisma migrate-diff output for the fresh migration chain and preserve it as a CI artifact or reproducible test output.
- [ ] DB-CHAR-002: Pin the intended `BiometricPunchLog.deviceId` FK behavior (`ON DELETE SET NULL`, Prisma's expected update action) and verify the deployed constraint.
- [ ] DB-CHAR-003: Resolve whether the unique constraint names for `BiometricPunchLog` and `TeacherSubstitution` are intentionally custom or should match Prisma-generated names.
- [ ] DB-CHAR-004: Decide whether `IntegrationApiClient.scopes` has a database-level default. The Prisma model currently declares no default while the migration SQL declares an empty-array default.
- [ ] DB-CHAR-005: Add a disposable-PostgreSQL migration integration test that deploys all migrations and requires a zero-diff Prisma comparison.
