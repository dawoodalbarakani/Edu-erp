# Module SDK & Developer CLI (`@momken/sdk` & `apps/cli`)

## 1. Module SDK (`@momken/sdk`)
Provides vertical teams (School, Hospital, HR, Accounting, Inventory) with clean, stable contracts without importing internal Core infrastructure:
- `defineErpModule(manifest)`: Validates module metadata, semantic version, permission naming (`<module>.<entity>.<action>`), and dependency declarations at build/boot time.
- `registerModelHook(modelCode, event, handler)`: Strongly typed `beforeCreate`, `afterTransition`, `beforeValidate` extension hooks.
- `defineUiDocument(schema)`: Typed builder validating `UIDocument` schemas with Zod before publishing.
- `@momken/testing`: In-memory repositories, fake Outbox/Clock/Sequence providers, and tenant context test harnesses for `node:test` / Vitest / Supertest.

## 2. Momken CLI (`apps/cli`)
Replaces manual boilerplate scripts with a single operational CLI (`pnpm momken <command>`):
- `momken module create <name>` — scaffolds a Clean Architecture vertical module (`domain/`, `application/`, `infrastructure/`, `manifest.ts`, `module.test.ts`).
- `momken module validate` — runs dependency graph cycle detection, permission naming checks, and UI document schema validation.
- `momken tenant bootstrap` — creates initial tenant, organization, system roles, sequences, and first `super_admin`.
- `momken db migrate` / `momken db seed --module=school` — runs Prisma migrations and idempotent Core + vertical seeds.
- `momken doctor` — checks PostgreSQL, Redis, S3 connectivity, env vars, and pending outbox backlog.
