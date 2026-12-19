import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateNextSequence,
  buildScopedVariablesMap,
  interpolateTemplateVars,
  resolveScopedConfig,
  SecretsVault,
  type GenericSequenceRule,
} from './index';

test('resolveScopedConfig prioritizes branch > organization > tenant > platform', () => {
  const entries = [
    { key: 'fiscal.tax_rate', category: 'finance', scopeLevel: 'platform' as const, scopeId: 'global', valueType: 'number' as const, value: 0.15, updatedAt: '2026-01-01' },
    { key: 'fiscal.tax_rate', category: 'finance', scopeLevel: 'tenant' as const, scopeId: 'ten-1', valueType: 'number' as const, value: 0.05, updatedAt: '2026-01-01' },
    { key: 'fiscal.tax_rate', category: 'finance', scopeLevel: 'branch' as const, scopeId: 'br-2', valueType: 'number' as const, value: 0, updatedAt: '2026-01-01' },
  ];
  assert.equal(resolveScopedConfig(entries, 'fiscal.tax_rate', { tenantId: 'ten-1', branchId: 'br-1' }), 0.05);
  assert.equal(resolveScopedConfig(entries, 'fiscal.tax_rate', { tenantId: 'ten-1', branchId: 'br-2' }), 0);
  assert.equal(resolveScopedConfig(entries, 'fiscal.tax_rate', { tenantId: 'ten-9' }), 0.15);
});

test('allocateNextSequence formats masks and resets on period rollover', () => {
  const rule: GenericSequenceRule = {
    id: 'seq-1',
    tenantId: 'ten-1',
    key: 'invoice',
    labelEn: 'Invoice',
    labelAr: 'الفاتورة',
    prefix: 'INV',
    pattern: '{PREFIX}-{TENANT}-{BRANCH}-{YYYY}-{SEQ:4}',
    padding: 4,
    currentValue: 41,
    resetCycle: 'yearly',
    lastResetKey: '2025',
  };
  const next = allocateNextSequence(rule, { branchCode: 'ryd', tenantSlug: 'acme' }, new Date('2026-03-01T00:00:00Z'));
  assert.equal(next.formatted, 'INV-ACME-RYD-2026-0001');
  assert.equal(next.nextRule.lastResetKey, '2026');
});

test('SecretsVault encrypts and decrypts with AES-256-GCM while masking preview', () => {
  const vault = new SecretsVault('unit-test-master-key-32-chars-min');
  const enc = vault.encryptSecret({
    id: 'sec-1',
    tenantId: 'ten-1',
    key: 'smtp_password',
    provider: 'smtp',
    plaintext: 'super-secret-smtp-9876',
  });
  assert.equal(enc.maskedPreview, '****9876');
  assert.notEqual(enc.cipherText, 'super-secret-smtp-9876');
  assert.equal(vault.decryptSecret(enc), 'super-secret-smtp-9876');

  const vars = buildScopedVariablesMap([
    { key: 'brand', labelEn: 'Brand', labelAr: 'العلامة', defaultValue: 'Momken', tenantOverrides: { 'ten-1': 'Manara' } },
  ], { tenantId: 'ten-1' });
  assert.equal(interpolateTemplateVars('Welcome to {{brand}}', vars), 'Welcome to Manara');
});
