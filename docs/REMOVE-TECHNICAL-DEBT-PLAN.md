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
| 1 | `working-with-legacy-code` | Safety net, `docs/TESTING.md`, `docs/TECH-DEBT.md`, characterization backlog | In progress — documentation merged; PostgreSQL migration parity gate remains failing in CI |
| 2 | `refactoring-patterns` | Extract initial expansion workspace factory and isolate its shared risk-weight defaults | Complete — tests, typecheck, and targeted lint pass; merged in `c90bf2d` |
| 3 | `clean-code` | Improve clarity and local maintainability without changing behavior | Pending |
| 4 | `software-design-philosophy` | Review boundaries, coupling, cohesion, and pragmatic trade-offs | Pending |
| 5 | `clean-architecture` | Document and improve dependency direction; maintain modular-monolith boundaries; `docs/ARCHITECTURE.md` | Pending |
| 6 | `pragmatic-programmer` | Improve engineering feedback loops, automation, and operational practices | Pending |
| 7 | `release-it` | Release/reliability workflow and `docs/RELIABILITY.md` | Pending |
| 8 | `domain-driven-design` | Clarify bounded contexts, ubiquitous language, and domain ownership; finalize architecture documentation | Pending |

## Phase 1 Acceptance Gate

- [x] Read-only repository baseline captured; worktree clean before documentation changes.
- [x] Existing workspace test baseline captured: 155 passed, 0 failed.
- [x] CI database parity failure and exact affected models/constraints recorded.
- [x] Safety Net Map and characterization backlog documented.
- [ ] Disposable PostgreSQL migration + zero-diff parity test is reproducible.
- [x] Prisma validate and database package build pass locally.
- [ ] Fresh PostgreSQL migration + zero-diff parity passes in CI after drift remediation (forward migration `202612260001` added; awaiting CI).
- [ ] Phase 1 artifacts committed and verified on `origin/main`.

Phase 1 is intentionally not marked complete while its database safety gate remains open.
