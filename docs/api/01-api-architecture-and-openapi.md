# API Architecture & OpenAPI Specification

## 1. REST & OpenAPI Standards (`apps/api`)
- **Prefix & Versioning**: `/api/v1/*` with URI versioning, global `ValidationPipe` (`whitelist: true, forbidNonWhitelisted: true, transform: true`), and canonical error envelope (`ApiErrorResponse` with `correlationId`).
- **OpenAPI / Swagger**: Published at `/api/docs` and exported as build artifact `openapi.json` for automated client type generation.
- **Idempotency**: Mutating financial, sequence, and batch endpoints accept `Idempotency-Key` header backed by Redis/PostgreSQL `IdempotencyRecord` (24h TTL).

## 2. Core Kernel vs Vertical API Surface
| Route Group | Owner | Responsibility |
| --- | --- | --- |
| `/api/v1/health` | Core | Liveness/readiness (`postgres`, `redis`, `s3`, `outbox`) |
| `/api/v1/auth/*` | Identity | Login, refresh rotation, logout, MFA, API keys, tenant switch |
| `/api/v1/tenants/*` | Identity | Tenant onboarding, orgs, branches, memberships |
| `/api/v1/core/modules/*` | Kernel | Install, enable, disable, upgrade, dependency graph |
| `/api/v1/core/metadata/*` | Metadata | `IrModel`, `IrField`, `IrRelation`, `DomainNode` validation |
| `/api/v1/core/ui-documents/*` | UI Platform | Draft, validate, preview, approve, publish, rollback UI schemas |
| `/api/v1/core/workflows/*` | Workflows | Transitions, multi-stage approvals, automation rules, DLQ |
| `/api/v1/core/documents/*` | Documents | S3 upload init/complete, download URLs, attachments |
| `/api/v1/core/records/:model` | Metadata Data API | Generic metadata-driven CRUD/search/export guarded by RBAC + Record Rules + Field ACL |
| `/api/v1/school/*` | `modules/school` | Admissions, SIS 360, Academics, School Finance, HR/Operations |
