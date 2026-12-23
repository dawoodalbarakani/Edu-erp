# Manara AI School Intelligence

The executive dashboard includes a tenant- and branch-scoped school intelligence panel backed by `GET /api/v1/ai/school-insights`.

## What it analyzes

- Active student count.
- Attendance status aggregates for the most recent 30 days.
- Outstanding student invoice balance and overdue invoice count.

The endpoint requires a valid session and the `reports.read` permission. It scopes every query to the authenticated tenant and the user's assigned branches; an `X-Branch-Id` header can narrow the view to one authorized branch.

## AI provider configuration

The feature works without an external AI account using transparent, deterministic rules. To enable generated narrative insights, configure these environment variables for the API service:

- `AI_API_KEY`: provider API key, stored only in the deployment secret store.
- `AI_BASE_URL`: optional OpenAI-compatible Chat Completions endpoint. Defaults to `https://api.openai.com/v1/chat/completions`.
- `AI_MODEL`: optional model identifier. Defaults to `gpt-4o-mini`.

Only aggregate operational metrics are sent to the configured provider. Student names, identifiers, contact details, medical notes, counselor notes, and individual academic records are not included. Provider failures, invalid responses, or timeouts fall back to local rules. The endpoint never makes student-level decisions or changes ERP records.

## Production controls

- Set secrets in Coolify's environment/secrets configuration; never commit provider credentials.
- Review the provider's data-retention and processing terms before enabling it for a tenant.
- Monitor API latency, provider errors, token usage, and spend before enabling wider access.
- Keep recommendations advisory and require an authorized human to approve operational actions.
