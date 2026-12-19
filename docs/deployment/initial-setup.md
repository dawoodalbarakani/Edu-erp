# Production first-time setup

This guide creates the first organization, main branch, and administrator. It is a one-time operation.

## 1. Prepare the host

Copy `.env.production.example` to `.env`. Set unique values for the PostgreSQL password and JWT secret. Keep `AUTH_ORGANIZATION_ID` empty for the first boot. Do not commit `.env`.

Build and start the stack:

```sh
docker compose -f docker-compose.production.yml up -d --build
```

The API container applies committed Prisma migrations before starting NestJS. Check:

```sh
docker compose -f docker-compose.production.yml logs -f api
```

## 2. Create the first administrator

Run the bootstrap script inside the running API container. Supply the organization and account values interactively through environment variables; never put real credentials in a committed file.

```sh
docker compose -f docker-compose.production.yml exec \
  -e INITIAL_ORG_NAME='Your Institution Name' \
  -e INITIAL_ORG_CODE='YOUR-SCHOOL' \
  -e INITIAL_ADMIN_USERNAME='admin' \
  -e INITIAL_ADMIN_PASSWORD='use-a-unique-password-of-at-least-14-characters' \
  -e INITIAL_ADMIN_DISPLAY_NAME='System Administrator' \
  api pnpm --filter @edu-erp/api db:bootstrap
```

Use a password manager to generate the password. The script hashes it with Argon2id and refuses to run if an organization already exists. It creates the organization, main branch, system administrator role, wildcard permission, administrator account, branch access, and an audit entry in one database transaction.

The command prints the new organization ID. Copy that UUID into `AUTH_ORGANIZATION_ID` in the host's `.env`, then restart the API:

```sh
docker compose -f docker-compose.production.yml up -d --force-recreate api
```

Remove any temporary bootstrap variables from your shell history and deployment environment after setup. Never run the bootstrap command again against a populated database.

## 3. Verify

- Open `/api/v1/health` through the configured host.
- Sign in using the administrator username and password.
- Confirm the administrator is assigned to the main branch.
- Keep database backups and protect the host's `.env` file.

The current API records `mustChangePassword` on the initial account. The user-facing password-change flow is part of the next authentication UI/API increment; until that flow is deployed, use a unique strong initial password and rotate it through a controlled maintenance procedure.
