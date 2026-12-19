# Database migration and tenant bootstrap

The Prisma schema is the source of truth for the API database. The legacy SQL files under `database/` predate the Prisma application schema and are not a substitute for Prisma migrations.

## Fresh database

1. Set `DATABASE_URL` to an empty PostgreSQL 16 database.
2. Apply all migrations:
   ```bash
   pnpm --filter @manara/database db:migrate
   ```
3. Seed the default tenant, organization, module catalog, roles, and demo data:
   ```bash
   pnpm --filter @manara/database db:seed
   ```
4. Generate the Prisma client after schema changes:
   ```bash
   pnpm --filter @manara/database db:generate
   ```

The first migration creates the pre-tenant Prisma baseline. The next migration adds tenant identity, membership, tenant-owned metadata, UI documents, secrets, dynamic records, outbox events, and tenant ownership for existing organizations and guardians.

## Existing database created from the pre-tenant Prisma schema

Before adopting migrations on an existing database, take a verified backup and confirm its tables/columns match `schema.baseline.prisma`.

Do **not** run the baseline migration against an existing database; it would try to create tables that already exist. Instead, mark only the baseline migration as already applied, then deploy the additive tenant migration:

```bash
pnpm --filter @manara/database db:baseline:resolve
pnpm --filter @manara/database db:migrate
```

Only use `db:baseline:resolve` when the database is already at the exact pre-tenant Prisma schema. It does not modify database data; it records migration history. If the database was created from the legacy snake_case `database/schema.sql`, stop and plan a separate data migration—do not mark the Prisma baseline as applied.

## Production secrets

Production API startup fails closed unless both `JWT_ACCESS_SECRET` and `SECRETS_MASTER_KEY` are configured with at least 32 characters. Use independently generated random values, keep them in the deployment secret manager, and never commit them.
