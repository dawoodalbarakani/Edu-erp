# Enterprise Core Framework Architecture (Momken ERP)

## 1. Architectural Vision
Momken ERP is a **reusable, metadata-driven Enterprise ERP Core Framework** packaged as a Clean Architecture **Modular Monolith**. Industry verticals (beginning with `modules/school` as the first reference application, followed by Hospital, LIS, Pharmacy, HR, Accounting, Inventory, Manufacturing, Insurance) install onto the Core strictly through declared **module manifests, contract ports, domain events, and metadata registries**.

### Non-Negotiable Dependency Rules
1. **Core never imports industry modules.** `@momken/kernel`, `@momken/identity`, `@momken/security`, `@momken/metadata`, `@momken/workflows`, `@momken/ui-platform`, etc. must have zero references to `school`, `student`, `grade`, `teacher`, or any vertical domain.
2. **Vertical modules depend only on Core contracts & SDK (`@momken/sdk`, `@momken/contracts`).** Cross-module communication uses typed service ports or transactional outbox domain events — never direct table joins across unrelated vertical internals without explicit extension models.
3. **Clean Architecture per package:**
   - `domain/`: Pure TypeScript entities, value objects, AST/domain rules, state machines, invariants (zero framework/DB imports).
   - `application/`: Use cases, command/query handlers, repository & event ports, DTO validation schemas (`zod`).
   - `infrastructure/`: Prisma repositories, Redis adapters, BullMQ publishers, S3 storage adapters.
   - `presentation/` (in `apps/api` and `apps/web`): NestJS REST controllers/guards and Next.js App Router/UI renderers.

## 2. Layered System Architecture
```
+-------------------------------------------------------------------------+
|                           PRESENTATION LAYER                            |
|  apps/web (Next.js App Router, React 19, Dynamic UI Engine, Studio)     |
|  apps/cli (Module scaffolding, metadata validation, seed/migration CLI) |
+------------------------------------+------------------------------------+
                                     | OpenAPI / Typed Client / Auth Cookies
+------------------------------------v------------------------------------+
|                             API GATEWAY / REST                          |
|  apps/api (NestJS: Auth/Tenant/Branch/RBAC/Record-Rule Guards, Swagger) |
+------------------------------------+------------------------------------+
                                     | Use Cases & Application Ports
+------------------------------------v------------------------------------+
|                         REUSABLE ERP CORE KERNEL                        |
|  Kernel Lifecycle & DI Registry  |  Identity, Tenants, Orgs, RBAC, RLS  |
|  Metadata Engine (Models/Fields) |  Safe AST Domains & Expressions      |
|  Workflows, Approvals, Outbox    |  Sequences, Config, Vars, Secrets    |
|  Documents, S3, Reporting, Print |  UI Document Engine & Page Builder   |
+------------------------------------+------------------------------------+
                                     | Contract-Driven Module Registry
+------------------------------------v------------------------------------+
|                        INSTALLABLE BUSINESS MODULES                     |
|  modules/base  | modules/party | modules/company | modules/school (Ref) |
|  Future: hospital | lis | pharmacy | accounting | hr | inventory        |
+------------------------------------+------------------------------------+
                                     | Transactional Outbox / Redis / S3
+------------------------------------v------------------------------------+
|                    DATA & ASYNC INFRASTRUCTURE                          |
|  PostgreSQL + Prisma ORM  |  Redis (Cache/BullMQ)  |  S3 Object Store   |
|  apps/worker (BullMQ jobs) |  apps/scheduler (Cron/Repeatable Jobs)     |
+-------------------------------------------------------------------------+
```

## 3. Hybrid Static + Dynamic Model Strategy
- **Static Core & Vertical Models**: High-volume transactional integrity tables (Ledger, Invoices, Auth Sessions, Outbox, Student Enrollments) are compiled Prisma models with strict SQL foreign keys, indexes, and ACID transactions.
- **Dynamic Metadata Extensions**: Every registered model (`ir_models`) supports dynamic custom fields (`ir_fields`), relations (`ir_relations`), validated views (`ir_views` / `ui_documents`), computed AST expressions (`ir_expressions`), and record rules (`ir_record_rules`) stored in PostgreSQL and evaluated safely without `eval()`, `Function()`, or raw SQL string interpolation.
