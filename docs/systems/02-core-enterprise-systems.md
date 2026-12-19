# Core Enterprise Systems Specification

This document maps the required Core Kernel subsystems against the verified `/app/applet` baseline and defines the target architecture for each.

| Subsystem | Current `/app/applet` State | Target Core Capability |
| --- | --- | --- |
| **Sequences** | `SequenceRule` + `allocateNextSequence()` (`{PREFIX}`, `{BRANCH}`, `{YYYY}`, `{YY}`, `{MM}`, `{SEQ:n}`) in `@manara/core`. Prisma `Sequence` exists. | Tenant + branch atomic PostgreSQL transaction / `UPDATE ... RETURNING` sequence counter (`no race conditions`), gapless fiscal mode option, preview API, per-model auto-assignment hook. |
| **Configuration** | `Configuration` model (`organizationId`, `key`, `valueJson`) + in-memory `GlobalConfigEntry`. | Typed Zod-validated config registry scoped at `platform -> tenant -> organization -> branch`, cached in Redis with version invalidation. |
| **Global Variables** | `GlobalVariable` Prisma model + `buildVariablesMap()` / `interpolateTemplateVars()`. | Scoped runtime variables (`tenant` / `org` / `branch` / `fiscal_year`), read-only system variables vs editable tenant variables. |
| **Secrets Management** | Missing (`env` vars only). | `SecretRef` metadata table (never stores plaintext secrets in audit/UI); AES-256-GCM envelope encryption using master KEK or external KMS/Vault adapter, masked UI, rotation tracking. |
| **Localization & Languages** | `i18n.ts` dictionary + `LocalizationOverride` Prisma model + AR/EN RTL toggle. | Namespace-scoped i18n bundles per module, DB tenant overrides, pluralization, Hijri/Gregorian calendar formatting, `Accept-Language` + user preference resolution, RTL/LTR layout tokens. |
| **Messages System** | `SystemMessage` model (`info/success/warning/error`) in `@manara/core`. | Centralized bilingual error/toast/banner catalog mapped to canonical API error codes (`ERR_RBAC_DENIED`, `ERR_WORKFLOW_BLOCKED`, etc.) with tenant override support. |
| **Navigation & Actions** | `NavigationItem` tree + `SystemAction` registry (`toolbar/row/bulk`). | Permission + module + feature-flag + domain-expression filtered menus and actions; command palette integration (`Cmd/Ctrl+K`). |
| **Messaging & Notifications** | `Announcement`, `NotificationTemplate`, `NotificationRule`, `Notification` (separate models). | Unified `MessageThread` + `ThreadMessage` + `Follower` (chatter attached to any `modelName + recordId`), plus BullMQ multi-channel `NotificationDispatcher` (in-app, email SMTP, SMS/webhook). |
| **Audit & Logging** | `AuditLog` + `SystemLog` models + `CorrelationIdMiddleware`. | Append-only hash-chained/immutable audit log with field-level JSON diffs (`beforeJson`/`afterJson`), IP/UA/tenant/correlation context, structured JSON pino/Nest logger, retention policies. |
| **Search Engine** | Ad-hoc `contains` queries in controllers. | Unified `SearchIndex` / PostgreSQL `tsvector` + trigram search across registered searchable models obeying RBAC + record rules. |
| **Dashboards** | Static `DashboardView` KPIs. | Metadata-driven `DashboardDefinition` composed of KPI, Chart, List, and Alert widgets sourced from declarative datasets. |
