# Attachments & Documents — implementation gap review

Date: 2026-12-23

## Current state verified on `feat/enterprise-design-system-foundations`

- `packages/database/prisma/schema.prisma` defines `Document`, `Attachment`, and `StudentDocument` models. `StudentDocument` has a required `storageKey` and optional `sha256Hash`.
- `apps/api/src/modules/sis/sis.controller.ts` exposes student-document list/create/verify/delete endpoints, but the create endpoint accepts document metadata and does not receive or persist binary content.
- `apps/web/src/modules/sis/components/documents-page.tsx` validates a selected file in the browser, then records metadata through the SIS store. It does not transfer the selected file bytes. It also currently submits `mimeType: 'application/pdf'` regardless of the selected file type.
- `apps/api/src/modules/admissions.controller.ts` contains a separate local-filesystem upload/download implementation with binary validation, tenant storage keys, and SHA-256 hashing. This is not yet a unified document service.
- `docs/modules/01-documents-reporting-printing.md` already identifies the gap between admission/student document records and the unified Document/Attachment models.

## Decision

Do not label the current SIS metadata operation as a completed binary upload, and do not add a second isolated storage implementation to SIS.

## Required implementation sequence

1. Extract/reuse the existing binary validation, tenant-key generation, and confined storage operations behind a shared document service.
2. Add authenticated, permission-checked upload-init/complete and download endpoints for student documents, enforcing tenant and branch scope.
3. Persist the actual MIME type, byte size, storage key, and SHA-256 digest atomically with the metadata/audit event.
4. Add file download/preview through authorized short-lived URLs or authenticated streaming; never expose raw storage keys.
5. Add integration tests for valid files, spoofed MIME/extensions, oversized/empty files, path traversal, unauthorized branch access, missing files, and cleanup on transaction failure.
6. Add malware-scan status and object-storage abstraction before claiming production-grade attachment security.

No Prisma schema change or production data mutation was made in this review.
