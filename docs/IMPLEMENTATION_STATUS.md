# Implementation Status

| Layer | Status | Notes |
| --- | --- | --- |
| pnpm + Turborepo Monorepo | Complete | `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json` |
| Shared Packages | Complete | `@manara/domain`, `@manara/ui`, `@manara/contracts`, `@manara/api-client`, `@manara/configuration` |
| Prisma Schema (20 Modules) | Complete | `packages/database/prisma/schema.prisma` + deterministic K-12/SAR/Sun–Thu seed (`2` branches) |
| NestJS API (`/api/v1` + Swagger) | Complete | Argon2id + JWT rotation + HttpOnly refresh cookies + RBAC/branch guards + all 20 module controllers |
| Worker & Scheduler (BullMQ) | Complete | Retry/backoff, graceful shutdown, Sun–Thu alert schedules |
| React 19 + Vite Web App | Complete | 14 bilingual RTL/LTR modules, printable invoices/report cards/payslips, timetable conflict checks, live RBAC switcher, automated alerts, backup export |
| Docker + Nginx + Backups | Complete | Dev & prod compose, non-root Dockerfiles, Nginx reverse proxy, `backup.sh`/`restore.sh`/`verify-backup.sh` |
| Preview Runtime Note | Local Mode | Preview sandbox has no live Postgres/Redis daemon; live API execution runs via Docker Compose on your server |
