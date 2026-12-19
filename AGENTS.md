# AGENTS.md — Momken Enterprise ERP Core Framework

## Core Architecture & Engine Guidelines for AI Agents

Welcome to the **Momken ERP** codebase. This repository houses a production-grade, extensible, metadata-driven Enterprise ERP Core Framework supporting multiple independent business verticals (with School ERP as Reference Application 1 and Inventory ERP as Reference Application 2).

---

### 1. Architectural Principles
1. **Modular Monolith First**: Independent installable modules (`base`, `party`, `school`, `inventory`, etc.) mounted onto the core runtime kernel (`packages/kernel`).
2. **Zero Core Coupling**: Core systems provide generic enterprise infrastructure (`packages/metadata`, `packages/identity`, `packages/security`, `packages/workflows`, `packages/audit`) without embedding industry-specific business logic.
3. **Clean Architecture**: Strict separation of concerns across packages (`domain`, `core`, `infrastructure`, `ui-platform`).
4. **Metadata-Driven UI & Models**: Dynamic fields, computed expressions, and UI documents validated via Zod and rendered through whitelist components.
5. **Strict TypeScript & Zod Validation**: All data contracts, AST domain rules, and UI schemas are strictly typed.

---

### 2. Technology Stack
- **Frontend**: Next.js 15/16 App Router, React 19, TypeScript, Tailwind CSS, Radix UI primitives, shadcn/ui.
- **Backend**: NestJS 11, Node.js, TypeScript, REST API, BullMQ workers.
- **Database**: PostgreSQL with Prisma ORM and automated seeders.
- **Testing**: Node built-in test runner (`node:test`, `node:assert/strict`) executed via `npx --yes tsx --test`.

---

### 3. Key Development Commands
- Typecheck: `npm run typecheck`
- Linting: `npm run lint`
- Build: `npm run build`
- Unit Tests: `npx --yes tsx --test packages/**/*.test.ts modules/**/*.test.ts`
- CLI Verification: `npx tsx apps/cli/src/main.ts doctor && npx tsx apps/cli/src/main.ts module validate`
