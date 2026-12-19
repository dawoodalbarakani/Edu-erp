# Documents, Object Storage, Reporting & Printing

## 1. Unified Document & Attachment Service (`@momken/documents`)
- **Current Gap**: `AdmissionsController` writes uploaded binaries to local container disk (`UPLOAD_ROOT`), `Document`/`Attachment` models exist separately from `AdmissionDocument` and `StudentDocument`, and `BatchIoJob` lacks streaming worker execution.
- **Target**:
  - S3-compatible `ObjectStoragePort` (MinIO in Docker dev/on-prem, S3/R2/GCS-S3 in cloud) using tenant-prefixed keys (`tenants/{tenantId}/{module}/{entityId}/{uuid}.{ext}`).
  - Unified `Document` + `Attachment` linking any `modelCode + recordId`, retaining magic-byte inspection, SHA-256 checksums, versioning, and async malware-scan status (`pending_scan -> clean | quarantined`).
  - Browser preview adapter (PDF viewer, image lightbox) via short-lived signed URLs.

## 2. Reporting & Printing Engine (`@momken/reporting`)
- **Declarative Datasets**: Report definitions declare source `modelCode`, safe `DomainNode` filters, groupings, aggregations, and allowed export formats (`CSV`, `JSON`, `XLSX`, `PDF`).
- **Print Studio & Server-Side PDFs**:
  - `PrintTemplateDef` (A4, Letter, CR80 ID card, RTL/LTR headers, QR verification payload, watermarks) shared between client print preview and `apps/worker` headless PDF generation (`pdf.generate` BullMQ job).
