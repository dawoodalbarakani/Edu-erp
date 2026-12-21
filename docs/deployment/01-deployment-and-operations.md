# Deployment, Operations & Infrastructure Architecture

## 1. Minimal Production Deployment
The production Docker Compose stack intentionally contains exactly three services:
- **web**: static React/Vite frontend served by Nginx; the same container reverse-proxies `/api/*` to the API.
- **api**: NestJS API. On startup it waits for PostgreSQL, runs `prisma migrate deploy`, then starts the API process.
- **postgres**: PostgreSQL 16 with the persistent `manara_pgdata` volume.

Redis, BullMQ workers, schedulers, MinIO/S3, and a separate Nginx container are not required or deployed. Uploaded files continue to use the API's persistent `manara_docs` volume.

## 2. Operational Readiness Requirements
- **Health probes**:
  - `/api/v1/health/live` checks that the API process is running.
  - `/api/v1/health/ready` verifies PostgreSQL with `SELECT 1`.
  - The web container health check verifies the frontend can serve its entry page.
- **Migration discipline**:
  - The API runs `prisma migrate deploy` before listening. Use a single API replica for this deployment; if scaling horizontally, move migrations to a one-shot release job.
- **Backups**:
  - Back up PostgreSQL with the existing `infrastructure/backups/*.sh` scripts.
  - Preserve the PostgreSQL volume when redeploying; never use `docker compose down -v` for routine deployments.
