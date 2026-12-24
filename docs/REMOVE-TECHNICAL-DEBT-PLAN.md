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
| 5 | `clean-architecture` | Make Core production persistence strict, preserve dependency inversion, remove school-vertical type dependency, and create `docs/ARCHITECTURE.md` | Ready — Phase 4 decisions approved as implementation direction |
| 6 | `pragmatic-programmer` | Improve engineering feedback loops, automation, and operational practices | Pending |
| 7 | `release-it` | Release/reliability workflow and `docs/RELIABILITY.md` | Pending |
| 8 | `domain-driven-design` | Clarify bounded contexts, ubiquitous language, and domain ownership; finalize architecture documentation | Pending |

## Phase 1 Acceptance Gate

- [x] Read-only repository baseline captured; worktree clean before documentation changes.
- [x] Existing workspace test baseline captured: 155 passed, 0 failed.
- [x] CI database parity failure and exact affected models/constraints recorded.
- [x] Safety Net Map and characterization backlog documented.
- [x] Disposable PostgreSQL migration + zero-diff parity test is reproducible in CI.
- [x] Prisma validate and database package build pass locally.
- [x] Fresh PostgreSQL migration + zero-diff parity passes in CI after forward migration `202612260001` (run `51682990457`).
- [x] Phase 1 artifacts committed and verified on `origin/main`.

Phase 1 database safety gate is closed; all recorded schema differences are resolved by a forward-only migration and verified against a fresh PostgreSQL database.
