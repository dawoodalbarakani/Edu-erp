# Manara Education ERP

Enterprise single-institution, multi-branch Education & School ERP platform built as a **pnpm + Turborepo** monorepo.

## Stack

- **Web (`apps/web`)**: React 19, Vite, TypeScript, React Router, TanStack Query, TanStack Table, React Hook Form, Zod, i18next (Arabic RTL / English LTR)
- **Design System (`packages/ui`)**: shadcn/ui primitives on Radix UI, Tailwind CSS v4, Lucide React, semantic CSS tokens, 4 theme presets, Light/Dark/System modes
- **API (`apps/api`)**: NestJS modular monolith (`/api/v1`), OpenAPI/Swagger (`/api/docs`), Argon2id passwords, JWT access tokens, SHA-256 rotated refresh tokens in HttpOnly cookies, RBAC + branch-scope guards
- **Database (`packages/database`)**: Prisma ORM + PostgreSQL 16 covering all 20 business modules (`Decimal(14,2)` monetary columns, audit trail, ACID transactions)
- **Optional async source**: `apps/worker` and `apps/scheduler` remain in the repository for future use but are not part of the minimal production deployment.
- **Shared Packages**: `@manara/domain`, `@manara/contracts`, `@manara/api-client`, `@manara/configuration`
- **Production deployment**: Three Docker Compose services only — frontend (Nginx static hosting plus `/api` reverse proxy), NestJS API, and PostgreSQL. PostgreSQL and uploaded documents use persistent volumes.

## Quick Start (On-Premise / Docker)

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm turbo:dev
```

For the minimal production deployment, see [Deployment and Operations](docs/deployment/01-deployment-and-operations.md). It does not deploy Redis, workers, schedulers, MinIO/S3, or a separate reverse-proxy container.

## Scripts

- `npm run dev` — Starts the React 19 + Vite web workspace on port 3000
- `npm run build` — Production build of `apps/web`
- `npm run test` — Runs domain unit tests (`packages/domain/src/domain.test.ts`)
- `npm run lint` — Runs ESLint across web and shared packages

## Database migrations

See [the database migration guide](docs/database/migrations.md) for fresh installations and for safely adopting migrations on an existing Prisma database.

See [outbox and worker operations](docs/operations/outbox-and-workers.md) for supported asynchronous dispatch, retries, and currently unconfigured processors.
