import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateBase32Secret(byteLength = 20): string {
  const bytes = randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(secret: string): Buffer {
  const cleaned = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function computeTotpCode(secretBase32: string, timestampMs = Date.now(), stepSeconds = 30): string {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const hmac = createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(
  secretBase32: string,
  candidateCode: string,
  timestampMs = Date.now(),
  windowSteps = 1
): boolean {
  const normalized = (candidateCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return false;
  const candidateBuf = Buffer.from(normalized, 'utf8');

  for (let offset = -windowSteps; offset <= windowSteps; offset += 1) {
    const expected = computeTotpCode(secretBase32, timestampMs + offset * 30_000);
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (expectedBuf.length === candidateBuf.length && timingSafeEqual(expectedBuf, candidateBuf)) {
      return true;
    }
  }
  return false;
}

export function buildOtpAuthUri(params: {
  secret: string;
  accountEmail: string;
  issuer?: string;
}): string {
  const issuer = params.issuer || 'Manara ERP';
  const label = encodeURIComponent(`${issuer}:${params.accountEmail}`);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(params.secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

const fallbackEncSeed = randomBytes(32);

function deriveEncryptionKey(): Buffer {
  const raw = process.env.MFA_ENCRYPTION_KEY || process.env.JWT_ACCESS_SECRET;
  if (!raw || raw.length < 16) return fallbackEncSeed;
  return createHash('sha256').update(raw).digest();
}

export function encryptSecret(plainText: string): string {
  const key = deriveEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSecret(payload: string): string {
  const parts = payload.split('.');
  if (parts.length !== 3) throw new Error('Invalid encrypted secret format.');
  const [ivB64, tagB64, dataB64] = parts;
  const key = deriveEncryptionKey();
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64url')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export interface LockoutCheckResult {
  locked: boolean;
  remainingSeconds: number;
  failedAttempts: number;
}

export class LoginAttemptTracker {
  private readonly entries = new Map<string, { count: number; lockedUntil: number; lastAttemptAt: number }>();

  constructor(
    private readonly maxAttempts = 5,
    private readonly lockoutMs = 15 * 60 * 1000
  ) {}

  check(key: string, nowMs = Date.now()): LockoutCheckResult {
    const entry = this.entries.get(key);
    if (!entry) return { locked: false, remainingSeconds: 0, failedAttempts: 0 };
    if (entry.lockedUntil > nowMs) {
      return {
        locked: true,
        remainingSeconds: Math.ceil((entry.lockedUntil - nowMs) / 1000),
        failedAttempts: entry.count,
      };
    }
    if (entry.lockedUntil > 0 && entry.lockedUntil <= nowMs) {
      this.entries.delete(key);
      return { locked: false, remainingSeconds: 0, failedAttempts: 0 };
    }
    return { locked: false, remainingSeconds: 0, failedAttempts: entry.count };
  }

  recordFailure(key: string, nowMs = Date.now()): LockoutCheckResult {
    const prev = this.entries.get(key);
    const activeCount = prev && nowMs - prev.lastAttemptAt < this.lockoutMs ? prev.count : 0;
    const count = activeCount + 1;
    const lockedUntil = count >= this.maxAttempts ? nowMs + this.lockoutMs : 0;
    this.entries.set(key, { count, lockedUntil, lastAttemptAt: nowMs });
    return {
      locked: lockedUntil > nowMs,
      remainingSeconds: lockedUntil > nowMs ? Math.ceil((lockedUntil - nowMs) / 1000) : 0,
      failedAttempts: count,
    };
  }

  clear(key: string): void {
    this.entries.delete(key);
  }
}

export class PasswordResetTokenStore {
  private readonly tokens = new Map<string, { userId: string; email: string; expiresAt: number }>();

  constructor(private readonly ttlMs = 30 * 60 * 1000) {}

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  issue(userId: string, email: string, nowMs = Date.now()): string {
    // Invalidate previous tokens for the same user
    for (const [hash, record] of this.tokens.entries()) {
      if (record.userId === userId || record.expiresAt <= nowMs) {
        this.tokens.delete(hash);
      }
    }
    const rawToken = randomBytes(32).toString('base64url');
    this.tokens.set(this.hashToken(rawToken), {
      userId,
      email: email.toLowerCase(),
      expiresAt: nowMs + this.ttlMs,
    });
    return rawToken;
  }

  consume(rawToken: string, nowMs = Date.now()): { userId: string; email: string } | null {
    if (!rawToken || rawToken.length < 32) return null;
    const hash = this.hashToken(rawToken);
    const record = this.tokens.get(hash);
    if (!record) return null;
    this.tokens.delete(hash); // Single-use token
    if (record.expiresAt <= nowMs) return null;
    return { userId: record.userId, email: record.email };
  }
}
