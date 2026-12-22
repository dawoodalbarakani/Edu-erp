import { createHash } from 'node:crypto';

export interface AuditFieldDiff {
  field: string;
  before: string;
  after: string;
  kind: 'added' | 'changed' | 'removed';
}

export interface ImmutableAuditEntry {
  id: string;
  tenantId: string;
  branchId: string;
  actorUserId: string;
  actorRole: string;
  action: string;
  moduleCode: string;
  modelCode: string;
  recordId: string;
  correlationId: string;
  beforeJson: Record<string, unknown>;
  afterJson: Record<string, unknown>;
  prevHash: string;
  entryHash: string;
  createdAt: string;
}

export interface StructuredSystemLog {
  timestamp: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  tenantId: string;
  moduleCode: string;
  correlationId: string;
  method?: string;
  path?: string;
  statusCode?: number;
  durationMs?: number;
  message: string;
  meta?: Record<string, unknown>;
}

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'secret',
  'ciphertext',
  'apikey',
  'api_key',
  'token',
  'accesstoken',
  'access_token',
  'refreshtoken',
  'refresh_token',
  'resettoken',
  'mfachallengetoken',
  'mfasecretencrypted',
  'otp',
  'passcode',
  'authorization',
  'cookie',
  'privatekey',
]);

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item));
  }
  if (value && typeof value === 'object') {
    return redactSensitiveJson(value as Record<string, unknown>);
  }
  return value;
}

export function redactSensitiveJson(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input || {})) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactValue(v);
    }
  }
  return out;
}

export function computeJsonDiff(
  beforeJson: Record<string, unknown>,
  afterJson: Record<string, unknown>
): AuditFieldDiff[] {
  const safeBefore = redactSensitiveJson(beforeJson);
  const safeAfter = redactSensitiveJson(afterJson);
  const keys = Array.from(new Set([...Object.keys(safeBefore), ...Object.keys(safeAfter)])).sort();
  const diffs: AuditFieldDiff[] = [];

  for (const key of keys) {
    const hasBefore = Object.prototype.hasOwnProperty.call(safeBefore, key);
    const hasAfter = Object.prototype.hasOwnProperty.call(safeAfter, key);
    const bStr = hasBefore ? JSON.stringify(safeBefore[key]) : '';
    const aStr = hasAfter ? JSON.stringify(safeAfter[key]) : '';

    if (!hasBefore && hasAfter) {
      diffs.push({ field: key, before: '—', after: aStr, kind: 'added' });
    } else if (hasBefore && !hasAfter) {
      diffs.push({ field: key, before: bStr, after: '—', kind: 'removed' });
    } else if (bStr !== aStr) {
      diffs.push({ field: key, before: bStr, after: aStr, kind: 'changed' });
    }
  }
  return diffs;
}

export function buildImmutableAuditEntry(
  input: Omit<ImmutableAuditEntry, 'entryHash' | 'beforeJson' | 'afterJson'> & {
    beforeJson: Record<string, unknown>;
    afterJson: Record<string, unknown>;
  }
): ImmutableAuditEntry {
  const beforeJson = redactSensitiveJson(input.beforeJson);
  const afterJson = redactSensitiveJson(input.afterJson);
  const canonical = JSON.stringify({
    id: input.id,
    tenantId: input.tenantId,
    branchId: input.branchId,
    actorUserId: input.actorUserId,
    action: input.action,
    modelCode: input.modelCode,
    recordId: input.recordId,
    beforeJson,
    afterJson,
    prevHash: input.prevHash,
    createdAt: input.createdAt,
  });
  const entryHash = createHash('sha256').update(canonical).digest('hex');
  return { ...input, beforeJson, afterJson, entryHash };
}
