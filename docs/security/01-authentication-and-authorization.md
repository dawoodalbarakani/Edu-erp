# Authentication, Authorization & Multi-Layer Security

## 1. Current Baseline
- `apps/api/src/modules/auth/auth.service.ts` implements Argon2id hashing, 15-minute JWT access tokens, 14-day SHA-256 hashed HttpOnly refresh cookies (`manara_refresh`) with token rotation and reuse revocation, and CSRF origin checks.
- `auth.guards.ts` enforces `JwtAuthGuard`, `PermissionsGuard`, and `BranchScopeGuard`.
- `apps/web` currently runs in client-side demo mode (`useErp().activeRole` switcher) without enforcing server sessions in the browser preview.

## 2. Target 4-Layer Authorization Model
Every API request is evaluated server-side through four sequential gates:
1. **Authentication & Tenant Context Guard**:
   - Verifies JWT signature + `tenantId` membership + active session (`revokedAt IS NULL`).
   - Supports Argon2id passwords, optional TOTP MFA (encrypted secret), SSO/OIDC provider hooks, and scoped API keys/service tokens (`momken_sk_...` hashed with SHA-256).
2. **Module & Feature Gate**:
   - Confirms the target `moduleCode` is installed & active for the current `tenantId`.
3. **RBAC + Group Action Permissions**:
   - Evaluates union of `Role` grants and `UserGroup` grants (`view | create | update | delete | approve | export | print`) scoped by branch/org.
4. **Record-Level Rules (RLS) & Field-Level ACL**:
   - `IrRecordRule` attaches a safe `DomainNode` filter per `(modelCode, roleOrGroup, operation)` automatically merged into Prisma `where` clauses (e.g., Teacher sees only assigned sections; Guardian sees only linked students).
   - `IrFieldRule` strips unreadable fields on serialization and rejects uneditable fields in DTO validation (`403 Forbidden`) before persistence.
