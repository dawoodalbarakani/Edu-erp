# Edu-ERP

Multi-branch education ERP for a single institution, with Arabic RTL and English LTR support.

## Technology

- Next.js 15/16 and React 19
- NestJS modular monolith API
- Prisma and PostgreSQL
- Redis and BullMQ
- pnpm workspaces
- Docker Compose and Nginx for on-premise deployment

## Repository migration

The current Next.js application is retained at the repository root during the migration. The new API and database workspace foundations are being introduced under `apps/api` and `packages/database`. The UI will move to `apps/web` in a later, reviewable migration step so existing design and behavior can be preserved.

See [Architecture Overview](docs/architecture/overview.md).

## Local infrastructure

1. Copy `.env.development.example` to `.env` and replace the development password.
2. Start infrastructure with `docker compose up -d postgres redis`.
3. Install workspace dependencies with `pnpm install`.
4. Generate Prisma Client with `pnpm --filter @edu-erp/database prisma:generate`.
5. Start the API with `pnpm --filter @edu-erp/api start:dev`.

The API health endpoint is `GET /api/v1/health`.
