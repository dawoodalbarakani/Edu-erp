import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_PROFILE_PHOTO_EXTENSIONS,
  ALLOWED_PROFILE_PHOTO_MIME_TYPES,
  AVATAR_BACKDROP_PRESETS,
  AVATAR_HAIR_COLORS,
  AVATAR_HEAD_STYLES,
  AVATAR_SKIN_TONES,
  AVATAR_UNIFORM_PRESETS,
  MAX_PROFILE_PHOTO_BYTES,
  buildAvatarSeedConfig,
  getStudentInitials,
  isSafeProfilePhotoUrl,
  renderAvatarToDataUrl,
  sanitizeProfilePhotoName,
  validateProfilePhotoFile,
} from './profile-photo';

describe('profile-photo domain helpers', () => {
  it('exposes strict raster-only MIME types and extensions', () => {
    assert.deepEqual(ALLOWED_PROFILE_PHOTO_MIME_TYPES, [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]);
    assert.deepEqual(ALLOWED_PROFILE_PHOTO_EXTENSIONS, [
      '.jpg',
      '.jpeg',
      '.png',
      '.webp',
    ]);
    assert.equal(MAX_PROFILE_PHOTO_BYTES, 5 * 1024 * 1024);
  });

  it('sanitizes filenames safely and strips traversal characters', () => {
    assert.equal(sanitizeProfilePhotoName('../../etc/passwd.png'), 'passwd.png');
    assert.equal(sanitizeProfilePhotoName('..hidden file<1>.jpg'), 'hidden_file_1_.jpg');
    assert.equal(sanitizeProfilePhotoName('صورة الطالب.webp'), 'صورة_الطالب.webp');
    assert.equal(sanitizeProfilePhotoName('   '), 'profile-photo.png');
  });

  it('validates uploaded photo files strictly', () => {
    assert.deepEqual(
      validateProfilePhotoFile({ name: 'portrait.jpg', type: 'image/jpeg', size: 120_000 }),
      { valid: true, sanitizedName: 'portrait.jpg' }
    );
    assert.deepEqual(
      validateProfilePhotoFile({ name: 'avatar.PNG', type: 'image/png', size: 24_000 }),
      { valid: true, sanitizedName: 'avatar.PNG' }
    );
    assert.deepEqual(
      validateProfilePhotoFile({ name: 'student.webp', type: 'image/webp', size: 50_000 }),
      { valid: true, sanitizedName: 'student.webp' }
    );

    assert.equal(
      validateProfilePhotoFile({ name: 'empty.png', type: 'image/png', size: 0 }).error,
      'empty'
    );
    assert.equal(
      validateProfilePhotoFile({
        name: 'huge.jpg',
        type: 'image/jpeg',
        size: MAX_PROFILE_PHOTO_BYTES + 1,
      }).error,
      'too_large'
    );
    assert.equal(
      validateProfilePhotoFile({ name: 'xss.svg', type: 'image/svg+xml', size: 512 }).error,
      'invalid_type'
    );
    assert.equal(
      validateProfilePhotoFile({ name: 'doc.pdf', type: 'application/pdf', size: 2048 }).error,
      'invalid_type'
    );
    assert.equal(
      validateProfilePhotoFile({ name: 'spoof.exe', type: 'image/png', size: 2048 }).error,
      'invalid_extension'
    );
  });

  it('accepts safe photo URLs and blocks dangerous schemes and SVG data URLs', () => {
    const safePng = `data:image/png;base64,${'A'.repeat(40)}`;
    const safeJpeg = `data:image/jpeg;base64,${'B'.repeat(40)}`;
    const safeWebp = `data:image/webp;base64,${'C'.repeat(40)}`;
    assert.equal(isSafeProfilePhotoUrl(safePng), true);
    assert.equal(isSafeProfilePhotoUrl(safeJpeg), true);
    assert.equal(isSafeProfilePhotoUrl(safeWebp), true);
    assert.equal(isSafeProfilePhotoUrl('/uploads/students/s1.png'), true);
    assert.equal(isSafeProfilePhotoUrl('https://cdn.manara.edu.sa/photos/s1.jpg'), true);

    assert.equal(isSafeProfilePhotoUrl(''), false);
    assert.equal(isSafeProfilePhotoUrl(null), false);
    assert.equal(isSafeProfilePhotoUrl('data:image/png;base64,short'), false);
    assert.equal(isSafeProfilePhotoUrl(`data:image/svg+xml;base64,${'A'.repeat(40)}`), false);
    assert.equal(isSafeProfilePhotoUrl('javascript:alert(1)'), false);
    assert.equal(isSafeProfilePhotoUrl('http://insecure.example/photo.jpg'), false);
    assert.equal(isSafeProfilePhotoUrl('//evil.example/track.png'), false);
    assert.equal(isSafeProfilePhotoUrl('/bad\npath.png'), false);
  });

  it('extracts concise student initials in English and Arabic', () => {
    assert.equal(getStudentInitials('Yazeed Al-Otaibi'), 'YA');
    assert.equal(getStudentInitials('Sara'), 'SA');
    assert.equal(getStudentInitials('سارة المنصور'), 'سا');
    assert.equal(getStudentInitials(''), 'ST');
    assert.equal(getStudentInitials('   ', 'NA'), 'NA');
    assert.equal(getStudentInitials('فيصل بن خالد'), 'فب');
  });

  it('builds deterministic gender-aware avatar seed configs', () => {
    const a1 = buildAvatarSeedConfig('Omar Hassan', 'male', 0, 'portrait');
    const a2 = buildAvatarSeedConfig('Omar Hassan', 'male', 0, 'portrait');
    assert.deepEqual(a1, a2);

    const maleStyles = AVATAR_HEAD_STYLES.filter((s) => s.group === 'all' || s.group === 'male').map(
      (s) => s.id
    );
    const femaleStyles = AVATAR_HEAD_STYLES.filter(
      (s) => s.group === 'all' || s.group === 'female'
    ).map((s) => s.id);

    assert.ok(maleStyles.includes(a1.headStyle));
    assert.ok(AVATAR_BACKDROP_PRESETS.some((p) => p.id === a1.backdropId));
    assert.ok(AVATAR_SKIN_TONES.some((p) => p.id === a1.skinToneId));
    assert.ok(AVATAR_HAIR_COLORS.some((p) => p.id === a1.hairColorId));
    assert.ok(AVATAR_UNIFORM_PRESETS.some((p) => p.id === a1.uniformId));

    let sawHijab = false;
    for (let seed = 0; seed < 40; seed += 1) {
      const f = buildAvatarSeedConfig('Noura Al-Qahtani', 'female', seed, 'portrait');
      assert.ok(femaleStyles.includes(f.headStyle));
      if (f.headStyle === 'hijab') {
        sawHijab = true;
        const scarfIds = AVATAR_HAIR_COLORS.slice(3).map((c) => c.id);
        assert.ok(scarfIds.includes(f.hairColorId));
      }
    }
    assert.equal(sawHijab, true);
  });

  it('returns null safely when document/canvas is unavailable in Node', () => {
    const cfg = buildAvatarSeedConfig('Test Student', 'male', 1, 'monogram');
    assert.equal(renderAvatarToDataUrl(cfg, 256), null);
  });
});
