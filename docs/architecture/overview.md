# Edu-ERP Architecture

## Product boundary

Edu-ERP is a single-institution education ERP with multiple branches. Branches share one organization identity and common master data while access to operational records is scoped by permissions and branch assignments. The initial release is not a multi-tenant SaaS platform.

## Architecture

- Monorepo: pnpm workspaces.
- Web: Next.js 15/16 and React 19 with Server Components where appropriate.
- API: NestJS modular monolith using TypeScript.
- Persistence: PostgreSQL through Prisma.
- Cache and background work: Redis and BullMQ.
- API contract: REST with OpenAPI/Swagger.
- Validation: class-validator at Nest transport boundaries; Zod may be used for shared frontend contracts.
- Deployment: Docker Compose for on-premise and production environments, with Nginx as the reverse proxy.

Keep module boundaries explicit. Do not split services into microservices unless an independently deployable operational need is demonstrated.

## Initial workspace layout

- `apps/api`: NestJS HTTP API.
- `apps/web`: Next.js 15/16 + React 19 presentation application (App Router, components, hooks, assets and frontend libraries).
- `packages/database`: Prisma schema and generated database client.
- `packages/contracts`: shared API request/response contracts and public types (next phase).
- `packages/config`: shared TypeScript, lint and environment configuration (next phase).
- `docs`: architecture, decisions and operational guidance.

## Clean Architecture dependency rules

- Presentation: Next.js routes/components and NestJS controllers/DTO mapping; no direct database access.
- Application: use cases, orchestration, authorization checks and transaction boundaries; depends on domain and declared ports.
- Domain: entities, value objects, domain policies and pure calculations; no NestJS, Prisma, HTTP or UI dependencies.
- Infrastructure: Prisma repositories, Redis/BullMQ adapters, external integrations and persistence implementations; implements application ports.
- Shared contracts contain transport-safe DTO schemas/types only; they must not become a dumping ground for domain logic.
- Allowed dependency direction: Presentation → Application → Domain. Infrastructure → Application/Domain interfaces. Domain must never import outward layers.
- Keep the API a modular monolith. Each business module owns its internal layers and exports only an explicit public application API.

## Business modules

1. Core administration and organization setup
2. Branches and facilities
3. Admissions and enrollment
4. Students and guardians
5. Academics, curriculum, classes and timetable
6. Attendance
7. Examinations, grading and transcripts
8. Finance and accounting
9. Human resources and payroll
10. Library
11. Transportation
12. Inventory and procurement
13. Communication and notifications
14. Teacher, parent and student portals
15. Reports and analytics
16. System settings, localization and audit

Each module owns its application use cases and persistence access. Cross-module calls use explicit application interfaces rather than importing internal implementation details.

## Identity and access model

- Usernames are unique within the organization; email is not required for login.
- Passwords are stored only as adaptive password hashes. Plaintext passwords are never stored or logged.
- Roles are organization-scoped and can be customized.
- Permissions are action-oriented and assigned to roles.
- User-to-branch assignments constrain branch-scoped operations.
- The API is the authorization enforcement point; hiding UI elements is not security.
- Refresh tokens are stored as hashes and can be revoked.
- Sensitive authentication and authorization events are written to the audit log.

## Data and transaction rules

- PostgreSQL is the source of truth.
- Financial posting and other multi-record state transitions must execute in database transactions.
- Tenant-style organization scoping is retained in the schema for clear ownership, but the first product deployment provisions one organization.
- Branch scope must be applied in repository queries and rechecked in authorization policies.
- Migrations are reviewed and versioned; production data is never reset by deployment scripts.

## Delivery sequence

1. Workspace and runtime foundation.
2. Database module, migrations, configuration and health checks.
3. Authentication, username/password sessions and RBAC.
4. Organization and branch administration.
5. Student/admissions vertical slice.
6. Academics, attendance and assessment.
7. Finance, HR and operational modules.
8. Portals, reports, hardening and deployment automation.

## Migration principle

The existing UI, bilingual copy, theme presets, sample data and useful domain calculations are reference assets. Move them incrementally into the new workspace after parity checks. Firebase-backed operations are replaced by API use cases and PostgreSQL transactions; mock/seed records are retained as fixtures, not treated as production data.
