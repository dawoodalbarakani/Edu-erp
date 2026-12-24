# Technical Debt Register

## Debt Ledger

| Item | Location | Type | Risk | Effort | Priority | Status |
|---|---|---|---|---|---|---|
| DB-001 | `packages/database/prisma/migrations/202612220002_enterprise_expansion/migration.sql` — `BiometricPunchLog.deviceId` | Schema/migration drift: FK action differs from Prisma relation semantics | High: fresh databases may not enforce the modeled relation lifecycle | S | P0 | Open — characterized from CI migrate-diff failure |
| DB-002 | Same migration — `BiometricPunchLog_dedupe_key` | Constraint naming drift from Prisma-generated unique index name | Medium: repeated migration/schema comparisons fail; migration history may need safe rename | S | P1 | Open — characterized |
| DB-003 | Same migration — `IntegrationApiClient.scopes` | Default-value drift: SQL has empty-array default, Prisma model has none | Medium: inserts omitting scopes can behave differently from generated-client expectations | S | P1 | Open — intent decision required |
| DB-004 | Same migration — `TeacherSubstitution_unique_slot` | Constraint naming drift from Prisma-generated unique index name | Medium: repeated migration/schema comparisons fail; migration history may need safe rename | S | P1 | Open — characterized |
| DB-005 | `packages/database` | Missing dedicated migration characterization/integration tests | High: migration regressions are discovered late by CI | M | P1 | Open — safety-net gap |
| DB-006 | Local engineering workflow | No local PostgreSQL baseline was available during Phase 1 | Medium: DB behavior cannot be reproduced locally without a disposable DB | M | P2 | Open — environment limitation |

### Evidence

- GitHub Actions run `51672488701` failed at **Verify migrated database matches Prisma schema** on 2026-12-24.
- Prisma reported changes in `BiometricPunchLog`, `IntegrationApiClient`, and `TeacherSubstitution`, including the two unique-constraint renames above.
- The source of truth for the current model declarations is `packages/database/prisma/schema.prisma`; the fresh migration definitions are in `202612220002_enterprise_expansion/migration.sql`.
- The workspace baseline `pnpm test` completed with 155 passing tests and no failures on 2026-12-25.

## Sprout / Wrap Register

| Change | Category | Rule |
|---|---|---|
| Database schema/migration parity | Existing debt to wrap | Fix only after intended FK/default/constraint behavior is confirmed and a fresh-database safety test is in place |
| New migration test coverage | Sprout | Keep tests focused on externally observable schema behavior, not implementation trivia |
| Existing CI parity gate | Preserve | Never weaken or remove the `migrate diff --exit-code` gate to obtain a green build |
