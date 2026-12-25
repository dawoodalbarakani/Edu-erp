# Deployment, Operations & Infrastructure Architecture

## 1. Minimal Production Deployment
The production Docker Compose stack intentionally contains four core services:
- **nginx (frontend)**: the frontend container builds and serves the static React/Vite app and reverse-proxies `/api/*` to the API. This is the only public-facing container and preserves the existing Coolify domain mapping.
- **api**: NestJS API. On startup it waits for healthy PostgreSQL and Redis containers, runs `prisma migrate deploy`, then starts the API process.
- **postgres**: PostgreSQL 16 (`postgres:16-alpine`) verified with `pg_isready` and backed by the persistent `manara_pgdata` volume.
- **redis**: Redis 7 (`redis:7-alpine`) verified with `redis-cli ping` and backed by the persistent `manara_redisdata` volume.

The production Compose file includes the API, web/Nginx, PostgreSQL, Redis, worker, and scheduler services. A minimal Coolify topology may omit worker/scheduler only when the corresponding asynchronous features are disabled; uploaded files use the API's persistent `manara_docs` volume.

## 2. Operational Readiness Requirements
- **Health probes**: `/health/live` is liveness; `/health/ready` requires PostgreSQL and fails closed when the database is missing or unreachable. The PostgreSQL probe is bounded to 2 seconds. Redis is optional only in non-production modes; a configured but unavailable Redis instance makes the API not-ready. Worker/scheduler Compose checks only verify PID 1 process liveness.
  - `/api/v1/health/live` checks that the API process is running.
  - `/api/v1/health/ready` verifies PostgreSQL (`SELECT 1`) and Redis (`PING`), returning HTTP `503` if either dependency is unavailable.
  - The frontend container health check verifies the web app can serve its entry page.
- **Migration discipline**:
  - The API runs `prisma migrate deploy` before listening. Use a single API replica for this deployment; if scaling horizontally, move migrations to a one-shot release job.
- **Backups**: `infrastructure/backups/backup.sh` writes a restrictive-permission custom-format dump, validates it with `pg_restore --list`, and emits a SHA-256 checksum. `verify-backup.sh` requires checksum and archive validation. `restore.sh` requires `RESTORE_TARGET` and `RESTORE_CONFIRMATION=RESTORE:<database>`, verifies the actual target database name, and validates the archive before destructive restore. Default local retention is 14 days; offsite replication, encryption, and restore rehearsals remain open.
  - Back up PostgreSQL with the existing `infrastructure/backups/*.sh` scripts.
  - Preserve the PostgreSQL volume when redeploying; never use `docker compose down -v` for routine deployments.


## Release Readiness Evidence

- CI run `51692258165` passed Compose validation, backup-script syntax validation, fresh PostgreSQL migrations and schema parity, 172 unit/integration tests, 34 browser E2E tests, and all four production container builds.
- This is build verification only. No production deployment, load test, restore rehearsal, or rollback rehearsal was performed.
- Prisma migrations are treated as forward-only in operations. Prefer a forward corrective migration; restore from backup only with explicit target confirmation and a rehearsed recovery procedure.
