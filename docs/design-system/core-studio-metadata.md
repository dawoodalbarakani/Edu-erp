# Core Studio Metadata Editing

Core Studio separates immutable/base model definitions from tenant-owned custom metadata.

## Read models

- `GET /core/metadata/models` requires `settings.read`.
- Results are filtered to modules installed for the authenticated tenant.
- Persisted custom fields are merged into the registered base model definition.

## Create a custom field

- `POST /core/metadata/models/:code/fields` requires `settings.write`.
- The model must exist, support custom fields, be provisioned for the tenant, and belong to an installed module.
- Field identifiers must match the server's identifier policy and cannot collide with an existing field.
- The server owns validation and persistence. A browser-side registry or permission hint is never an authorization boundary.

## Update a persisted custom field

- `PATCH /core/metadata/models/:code/fields/:fieldName` requires `settings.write`.
- The model and field lookup are scoped through the authenticated tenant's `IrModel` and `IrField` records.
- Only rows with `isCustom = true` can be updated. Base fields are intentionally immutable through this endpoint.
- Supported patch properties: `labelEn`, `labelAr`, `required`, `searchable`, `min`, `max`, and `computedExpr`.
- Empty patches, unknown properties, invalid types, and `min > max` are rejected.
- The model's module must be installed for the tenant.
- The response returns the refreshed tenant model and request correlation identifier.

## Core Studio behavior

- In live mode, the inspector sends supported custom-field edits to the PATCH endpoint. A failed request is surfaced and must not be represented as a local or server success.
- Base-field edits remain local preview drafts until a separately governed base-metadata publishing mechanism exists.
- In offline preview mode, newly added fields remain local-only and the UI explicitly labels them as such.
- The API remains authoritative for tenant scope, module installation, and `settings.write` authorization.

## Operational requirements

- Keep metadata changes in the audit trail when the platform's metadata audit facility is enabled.
- Any future schema-affecting metadata capability must use reviewed migrations; this endpoint does not alter relational database schema.
- Do not expose computed expressions as executable JavaScript. Evaluation must continue through the platform's constrained expression engine.
