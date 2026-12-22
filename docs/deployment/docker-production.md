# Production Docker Deployment

## 1. Configure Environment

Copy `.env.example` to `.env` and provide strong values for `POSTGRES_PASSWORD`, `DATABASE_URL`, `APP_URL`, and `JWT_ACCESS_SECRET` (set on your server environment, never committed to Git).

## 2. Launch Stack

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

The production Compose stack runs PostgreSQL, Redis (private internal network with persistent AOF storage), API, BullMQ worker, scheduler, and nginx. Redis is not published to the host; only application containers can reach it. The API, worker, and scheduler use the internal `redis:6379` service. Worker and scheduler are separate processes and restart independently.

## 3. Run Controlled Migrations & Seed

Execute Prisma Migrate once per release before routing traffic (never independently inside every API replica):

```bash
docker compose -f docker-compose.prod.yml exec api npx prisma migrate deploy --schema=packages/database/prisma/schema.prisma
docker compose -f docker-compose.prod.yml exec api npx tsx packages/database/src/seed.ts
```

## 4. First-Run Admin Claim

On first boot with zero users, call `POST /api/v1/auth/bootstrap-admin` (or sign in via the web login flow). This endpoint locks itself permanently once the initial `super_admin` is created.

## 5. Backups & Verification

```bash
./infrastructure/backups/backup.sh
./infrastructure/backups/verify-backup.sh ./backups/<file>.dump
```
