# Technical Debt Register

## Debt Ledger

| Item | Location | Type | Risk | Effort | Priority | Status |
|---|---|---|---|---|---|---|
| DB-001 | `BiometricPunchLog.deviceId` | Schema/migration drift: FK update action differs from Prisma relation semantics | High | S | P0 | Closed — forward migration `202612260001`; fresh PostgreSQL parity passed in CI `51688578110` |
| DB-002 | `BiometricPunchLog_dedupe_key` | Constraint naming drift from Prisma-generated unique index name | Medium | S | P1 | Closed — forward migration `202612260001`; fresh PostgreSQL parity passed in CI `51688578110` |
| DB-003 | `IntegrationApiClient.scopes` | Default-value drift: SQL has empty-array default, Prisma model has none | Medium | S | P1 | Closed — forward migration `202612260001`; fresh PostgreSQL parity passed in CI `51688578110` |
| DB-004 | `TeacherSubstitution_unique_slot` | Constraint naming drift from Prisma-generated unique index name | Medium | S | P1 | Closed — forward migration `202612260001`; fresh PostgreSQL parity passed in CI `51688578110` |
| DB-005 | `packages/database` | Missing fresh-PostgreSQL migration/schema parity coverage | High | M | P1 | Closed — CI applies migrations, seeds PostgreSQL, and requires `prisma migrate diff --exit-code`; run `51688578110` passed |
| DB-006 | Local engineering workflow | No local PostgreSQL baseline was available during Phase 1 | Medium | M | P2 | Open — CI provides disposable PostgreSQL; local developer container workflow remains to be standardized |

### Evidence

- GitHub Actions run `51672488701` failed at **Verify migrated database matches Prisma schema** on 2026-12-24.
- Prisma reported changes in `BiometricPunchLog`, `IntegrationApiClient`, and `TeacherSubstitution`, including the two unique-constraint renames above.
- The source of truth for the current model declarations is `packages/database/prisma/schema.prisma`; the fresh migration definitions are in `202612220002_enterprise_expansion/migration.sql`.
- CI run `51688578110` completed with 164 passing unit/integration tests, browser E2E, schema parity, and all four production container builds.

## Sprout / Wrap Register

| Change | Category | Rule |
|---|---|---|
| Database schema/migration parity | Existing debt to wrap | Fix only after intended FK/default/constraint behavior is confirmed and a fresh-database safety test is in place |
| New migration test coverage | Sprout | Keep tests focused on externally observable schema behavior, not implementation trivia |
| Existing CI parity gate | Preserve | Never weaken or remove the `migrate diff --exit-code` gate to obtain a green build |


## Core Persistence / Identity Ledger

| Item | Location | Type | Risk | Effort | Priority | Status |
|---|---|---|---|---|---|---|
| CORE-001 | `CoreController.upsertUser` / Identity provisioning | Missing durable user-provisioning use case in Core | Medium: Core UI cannot create/update user accounts through this endpoint | L | P1 | Explicitly unsupported: HTTP 501; route to the Identity provisioning workflow before enabling |
| CORE-002 | `UserGroup` / `CoreUserAccount.groupIds` | Missing persisted user-to-group membership relation in schema | Medium: group membership cannot be hydrated from PostgreSQL | M | P1 | Open — design relation and migration with Identity ownership before enabling membership writes |
| CORE-003 | `PrismaCoreRepository` | Strict persistence adapter and DB-backed snapshot | High | M | P0 | Closed — no fallback state; PostgreSQL integration test and CI run `51688578110` passed |
