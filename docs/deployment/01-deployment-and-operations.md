# Deployment, Operations & Infrastructure Architecture

## 1. Minimal Production Deployment
The production Docker Compose stack intentionally contains four core services:
- **nginx (frontend)**: the frontend container builds and serves the static React/Vite app and reverse-proxies `/api/*` to the API. This is the only public-facing container and preserves the existing Coolify domain mapping.
- **api**: NestJS API. On startup it waits for healthy PostgreSQL and Redis containers, runs `prisma migrate deploy`, then starts the API process.
- **postgres**: PostgreSQL 16 (`postgres:16-alpine`) verified with `pg_isready` and backed by the persistent `manara_pgdata` volume.
- **redis**: Redis 7 (`redis:7-alpine`) verified with `redis-cli ping` and backed by the persistent `manara_redisdata` volume.

There is no separate reverse-proxy container. Background worker, scheduler, and MinIO/S3 containers are excluded from the minimal Coolify stack; uploaded files use the API's persistent `manara_docs` volume.

## 2. Operational Readiness Requirements
- **Health probes**:
  - `/api/v1/health/live` checks that the API process is running.
  - `/api/v1/health/ready` verifies PostgreSQL (`SELECT 1`) and Redis (`PING`), returning HTTP `503` if either dependency is unavailable.
  - The frontend container health check verifies the web app can serve its entry page.
- **Migration discipline**:
  - The API runs `prisma migrate deploy` before listening. Use a single API replica for this deployment; if scaling horizontally, move migrations to a one-shot release job.
- **Backups**:
  - Back up PostgreSQL with the existing `infrastructure/backups/*.sh` scripts.
  - Preserve the PostgreSQL volume when redeploying; never use `docker compose down -v` for routine deployments.
