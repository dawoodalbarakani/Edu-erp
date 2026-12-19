import { createHash, randomUUID } from 'node:crypto';
import { escapeSafeCsv } from '@momken/shared';

export type MalwareScanStatus = 'pending_scan' | 'clean' | 'quarantined';

export interface ObjectStoragePutInput {
  key: string;
  mimeType: string;
  buffer: Uint8Array;
  metadata?: Record<string, string>;
}

export interface ObjectStoragePort {
  putObject(input: ObjectStoragePutInput): Promise<{ key: string; etag: string }>;
  getObject(key: string): Promise<Uint8Array | null>;
  deleteObject(key: string): Promise<void>;
  getSignedDownloadUrl(key: string, expiresInSeconds?: number): Promise<string>;
}

export interface S3StorageConfig {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle?: boolean;
}

export class InMemoryObjectStorageAdapter implements ObjectStoragePort {
  private readonly store = new Map<string, { buffer: Uint8Array; mimeType: string; etag: string }>();

  async putObject(input: ObjectStoragePutInput) {
    const etag = createHash('sha256').update(input.buffer).digest('hex').slice(0, 16);
    this.store.set(input.key, { buffer: input.buffer, mimeType: input.mimeType, etag });
    return { key: input.key, etag };
  }

  async getObject(key: string) {
    return this.store.get(key)?.buffer ?? null;
  }

  async deleteObject(key: string) {
    this.store.delete(key);
  }

  async getSignedDownloadUrl(key: string, expiresInSeconds = 300) {
    return `https://storage.local/${encodeURIComponent(key)}?expiresIn=${expiresInSeconds}`;
  }
}

export const DEFAULT_ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/csv',
]);

export const DEFAULT_ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.csv']);

export function sanitizeUploadFilename(rawName: string): string {
  const base = rawName.replace(/\\/g, '/').split('/').pop() || 'file.bin';
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^A-Za-z0-9._\-\u0600-\u06FF ]/g, '_')
    .replace(/^\.+/, '')
    .replace(/\s+/g, '_')
    .trim();
  return (cleaned || 'file.bin').slice(0, 120);
}

export function matchesMagicBytes(buf: Uint8Array, mimeType: string): boolean {
  if (mimeType === 'text/csv') return buf.length > 0;
  if (buf.length < 12) return false;
  if (mimeType === 'application/pdf') {
    return buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46;
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    const head = Buffer.from(buf.subarray(0, 4)).toString('ascii');
    const webp = Buffer.from(buf.subarray(8, 12)).toString('ascii');
    return head === 'RIFF' && webp === 'WEBP';
  }
  return false;
}

export function buildTenantStorageKey(tenantId: string, moduleCode: string, recordId: string, ext: string): string {
  const safeExt = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  return `tenants/${tenantId}/${moduleCode}/${recordId}/${randomUUID()}${safeExt}`;
}

export function validateBinaryUpload(input: {
  fileName: string;
  mimeType: string;
  buffer: Uint8Array;
  maxBytes?: number;
}): { cleanFileName: string; ext: string; sha256Hash: string } {
  const maxBytes = input.maxBytes ?? 10 * 1024 * 1024;
  const mime = input.mimeType.toLowerCase().trim();
  if (!DEFAULT_ALLOWED_MIME_TYPES.has(mime)) {
    throw new Error(`Unsupported MIME type "${mime}".`);
  }
  const cleanFileName = sanitizeUploadFilename(input.fileName);
  const dotIdx = cleanFileName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? cleanFileName.slice(dotIdx).toLowerCase() : '';
  if (!DEFAULT_ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported file extension "${ext}".`);
  }
  if (input.buffer.length === 0 || input.buffer.length > maxBytes) {
    throw new Error(`File size must be between 1 byte and ${maxBytes} bytes.`);
  }
  if (!matchesMagicBytes(input.buffer, mime)) {
    throw new Error('File magic bytes do not match declared MIME type.');
  }
  const sha256Hash = createHash('sha256').update(input.buffer).digest('hex');
  return { cleanFileName, ext, sha256Hash };
}

export interface CsvBatchValidationResult {
  headers: string[];
  totalRows: number;
  validRows: Array<Record<string, string>>;
  errors: Array<{ row: number; field: string; message: string }>;
}

export function validateCsvBatchImport(input: {
  csvText: string;
  requiredFields: string[];
  uniqueField?: string;
  existingKeys?: ReadonlySet<string>;
}): CsvBatchValidationResult {
  const lines = input.csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], totalRows: 0, validRows: [], errors: [] };

  const headers = lines[0].split(',').map((h) => h.trim());
  const errors: CsvBatchValidationResult['errors'] = [];
  const validRows: Array<Record<string, string>> = [];
  const seen = new Set<string>(input.existingKeys ?? []);

  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const rowObj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rowObj[h] = cols[idx] ?? '';
    });

    let rowValid = true;
    for (const req of input.requiredFields) {
      if (!rowObj[req]) {
        errors.push({ row: i + 1, field: req, message: `Missing required field "${req}".` });
        rowValid = false;
      }
    }
    for (const [k, v] of Object.entries(rowObj)) {
      if (/^[=+\-@\t\r]/.test(v)) {
        errors.push({ row: i + 1, field: k, message: 'Blocked formula injection prefix.' });
        rowValid = false;
      }
    }
    if (input.uniqueField && rowObj[input.uniqueField]) {
      const key = rowObj[input.uniqueField].toLowerCase();
      if (seen.has(key)) {
        errors.push({ row: i + 1, field: input.uniqueField, message: `Duplicate key "${rowObj[input.uniqueField]}".` });
        rowValid = false;
      } else {
        seen.add(key);
      }
    }
    if (rowValid) validRows.push(rowObj);
  }

  return { headers, totalRows: Math.max(0, lines.length - 1), validRows, errors };
}

export function serializeRowsToSafeCsv(headers: string[], rows: Array<Record<string, unknown>>): string {
  const head = headers.map((h) => escapeSafeCsv(h)).join(',');
  const body = rows.map((r) => headers.map((h) => escapeSafeCsv(r[h])).join(','));
  return `\uFEFF${[head, ...body].join('\n')}`;
}
