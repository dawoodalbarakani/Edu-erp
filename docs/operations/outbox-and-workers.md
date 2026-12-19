# Transactional outbox and worker operations

The API writes outbox events in PostgreSQL. The scheduler periodically enqueues a sweep job, and the worker claims due events with a short processing lease before dispatching them to the job queue.

## Supported dispatch

- `notification.dispatch`: validates that the recipient is an active member of the event tenant, then upserts a tenant-owned in-app notification using the outbox event ID as an idempotency key.
- Failed notification jobs mark their originating outbox event as failed after the queue's retry budget is exhausted. An authorized operator can use the existing outbox retry action to return the event to the pending queue.

## Retry and recovery

- The sweep processes up to 100 due events per pass.
- A claim moves the event to `processing` and sets a five-minute lease. Expired processing leases are eligible for recovery after a worker restart.
- Dispatch failures use capped exponential retry delays; after eight relay attempts the event is marked failed.
- Queue jobs use deterministic IDs so a relay retry cannot create duplicate dispatch jobs.
- Outbox status is tenant-scoped in the API. The worker is a trusted system process and includes the event tenant ID in every dispatch.

## Deliberately not marked complete

Document scanning returns `pending_scan` until an antivirus scanner is configured; a file hash alone is not treated as a malware scan. PDF generation, bulk import, approval SLA escalation, and scheduled fee/attendance alert processors are not configured yet. Their jobs are not reported as successfully processed.

## Runtime

The worker requires `REDIS_URL` and a valid `DATABASE_URL`. Monitor worker failure logs and failed outbox events; do not manually edit event tenant IDs or payloads in production.
