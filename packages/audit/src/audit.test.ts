import assert from 'node:assert/strict';
import test from 'node:test';
import { buildImmutableAuditEntry, computeJsonDiff, redactSensitiveJson } from './index';

test('redactSensitiveJson recursively redacts expanded sensitive keys including inside arrays', () => {
  const input = {
    username: 'admin@manara.edu.sa',
    access_token: 'abc-123',
    refresh_token: 'def-456',
    authorization: 'Bearer secret-jwt',
    nested: {
      api_key: 'sk-live-secret',
      otp: '123456',
      safe: 'visible',
    },
    sessions: [
      { id: 's1', cookie: 'sid=999', resetToken: 'rt-1', label: 'Safari' },
      { id: 's2', mfaChallengeToken: 'mfa-1', privateKey: 'PEM', passcode: '0000' },
    ],
  };

  const result = redactSensitiveJson(input) as {
    username: string;
    access_token: string;
    refresh_token: string;
    authorization: string;
    nested: { api_key: string; otp: string; safe: string };
    sessions: Array<Record<string, unknown>>;
  };

  assert.equal(result.username, 'admin@manara.edu.sa');
  assert.equal(result.access_token, '[REDACTED]');
  assert.equal(result.refresh_token, '[REDACTED]');
  assert.equal(result.authorization, '[REDACTED]');
  assert.equal(result.nested.api_key, '[REDACTED]');
  assert.equal(result.nested.otp, '[REDACTED]');
  assert.equal(result.nested.safe, 'visible');
  assert.equal(result.sessions[0].cookie, '[REDACTED]');
  assert.equal(result.sessions[0].resetToken, '[REDACTED]');
  assert.equal(result.sessions[0].label, 'Safari');
  assert.equal(result.sessions[1].mfaChallengeToken, '[REDACTED]');
  assert.equal(result.sessions[1].privateKey, '[REDACTED]');
  assert.equal(result.sessions[1].passcode, '[REDACTED]');
});

test('computeJsonDiff and buildImmutableAuditEntry redact nested values deterministically', () => {
  const diffs = computeJsonDiff(
    { api_key: 'old', title: 'A' },
    { api_key: 'new', title: 'B' }
  );
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].field, 'title');

  const entry = buildImmutableAuditEntry({
    id: 'aud-1',
    tenantId: 'tenant-1',
    branchId: 'branch-1',
    actorUserId: 'user-1',
    actorRole: 'super_admin',
    action: 'update',
    moduleCode: 'core.kernel',
    modelCode: 'core.secret',
    recordId: 'sec-1',
    correlationId: 'corr-1',
    beforeJson: { tokens: [{ accessToken: 'old' }] },
    afterJson: { tokens: [{ accessToken: 'new' }] },
    prevHash: 'genesis',
    createdAt: '2026-12-21T00:00:00.000Z',
  });
  assert.equal(
    ((entry.afterJson.tokens as Array<Record<string, unknown>>)[0]).accessToken,
    '[REDACTED]'
  );
  assert.match(entry.entryHash, /^[a-f0-9]{64}$/);
});
