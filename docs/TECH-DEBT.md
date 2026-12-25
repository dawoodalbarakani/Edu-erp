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


## Reliability / Release Operations Ledger

| Item | Location | Type | Risk | Effort | Priority | Status |
|---|---|---|---|---|---|---|
| REL-001 | Backup storage | No offsite replication or encryption policy verified | High: a host-level incident can affect both primary data and local backups | M | P1 | Open — local backup hardening is implemented; offsite/encryption design remains |
| REL-002 | Backup/restore operations | No scheduled restore rehearsal against an isolated staging database | High: backup integrity does not prove recoverability | M | P1 | Open — restore script now requires checksum and explicit target confirmation; rehearsal not run |
| REL-003 | Worker/scheduler | Healthcheck verifies PID 1 process only, not queue-consumer progress | Medium: a live but stalled consumer may remain marked healthy | M | P2 | Open — add application-level worker heartbeat/queue readiness |
| REL-004 | Production operations | No verified load test, SLO/alerting baseline, or rollback rehearsal | High | L | P1 | Open — no production deployment or operational rehearsal performed |


## Domain Rule Characterization Backlog

| Item | Location | Type | Risk | Effort | Priority | Status |
|---|---|---|---|---|---|---|
| DDD-001 | Tenant/Organization/Branch-scoped API, worker, export queries | Cross-tenant authorization invariant | Critical | L | P0 | Open — verify every access path and add negative cross-tenant tests |
| DDD-002 | StudentInvoice, Payment, PaymentAllocation, Receipt | Financial transaction invariants | Critical | L | P0 | In progress — payment now uses a compare-and-set invoice balance update inside the transaction to reject concurrent stale writes; idempotency, refund accounting, and multi-invoice allocation remain open; PostgreSQL concurrent-balance regression test added and awaiting CI evidence |
| DDD-003 | Timetable, Teacher, Section, ClassRoom | Scheduling invariants | High | M | P1 | Open — characterize teacher/room/section collision and weekly workload rules |
| DDD-004 | Admission, Student, Enrollment | Student lifecycle transition rules | High | M | P1 | Open — confirm allowed admission stages and idempotent admission-to-enrollment transition with school owners |
| DDD-005 | OutboxEvent and asynchronous consumers | Cross-area handoff reliability | High | M | P1 | Open — inventory actual producers/consumers, event versions, retries, and dead-letter ownership |
| DDD-006 | `packages/domain` and API module ownership | Transitional mixed domain package / incomplete package ownership | Medium | L | P2 | Open — move one tested business slice at a time; no big-bang rewrite |

## Tenant Isolation Characterization Updates

| Item | Location | Type | Risk | Effort | Priority | Status |
|---|---|---|---|---|---|---|
| SEC-001 | `AdmissionsController.create` existing guardian link | Cross-tenant reference validation | High | S | P0 | Fixed — guardian lookup now requires both guardian ID and the authenticated tenant ID; focused regression test added. Full CI verification pending. |

The SEC-001 fix closes only this specific cross-tenant reference path. It does **not** close DDD-001: all tenant/branch-scoped API, worker, integration, and export paths still require systematic negative cross-tenant characterization.
