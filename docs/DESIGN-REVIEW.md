# Software Design Review — Core Platform Boundaries

Date: 2026-12-25
Scope: `packages/core`, its Prisma adapter, and the NestJS Core module.
Review basis: current `main` source; no production database or customer records were inspected.

## Executive Decision

Keep Edu-ERP as a modular monolith. Preserve the existing domain → application → infrastructure layering and the `CoreRepository` port. Do not split the Core repository into many thin per-table classes merely to reduce file size.

The highest-risk design problem is not class size: the production Prisma adapter also acts as an in-memory demo repository and hides persistence failures. The API wires this adapter directly into `CoreModule`, so a caller can receive a successful response even when a change was never durably stored.

## Verified Findings

### SD-001 — Production persistence is mixed with demo fallback state

Evidence:
- `apps/api/src/modules/core/core.module.ts` constructs `new PrismaCoreRepository(prisma)` and injects it into `CoreUseCases` and `CoreController`.
- `packages/core/src/infrastructure/prisma-core.repository.ts` creates `private readonly fallback = createInitialCoreSnapshot()`.
- `upsertUser`, `upsertGroup`, `updateRoleActionGrant`, `updateSecurityPolicy`, and `toggleAction` mutate the fallback snapshot and return it without writing to Prisma.
- Other operations such as configuration, sequence, workflow, localization and message writes attempt Prisma calls but catch errors and return the in-memory mutation anyway.

Effect:
- The controller can return HTTP success while the database has not changed.
- A process restart discards changes held only in the fallback snapshot.
- A later snapshot can appear to contain data even when no durable record exists.

Severity: Critical for production data integrity.
Decision: The production adapter must be persistence-only. Keep `InMemoryCoreRepository` as the explicit test/demo adapter; never use seeded fallback state to satisfy production writes.

### SD-002 — Persistence failures are converted into normal-looking results

Evidence:
- `getSnapshot` converts failures from optional `globalVariable`, `localizationOverride`, and `systemMessage` reads into empty arrays using `.catch(() => [])`.
- Several write methods catch all errors (including non-connectivity and programming errors) and continue returning fallback state.
- The handwritten `PrismaCoreClient` marks many delegates optional, allowing a missing delegate to look like a supported-but-empty feature.

Effect:
- Operators and users cannot distinguish “there are no records” from “the database read failed”.
- A failed update may appear successful, leaving the next request or process with old data.

Severity: Critical.
Decision: Required production delegates must be required by the adapter contract. Database errors must propagate with operation context; only an explicit, documented “not found” result may be represented as absence.

### SD-003 — Core imports school-vertical types

Evidence:
- `packages/core/package.json` depends on `@manara/domain`.
- `packages/core/src/domain/entities.ts` imports `Language`, `NavSectionId`, and `SystemRole` from `@manara/domain`.
- `packages/core/src/domain/rules.ts`, `application/use-cases.ts`, `application/ports.ts`, and the Prisma adapter import `SystemRole` from the same package.
- `@manara/domain` also exports school-specific student, admission, attendance, finance and expansion models.

Effect:
- A generic platform package has a compile-time dependency on the school vertical.
- A new non-school vertical must carry school-domain type ownership or duplicate the shared concepts.

Severity: High.
Decision: Move only genuinely cross-cutting concepts to an appropriate foundation contract. Keep school-specific navigation and business types inside the school vertical. Do not copy the same closed school-role union into multiple packages.

### SD-004 — Existing layering is valuable and should be preserved

Evidence:
- Core domain entities/rules, application use cases/ports, and infrastructure repositories are separate.
- NestJS composition occurs in `apps/api/src/modules/core/core.module.ts`.
- `CoreUseCases` depends on the `CoreRepository` interface rather than the Prisma implementation.

Decision:
- Keep the modular-monolith boundary and dependency inversion.
- Avoid splitting every repository method into a shallow class. First make the existing port honest and the production adapter reliable.
- Keep the in-memory adapter as a separate implementation selected explicitly by tests or preview composition.

## Design Options Considered

| Option | Benefit | Cost / risk | Decision |
|---|---|---|---|
| Keep fallback and optional delegates in the production adapter | Minimal short-term code change | Silent data loss, false success, hidden missing tables | Reject |
| Split every Core entity into its own repository class immediately | Smaller files | Many interfaces and wiring changes; does not itself fix false success | Reject for now |
| Make the Prisma adapter strict and persistence-only; keep in-memory adapter separate | Honest success/failure semantics, simpler production contract, preserves current port | Requires integration tests and implementation of missing persistence paths | Adopt |
| Move every domain type into one global shared package | Removes some imports | Turns shared package into a dumping ground and leaks school concepts | Reject |

## Phase 5 Implementation Plan

1. Map each `CoreRepository` method to its actual Prisma model and current persistence behavior.
2. Replace optional/mocked production delegates with the generated Prisma client type (or a narrowly scoped typed adapter that proves the required delegates exist).
3. Remove `fallback` from `PrismaCoreRepository`; do not return seeded values from production reads or writes.
4. Implement durable writes for the currently memory-only methods, or explicitly mark unsupported operations and fail closed until implemented.
5. Remove broad catch-and-ignore behavior. Wrap failures with operation context and preserve the original cause.
6. Keep `InMemoryCoreRepository` for deterministic tests and preview mode only; wire production to the strict Prisma adapter.
7. Remove the Core package's dependency on school-specific `@manara/domain` types by moving truly shared contracts to the correct foundation owner. Preserve API JSON values and public route payloads.
8. Add disposable-PostgreSQL tests that write, read back, and verify data after constructing a fresh repository instance.

## Acceptance Criteria

- A Prisma read/write failure produces a failed request; it never returns a success response with memory-only data.
- A successful Core write survives repository reconstruction and process restart.
- Empty database tables do not silently display demo records in production.
- The in-memory repository remains deterministic and is used explicitly by tests/preview only.
- Every CoreRepository method has an explicit durable-persistence or explicit unsupported contract.
- `@manara/core` no longer depends on school-specific domain types.
- Workspace tests, API tests, PostgreSQL integration tests, typecheck, lint, and CI pass.

## Unknowns Requiring Runtime Verification

- Whether any live customer has used the Core endpoints while the fallback adapter was active is not established by repository inspection.
- No production database was queried, so the number of affected writes or records is unknown.
- Before rollout, inspect audit records and compare representative Core settings/users/groups/permissions against durable database rows. If production traffic existed, treat prior “success” responses from memory-only methods as potentially non-persistent and reconcile them with authorized source records.

