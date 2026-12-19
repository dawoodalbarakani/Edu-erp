# Deployment, Operations & Infrastructure Architecture

## 1. Deployment Modes
1. **On-Premises Self-Hosted (Docker Compose)**:
   - `nginx` (TLS edge + reverse proxy) -> `web` (Next.js standalone), `api` (NestJS), `worker` (BullMQ), `scheduler` (Cron), `postgres:16`, `redis:7`, `minio` (S3-compatible object storage).
   - Automated `pg_dump` backup, restore, and verification scripts (`infrastructure/backups/*.sh`).
2. **Cloud SaaS Multi-Tenant**:
   - Stateless horizontally scaled `web`, `api`, and `worker` containers; single-leader `scheduler` (Redis distributed lock via Redlock/BullMQ repeatable job IDs); managed PostgreSQL, managed Redis, S3/R2 object storage.

## 2. Operational Readiness Requirements
- **Health Probes**:
  - `/api/v1/health/live` (process up)
  - `/api/v1/health/ready` (verifies PostgreSQL `SELECT 1`, Redis `PING`, and S3 bucket head check)
- **Migration Discipline**:
  - Run `prisma migrate deploy` as a dedicated pre-deploy job/init step — never concurrent `migrate` inside API replicas.
- **Observability**:
  - Structured JSON logs with `correlationId`, `tenantId`, `userId`, `moduleCode`, `durationMs`.
  - Metrics endpoint / OpenTelemetry exporter hooks for HTTP latency, BullMQ queue depth, and Outbox lag.
