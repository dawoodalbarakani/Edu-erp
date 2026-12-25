# Reliability and Release Operations

Updated: 2026-12-25

## Current verified posture

CI run `51692258165` passed production Compose validation, backup-script syntax checks, fresh PostgreSQL migration and Prisma schema parity, 172 unit/integration tests, 34 browser E2E tests, and builds of the API, web, worker, and scheduler production images.

This is build verification only. It is not a production deployment or a production-readiness certification.

## Health and readiness

| Endpoint / component | Contract | Failure behavior |
|---|---|---|
| `GET /health/live` | API process liveness | Fails when the API process cannot serve requests |
| `GET /health/ready` | Readiness for traffic | Requires PostgreSQL; returns not-ready when DB is unconfigured, down, or the probe exceeds 2 seconds |
| `GET /health` | Aggregated status | Reports degraded when PostgreSQL is unavailable or configured Redis is down |
| Redis | Optional only in non-production modes | When configured but unavailable, API readiness is false |
| Worker / scheduler Compose checks | PID 1 process liveness | Marks the container unhealthy if its main process exits |

The worker/scheduler check is intentionally only process liveness. It does not prove that a BullMQ consumer is making progress or that scheduled work is being dispatched. Add application-level heartbeats before relying on these checks for queue SLOs.

## Database backup and restore

### Backup

`infrastructure/backups/backup.sh`:

- Requires `DATABASE_URL`.
- Uses `umask 077` and a directory permission of 0700.
- Writes to a temporary file, validates the custom-format archive with `pg_restore --list`, and then publishes the dump.
- Writes a SHA-256 checksum beside the archive.
- Applies the configured retention period (default 14 days).

### Verification

`infrastructure/backups/verify-backup.sh <backup.dump>` requires the checksum file, verifies it with `sha256sum -c`, and validates the archive listing.

### Restore

`infrastructure/backups/restore.sh <backup.dump>` is destructive and requires all of the following:

1. `DATABASE_URL` for the intended target.
2. `RESTORE_TARGET` set to the exact database name.
3. `RESTORE_CONFIRMATION=RESTORE:<database-name>`.
4. A matching live database name from PostgreSQL.
5. A valid checksum file and archive listing.

The restore script uses `pg_restore --clean --if-exists`. Never run it against production without a separately approved recovery procedure.

### Recovery gaps

- Backups are not yet verified as encrypted or replicated off-host.
- No automated restore rehearsal against an isolated staging database has been completed.
- The 14-day local retention default is not a substitute for an organization-approved RPO/RTO policy.

## Deployment and rollback

- CI validates Compose and builds all four production images.
- No production deployment was performed in this journey.
- No load test, production smoke test, rollback rehearsal, or recovery-time measurement was performed.
- Prisma migrations are treated as forward-only. Prefer a corrective forward migration over attempting to reverse a deployed migration.
- Reverting an application image is safe only when the previous application version remains compatible with the current database schema.
- Database restore is a last-resort recovery action and requires explicit target confirmation.

## Release checklist

Before a production release:

- [ ] Confirm production `DATABASE_URL` and `REDIS_URL` are configured and reachable.
- [ ] Verify a recent backup and its checksum; confirm the archive can be listed.
- [ ] Review pending Prisma migrations and their backward-compatibility impact.
- [ ] Require all CI gates and all four production image builds to pass.
- [ ] Deploy one API replica during migrations unless the deployment design explicitly serializes migration execution.
- [ ] Confirm `/health/ready` is healthy before routing traffic.
- [ ] Confirm worker/scheduler processes are alive and inspect queue depth/failed jobs.
- [ ] Monitor API, database, Redis, worker, and scheduler logs after release.
- [ ] Record the deployed image digests and migration version.

Before declaring recovery readiness:

- [ ] Run a restore rehearsal on an isolated staging database.
- [ ] Measure actual restore duration and data-loss window.
- [ ] Test application-image rollback against the migrated schema.
- [ ] Define and approve RPO, RTO, alert thresholds, and escalation ownership.

## Open reliability work

Tracked in `docs/TECH-DEBT.md`:

- Offsite backup replication and encryption.
- Scheduled restore rehearsal and measured RPO/RTO.
- Worker/scheduler application-level heartbeat and queue readiness.
- Load testing, SLO/alerting, and rollback rehearsal.
