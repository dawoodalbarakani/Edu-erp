# Deployment, Operations & Infrastructure Architecture

## 1. Minimal Production Deployment
The production Docker Compose stack intentionally contains exactly three services:
- **nginx (frontend)**: the frontend container builds and serves the static React/Vite app and reverse-proxies `/api/*` to the API. This is the only public-facing container and preserves the existing Coolify domain mapping.
- **api**: NestJS API. On startup it waits for PostgreSQL, runs `prisma migrate deploy`, then starts the API process.
- **postgres**: PostgreSQL 16 with the persistent `manara_pgdata` volume.

There is no separate reverse-proxy container. Redis, BullMQ workers, schedulers, MinIO/S3, and their runtime containers are not deployed. Uploaded files continue to use the API's persistent `manara_docs` volume.

## 2. Operational Readiness Requirements
- **Health probes**:
  - `/api/v1/health/live` checks that the API process is running.
  - `/api/v1/health/ready` verifies PostgreSQL with `SELECT 1`.
  - The frontend container health check verifies the web app can serve its entry page.
- **Migration discipline**:
  - The API runs `prisma migrate deploy` before listening. Use a single API replica for this deployment; if scaling horizontally, move migrations to a one-shot release job.
- **Backups**:
  - Back up PostgreSQL with the existing `infrastructure/backups/*.sh` scripts.
  - Preserve the PostgreSQL volume when redeploying; never use `docker compose down -v` for routine deployments.
