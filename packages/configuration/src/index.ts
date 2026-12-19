import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export type ConfigScopeLevel = 'platform' | 'tenant' | 'organization' | 'branch';

export interface ScopedConfigEntry {
  key: string;
  category: string;
  scopeLevel: ConfigScopeLevel;
  scopeId: string; // 'global' | tenantId | organizationId | branchId
  valueType: 'string' | 'number' | 'boolean' | 'json';
  value: unknown;
  updatedAt: string;
}

export interface ScopedVariableDef {
  key: string;
  labelEn: string;
  labelAr: string;
  defaultValue: string;
  tenantOverrides?: Record<string, string>;
  branchOverrides?: Record<string, string>;
}

export type SequenceResetCycle = 'never' | 'yearly' | 'monthly';

export interface GenericSequenceRule {
  id: string;
  tenantId: string;
  key: string;
  labelEn: string;
  labelAr: string;
  prefix: string;
  pattern: string;
  padding: number;
  currentValue: number;
  resetCycle: SequenceResetCycle;
  lastResetKey: string;
}

export interface EncryptedSecretRecord {
  id: string;
  tenantId: string;
  key: string;
  provider: string;
  cipherText: string;
  iv: string;
  authTag: string;
  maskedPreview: string;
  version: number;
  rotatedAt: string;
}

export function resolveScopedConfig<T = unknown>(
  entries: ScopedConfigEntry[],
  key: string,
  context: { tenantId?: string; organizationId?: string; branchId?: string },
  fallback?: T
): T {
  const candidates = entries.filter((e) => e.key === key);
  const byOrder: Array<[ConfigScopeLevel, string | undefined]> = [
    ['branch', context.branchId],
    ['organization', context.organizationId],
    ['tenant', context.tenantId],
    ['platform', 'global'],
  ];
  for (const [level, scopeId] of byOrder) {
    if (!scopeId) continue;
    const hit = candidates.find((c) => c.scopeLevel === level && c.scopeId === scopeId);
    if (hit !== undefined) return hit.value as T;
  }
  return fallback as T;
}

export function buildScopedVariablesMap(
  variables: ScopedVariableDef[],
  context: { tenantId?: string; branchId?: string } = {}
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const v of variables) {
    const branchVal = context.branchId && v.branchOverrides?.[context.branchId];
    const tenantVal = context.tenantId && v.tenantOverrides?.[context.tenantId];
    map[v.key] = branchVal || tenantVal || v.defaultValue;
  }
  return map;
}

export function interpolateTemplateVars(template: string, vars: Record<string, string>): string {
  if (!template) return '';
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (raw, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : raw
  );
}

export function resolveSequenceResetKey(cycle: SequenceResetCycle, now = new Date()): string {
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  if (cycle === 'yearly') return yyyy;
  if (cycle === 'monthly') return `${yyyy}-${mm}`;
  return 'static';
}

export function formatSequenceNumber(
  rule: GenericSequenceRule,
  ctx: { branchCode?: string; tenantSlug?: string } = {},
  now = new Date(),
  overrideValue?: number
): string {
  const yyyy = String(now.getUTCFullYear());
  const yy = yyyy.slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const nextVal = overrideValue ?? rule.currentValue + 1;
  const seqStr = String(nextVal).padStart(Math.max(1, rule.padding), '0');

  let out = rule.pattern
    .replaceAll('{PREFIX}', rule.prefix)
    .replaceAll('{BRANCH}', (ctx.branchCode || 'HQ').toUpperCase())
    .replaceAll('{TENANT}', (ctx.tenantSlug || 'CORE').toUpperCase())
    .replaceAll('{YYYY}', yyyy)
    .replaceAll('{YY}', yy)
    .replaceAll('{MM}', mm);

  out = out.replace(/\{SEQ:(\d+)\}/g, (_m, digits: string) =>
    String(nextVal).padStart(Math.max(1, Number(digits) || rule.padding), '0')
  );
  return out.replaceAll('{SEQ}', seqStr);
}

export function allocateNextSequence(
  rule: GenericSequenceRule,
  ctx: { branchCode?: string; tenantSlug?: string } = {},
  now = new Date()
): { formatted: string; nextRule: GenericSequenceRule } {
  const resetKey = resolveSequenceResetKey(rule.resetCycle, now);
  const shouldReset = rule.resetCycle !== 'never' && rule.lastResetKey !== resetKey;
  const nextVal = shouldReset ? 1 : rule.currentValue + 1;
  return {
    formatted: formatSequenceNumber(rule, ctx, now, nextVal),
    nextRule: { ...rule, currentValue: nextVal, lastResetKey: resetKey },
  };
}

function deriveAesKey(masterSecret: string): Buffer {
  return createHash('sha256').update(masterSecret).digest();
}

export class SecretsVault {
  private readonly keyBuffer: Buffer;

  constructor(masterKey: string) {
    if (!masterKey || masterKey.length < 16) {
      throw new Error('SecretsVault masterKey must be at least 16 characters.');
    }
    this.keyBuffer = deriveAesKey(masterKey);
  }

  encryptSecret(input: {
    id: string;
    tenantId: string;
    key: string;
    provider: string;
    plaintext: string;
    version?: number;
  }): EncryptedSecretRecord {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.keyBuffer, iv);
    const encrypted = Buffer.concat([cipher.update(input.plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const tail = input.plaintext.length >= 4 ? input.plaintext.slice(-4) : '****';
    return {
      id: input.id,
      tenantId: input.tenantId,
      key: input.key,
      provider: input.provider,
      cipherText: encrypted.toString('base64'),
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      maskedPreview: `****${tail}`,
      version: input.version ?? 1,
      rotatedAt: new Date().toISOString(),
    };
  }

  decryptSecret(record: EncryptedSecretRecord): string {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.keyBuffer,
      Buffer.from(record.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(record.authTag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(record.cipherText, 'base64')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  }
}
