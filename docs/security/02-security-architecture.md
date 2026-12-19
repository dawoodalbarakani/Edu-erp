# Security Architecture & Threat Controls

## 1. Mandatory Security Controls
- **No Dynamic Code Execution**: `eval`, `Function`, `vm.runInNewContext`, and untrusted HTML injection (`dangerouslySetInnerHTML`) are banned across all packages and CI lint rules.
- **No Dynamic SQL from Metadata**: Metadata `DomainNode` predicates compile exclusively to parameterized Prisma `where` clauses over allowlisted `IrField` definitions.
- **Upload & Object Storage Hardening**: Extension allowlist, MIME + magic-byte signature verification (preserving and generalizing `AdmissionsController.matchesMagicBytes`), filename sanitization, size quotas, SHA-256 integrity hash, S3 pre-signed short-lived download URLs, and async malware-scan hook in `apps/worker`.
- **CSV / Export Safety**: Formula injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r` prefix escaping, preserving `@manara/ui` `escapeSafeCsv`) and RBAC `export` permission checks.
- **Secrets Hygiene**: Secrets stored encrypted at rest (`AES-256-GCM`) via `@momken/configuration` `SecretProvider`; never returned in API responses or written into `AuditLog.beforeJson/afterJson`.
- **Transport & Rate Limiting**: Helmet CSP/headers, strict CORS allowlist, per-IP and per-tenant Throttler rate limits, CSRF origin + custom header enforcement on cookie endpoints.
