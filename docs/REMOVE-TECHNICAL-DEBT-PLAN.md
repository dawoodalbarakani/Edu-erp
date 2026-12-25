# Remove Technical Debt — Execution Tracker

Journey: Wondel.ai `remove-technical-debt`

Operating constraints:
- Work on `main` only; do not create feature branches.
- Keep behavior changes separate from refactoring-only commits.
- Preserve the existing CI database/schema parity gate.
- A phase is complete only after its acceptance criteria pass and its result is committed and verified on `origin/main`.
- Do not deploy to production without an explicit deployment request.

## Phase Tracker

| Phase | Journey skill | Scope / deliverables | Status |
|---|---|---|---|
| 1 | `working-with-legacy-code` | Safety net, `docs/TESTING.md`, `docs/TECH-DEBT.md`, characterization backlog | Complete — forward migration `202612260001` resolves all four recorded schema differences; CI PostgreSQL migration, seed, and zero-diff parity gate passed in run `51682990457` |
| 2 | `refactoring-patterns` | Extract initial expansion workspace factory and isolate its shared risk-weight defaults | Complete — tests, typecheck, and targeted lint pass; merged in `c90bf2d` |
| 3 | `clean-code` | Document the seed factory contract and retain its readable literal-data structure; characterization test verifies fresh nested snapshots | Complete — no behavior change; merged in `90f851a` |
| 4 | `software-design-philosophy` | Review Core module boundaries, production persistence semantics, dependency leakage, and alternatives | Complete — review in `docs/DESIGN-REVIEW.md`, merged in `3163fd1` |
| 5 | `clean-architecture` | Make Core production persistence strict, preserve dependency inversion, remove school-vertical type dependency, and create `docs/ARCHITECTURE.md` | Complete — strict Prisma adapter, explicit 501 for unsupported user writes, PostgreSQL restart/persistence test, baseline RBAC seed, and all CI/container gates passed in run `51688578110`; latest implementation commit `a54f256` |
| 6 | `pragmatic-programmer` | Improve engineering feedback loops, automation, and operational practices | Complete — single-source RBAC policy, fail-fast Prisma composition contract, PostgreSQL tracer-bullet test; CI `51690014091` passed |
| 7 | `release-it` | Release/reliability workflow and `docs/RELIABILITY.md` | Complete — fail-closed readiness, bounded DB probe, worker/scheduler process healthchecks, safe backup/restore, CI shell validation; CI `51692258165` passed |
| 8 | `domain-driven-design` | Map school business language, record ownership, lifecycles, invariants, and handoffs; create `docs/DOMAIN-MODEL.md` | Complete — schema-backed model and ownership map; uncertain business rules are explicitly reserved for domain-owner confirmation; no service split or unverified policy introduced |

## Phase 1 Acceptance Gate

- [x] Read-only repository baseline captured; worktree clean before documentation changes.
- [x] Existing workspace test baseline captured: 155 passed, 0 failed.
- [x] CI database parity failure and exact affected models/constraints recorded.
- [x] Safety Net Map and characterization backlog documented.
- [x] Disposable PostgreSQL migration + zero-diff parity test is reproducible in CI.
- [x] Prisma validate and database package build pass locally.
- [x] Fresh PostgreSQL migration + zero-diff parity passes in CI after forward migration `202612260001` (runs `51682990457` and `51688578110`).
- [x] Phase 1 artifacts committed and verified on `origin/main`.

Phase 1 database safety gate is closed; all recorded schema differences are resolved by a forward-only migration and verified against a fresh PostgreSQL database.


## Phase 5 Acceptance Gate

- [x] Production `PrismaCoreRepository` reads persisted records only; no demo snapshot fallback remains.
- [x] Database failures propagate; writes return only after durable Prisma operations.
- [x] Unsupported Core user writes fail explicitly with `CorePersistenceUnsupportedError` and HTTP 501.
- [x] Role action permissions are represented by persisted fine-grained `Permission` / `RolePermission` rows; baseline grants seed only for roles without existing grants.
- [x] Core package no longer depends on `@manara/domain`; role/navigation codes are platform-owned dynamic string contracts.
- [x] PostgreSQL integration test verifies config persistence across repository instances and seeded teacher grants.
- [x] Workspace/API typecheck, builds, lint, 164 unit/integration tests, browser E2E, schema parity, and all four production container builds passed in CI run `51688578110`.

Phase 5 is closed. Production deployment was not performed.


## Phase 6 Acceptance Gate

- [x] Shared Core role-action policy is defined once in `packages/shared/src/core-permissions.ts` and consumed by Core preview seed and database seed.
- [x] Prisma adapter validates required delegates at construction and fails fast if composition is incomplete.
- [x] PostgreSQL integration test verifies the end-to-end persistence tracer bullet.
- [x] CI `51690014091` passed schema parity, typechecks, lint, 172 tests (including integration), E2E, and all production image builds.

## Phase 7 Acceptance Gate

- [x] API readiness requires a live PostgreSQL connection; unconfigured/down database returns not-ready.
- [x] PostgreSQL health probe is bounded to 2 seconds; Redis down is not-ready, while Redis unconfigured remains optional for non-production modes.
- [x] Worker and scheduler containers expose process-liveness healthchecks.
- [x] Backup archives are written with restrictive permissions, validated before publication, and checksummed.
- [x] Restore requires exact target database confirmation, checksum verification, and archive validation.
- [x] CI validates backup shell syntax and production Compose configuration.
- [x] CI `51692258165` passed 172 unit/integration tests, 34 browser E2E tests, and all four production image builds.

Phase 7 does not imply a production release. Offsite backup, restore rehearsal, load testing, alerting/SLOs, and rollback rehearsal remain tracked operational gaps.


## Phase 8 Acceptance Gate

- [x] Shared language distinguishes Tenant, Organization, Branch, User, Student, Guardian, Admission, Enrollment, Employee, Teacher, Invoice, Payment, Allocation, Receipt, Attendance, biometric punch, Route, Trip, Workflow, and Request.
- [x] Current business-area ownership is mapped to actual Prisma models and package boundaries; schema ownership is distinguished from incomplete code ownership.
- [x] Record lifecycles and handoffs are described from verified schema relations, with uncertain transition rules explicitly marked for domain-owner confirmation.
- [x] Schema-enforced constraints are separated from rules that require transactional/application-level enforcement.
- [x] Migration approach preserves existing data, uses characterization tests, and avoids a big-bang service split.
- [x] Remaining rule-verification work is recorded in `docs/TECH-DEBT.md`.

All eight journey phases now have implementation artifacts. Open debt and operational gaps remain explicitly tracked; this does not mean every Edu-ERP business workflow is feature-complete or production-deployed.
