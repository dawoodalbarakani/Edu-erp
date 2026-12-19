# Manara Education ERP

Enterprise single-institution, multi-branch Education & School ERP platform built as a **pnpm + Turborepo** monorepo.

## Stack

- **Web (`apps/web`)**: React 19, Vite, TypeScript, React Router, TanStack Query, TanStack Table, React Hook Form, Zod, i18next (Arabic RTL / English LTR)
- **Design System (`packages/ui`)**: shadcn/ui primitives on Radix UI, Tailwind CSS v4, Lucide React, semantic CSS tokens, 4 theme presets, Light/Dark/System modes
- **API (`apps/api`)**: NestJS modular monolith (`/api/v1`), OpenAPI/Swagger (`/api/docs`), Argon2id passwords, JWT access tokens, SHA-256 rotated refresh tokens in HttpOnly cookies, RBAC + branch-scope guards
- **Database (`packages/database`)**: Prisma ORM + PostgreSQL 16 covering all 20 business modules (`Decimal(14,2)` monetary columns, audit trail, ACID transactions)
- **Async (`apps/worker`, `apps/scheduler`)**: Redis + BullMQ workers and Sun–Thu repeatable schedules
- **Shared Packages**: `@manara/domain`, `@manara/contracts`, `@manara/api-client`, `@manara/configuration`
- **Deployment (`infrastructure/`)**: Multi-stage Dockerfiles, Docker Compose (dev + prod), Nginx reverse proxy, automated SHA-256 PostgreSQL backup/restore/verify scripts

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

For production deployment with Nginx, Worker, Scheduler, PostgreSQL, and Redis, see `docs/deployment/docker-production.md`.

## Scripts

- `npm run dev` — Starts the React 19 + Vite web workspace on port 3000
- `npm run build` — Production build of `apps/web`
- `npm run test` — Runs domain unit tests (`packages/domain/src/domain.test.ts`)
- `npm run lint` — Runs ESLint across web and shared packages


## Database migrations

See [the database migration guide](docs/database/migrations.md) for fresh installations and for safely adopting migrations on an existing Prisma database.

See [outbox and worker operations](docs/operations/outbox-and-workers.md) for supported asynchronous dispatch, retries, and currently unconfigured processors.
