# Testing Strategy & Acceptance Gates

## 1. Test Pyramid
1. **Domain & Engine Unit Tests (`node:test` / Vitest, zero DB)**:
   - Safe AST Domain & Expression evaluator (precedence, blocked prototypes, depth limits).
   - Kernel module dependency topological sort & cycle rejection.
   - Sequence atomic reset cycles, RBAC + Record Rule + Field ACL resolution.
   - Workflow state machine transitions, approval quorums, SIS/Finance domain rules (preserving all 31 existing tests).
2. **API Integration Tests (NestJS TestingModule + Supertest + Test PostgreSQL/Redis)**:
   - Tenant isolation cross-tenant leakage tests (`tenant A` token cannot read/write `tenant B` record).
   - Argon2id login, refresh token reuse detection, RBAC + Record Rule + Field ACL enforcement.
   - Transactional Outbox + Idempotency key deduplication.
   - S3 upload magic-byte rejection & signed URL download.
3. **End-to-End Browser Verification (`playwright-cli` / Playwright)**:
   - Next.js RTL/LTR bilingual shell, tenant/branch switching, Dynamic UI Page Builder `Draft -> Publish -> Render -> Rollback`, School SIS & Finance end-to-end flows.

## 2. CI Quality Gates
Every PR / release branch must pass:
- `turbo run typecheck` (covering **100%** of `apps/*`, `packages/*`, `modules/*` — zero excluded packages)
- `turbo run lint` (including boundary & security lint rules forbidding `eval`/`Function`/forbidden cross-module imports)
- `turbo run test`
- `turbo run build`
