# Database Architecture & Multi-Tenancy

## 1. Current Gap
- `packages/database/prisma/schema.prisma` models a single `Organization -> Branch` hierarchy with no `Tenant` boundary, no `tenantId` discriminator on transactional tables, and mixes Core infrastructure with ~40 school models in one file.
- `database/schema.sql` (406 lines) duplicates an earlier subset of tables out of sync with `schema.prisma` (1,657 lines).

## 2. Target Multi-Tenant Strategy
- **Default SaaS & On-Prem Mode**: Shared database + shared schema with mandatory `tenantId` (plus optional `organizationId` / `branchId`) enforced via **Prisma Client Extension** + **PostgreSQL Row-Level Security (RLS)** (`SET LOCAL app.current_tenant_id = ...`).
- **Enterprise Isolation Mode**: Optional **dedicated schema or dedicated database** per high-compliance tenant resolved by `TenantConnectionResolver` from `tenant.isolationMode` (`shared_rls | dedicated_schema | dedicated_db`).

### Core Tenancy Tables
- `Tenant` (`id`, `slug`, `nameEn`, `nameAr`, `isolationMode`, `plan`, `status`, `createdAt`)
- `TenantMembership` (`tenantId`, `userId`, `roleId`, `branchScope[]`, `isDefault`, `status`) — cleanly separates global user identity (`User`) from tenant membership & roles.
- `TenantModuleInstallation` (`tenantId`, `moduleCode`, `version`, `status`, `installedAt`, `configJson`).
- `OutboxEvent` (`id`, `tenantId`, `aggregateType`, `aggregateId`, `eventType`, `payloadJson`, `status`, `attempts`, `nextRunAt`, `createdAt`).

## 3. Schema Governance
- Deprecate standalone `database/schema.sql` drift; make Prisma (`packages/database/prisma/schema.prisma` or Prisma `prismaSchemaFolder` split into `core.prisma`, `metadata.prisma`, `school.prisma`) the single source of truth.
- All schema changes flow strictly via `prisma migrate deploy` in CI/CD and release init-containers (never `db push` in production).
