import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LoginAttemptTracker,
  PasswordResetTokenStore,
  buildOtpAuthUri,
  computeTotpCode,
  decryptSecret,
  encryptSecret,
  generateBase32Secret,
  verifyTotpCode,
} from './auth-crypto';

test('TOTP secret generation, otpauth URI, and constant-time verification work across ±1 window', () => {
  const secret = generateBase32Secret();
  assert.ok(secret.length >= 26);

  const now = 1_766_000_000_000;
  const currentCode = computeTotpCode(secret, now);
  const prevCode = computeTotpCode(secret, now - 30_000);
  const farOldCode = computeTotpCode(secret, now - 120_000);

  assert.equal(verifyTotpCode(secret, currentCode, now), true);
  assert.equal(verifyTotpCode(secret, prevCode, now), true);
  assert.equal(verifyTotpCode(secret, farOldCode, now), false);
  assert.equal(verifyTotpCode(secret, '12345', now), false);

  const uri = buildOtpAuthUri({ secret, accountEmail: 'admin@manara.edu.sa' });
  assert.ok(uri.startsWith('otpauth://totp/'));
  assert.ok(uri.includes(secret));
});

test('AES-256-GCM encryption round-trips MFA secrets safely and rejects tampering', () => {
  const plain = generateBase32Secret();
  const encrypted = encryptSecret(plain);
  assert.notEqual(encrypted, plain);
  assert.equal(decryptSecret(encrypted), plain);
  assert.throws(() => decryptSecret(`${encrypted}x`));
});

test('LoginAttemptTracker locks after max failures, expires after cooldown, and resets on clear', () => {
  const tracker = new LoginAttemptTracker(3, 60_000);
  const key = 'user@manara.edu.sa|127.0.0.1';
  const t0 = 1_000_000;

  assert.equal(tracker.check(key, t0).locked, false);
  assert.equal(tracker.recordFailure(key, t0).locked, false);
  assert.equal(tracker.recordFailure(key, t0 + 1000).locked, false);
  const third = tracker.recordFailure(key, t0 + 2000);
  assert.equal(third.locked, true);
  assert.ok(third.remainingSeconds >= 59);

  assert.equal(tracker.check(key, t0 + 10_000).locked, true);
  assert.equal(tracker.check(key, t0 + 65_000).locked, false);

  tracker.recordFailure(key, t0 + 70_000);
  tracker.clear(key);
  assert.equal(tracker.check(key, t0 + 71_000).failedAttempts, 0);
});

test('PasswordResetTokenStore issues single-use hashed tokens and rejects expired or reused tokens', () => {
  const store = new PasswordResetTokenStore(30_000);
  const t0 = 2_000_000;
  const tok1 = store.issue('u-1', 'admin@manara.edu.sa', t0);
  const tok2 = store.issue('u-1', 'admin@manara.edu.sa', t0 + 1000);

  // Re-issuing invalidates the earlier token for the same user
  assert.equal(store.consume(tok1, t0 + 2000), null);
  const hit = store.consume(tok2, t0 + 2000);
  assert.deepEqual(hit, { userId: 'u-1', email: 'admin@manara.edu.sa' });
  // Cannot reuse token
  assert.equal(store.consume(tok2, t0 + 2500), null);

  const tok3 = store.issue('u-2', 'teacher@manara.edu.sa', t0);
  assert.equal(store.consume(tok3, t0 + 40_000), null);
});
