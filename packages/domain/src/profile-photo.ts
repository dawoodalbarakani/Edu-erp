export const MAX_PROFILE_PHOTO_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PROFILE_PHOTO_MIME_TYPES: ReadonlyArray<string> = [
  'image/jpeg',
  'image/png',
  'image/webp',
];
export const ALLOWED_PROFILE_PHOTO_EXTENSIONS: ReadonlyArray<string> = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
];

export type ProfilePhotoErrorCode =
  | 'empty'
  | 'too_large'
  | 'invalid_type'
  | 'invalid_extension'
  | 'decode_failed';

export type AvatarStyle = 'portrait' | 'monogram';
export type AvatarHeadStyle =
  | 'short'
  | 'side_part'
  | 'curly'
  | 'hijab'
  | 'classic_long'
  | 'ponytail';

export interface AvatarBackdropPreset {
  id: string;
  labelEn: string;
  labelAr: string;
  startHex: string;
  endHex: string;
  accentHex: string;
  textHex: string;
}

export interface AvatarUniformPreset {
  id: string;
  labelEn: string;
  labelAr: string;
  primaryHex: string;
  collarHex: string;
}

export interface AvatarSkinTonePreset {
  id: string;
  labelEn: string;
  labelAr: string;
  hex: string;
  shadowHex: string;
}

export interface AvatarHairColorPreset {
  id: string;
  labelEn: string;
  labelAr: string;
  hex: string;
}

export interface AvatarGeneratorConfig {
  style: AvatarStyle;
  name: string;
  backdropId: string;
  skinToneId: string;
  hairColorId: string;
  headStyle: AvatarHeadStyle;
  uniformId: string;
  glasses: boolean;
}

export const AVATAR_BACKDROP_PRESETS: ReadonlyArray<AvatarBackdropPreset> = [
  {
    id: 'navy',
    labelEn: 'Institutional Navy',
    labelAr: 'كحلي مؤسسي',
    startHex: '#1E3A5F',
    endHex: '#0F2340',
    accentHex: '#3B6CB7',
    textHex: '#F8FAFC',
  },
  {
    id: 'slate',
    labelEn: 'Architectural Slate',
    labelAr: 'رمادي صخري',
    startHex: '#334155',
    endHex: '#1E293B',
    accentHex: '#64748B',
    textHex: '#F8FAFC',
  },
  {
    id: 'teal',
    labelEn: 'Campus Teal',
    labelAr: 'أزرق مخضر',
    startHex: '#0F5C66',
    endHex: '#0B3E45',
    accentHex: '#2C8C99',
    textHex: '#F8FAFC',
  },
  {
    id: 'emerald',
    labelEn: 'Saudi Emerald',
    labelAr: 'زمردي هادئ',
    startHex: '#14533C',
    endHex: '#0D3828',
    accentHex: '#2E7D5E',
    textHex: '#F8FAFC',
  },
  {
    id: 'sand',
    labelEn: 'Warm Sand',
    labelAr: 'رملي دافئ',
    startHex: '#8C6239',
    endHex: '#5C3D22',
    accentHex: '#B8895A',
    textHex: '#FDF8F3',
  },
  {
    id: 'plum',
    labelEn: 'Academic Plum',
    labelAr: 'برقوقي أكاديمي',
    startHex: '#4C2A4F',
    endHex: '#2E1830',
    accentHex: '#7A4B7E',
    textHex: '#FAF5FB',
  },
];

export const AVATAR_SKIN_TONES: ReadonlyArray<AvatarSkinTonePreset> = [
  { id: 'porcelain', labelEn: 'Fair', labelAr: 'فاتح', hex: '#F3D2BA', shadowHex: '#DEB296' },
  { id: 'warm', labelEn: 'Light Warm', labelAr: 'حنطي فاتح', hex: '#E6B896', shadowHex: '#CC9671' },
  { id: 'olive', labelEn: 'Medium', labelAr: 'قمحي', hex: '#C9966D', shadowHex: '#AE7B53' },
  { id: 'bronze', labelEn: 'Tan', labelAr: 'أسمر فاتح', hex: '#A9734F', shadowHex: '#8C5B3B' },
  { id: 'umber', labelEn: 'Deep', labelAr: 'داكن', hex: '#7A4E33', shadowHex: '#5E3B25' },
];

export const AVATAR_HAIR_COLORS: ReadonlyArray<AvatarHairColorPreset> = [
  { id: 'obsidian', labelEn: 'Black', labelAr: 'أسود', hex: '#1E1B1A' },
  { id: 'espresso', labelEn: 'Dark Brown', labelAr: 'بني داكن', hex: '#3B2820' },
  { id: 'chestnut', labelEn: 'Brown', labelAr: 'بني', hex: '#5D3D2B' },
  { id: 'navy_scarf', labelEn: 'Navy', labelAr: 'كحلي', hex: '#1E3A5F' },
  { id: 'sage_scarf', labelEn: 'Sage', labelAr: 'زيتوني', hex: '#3E5C52' },
  { id: 'burgundy_scarf', labelEn: 'Burgundy', labelAr: 'عنابي', hex: '#632939' },
];

export const AVATAR_UNIFORM_PRESETS: ReadonlyArray<AvatarUniformPreset> = [
  { id: 'navy_blazer', labelEn: 'Navy Uniform', labelAr: 'زي كحلي', primaryHex: '#1D3557', collarHex: '#F8FAFC' },
  { id: 'white_thobe', labelEn: 'Classic White', labelAr: 'أبيض كلاسيكي', primaryHex: '#F1F5F9', collarHex: '#CBD5E1' },
  { id: 'teal_polo', labelEn: 'Teal Uniform', labelAr: 'زي فيروزي', primaryHex: '#16697A', collarHex: '#F8FAFC' },
  { id: 'charcoal', labelEn: 'Charcoal Blazer', labelAr: 'رمادي داكن', primaryHex: '#334155', collarHex: '#E2E8F0' },
];

export const AVATAR_HEAD_STYLES: ReadonlyArray<{
  id: AvatarHeadStyle;
  labelEn: string;
  labelAr: string;
  group: 'male' | 'female' | 'all';
}> = [
  { id: 'short', labelEn: 'Short Crop', labelAr: 'قصير مرتب', group: 'male' },
  { id: 'side_part', labelEn: 'Side Part', labelAr: 'مفرق جانبي', group: 'male' },
  { id: 'curly', labelEn: 'Curly', labelAr: 'مموج', group: 'all' },
  { id: 'hijab', labelEn: 'Hijab', labelAr: 'حجاب', group: 'female' },
  { id: 'classic_long', labelEn: 'Long Hair', labelAr: 'شعر طويل', group: 'female' },
  { id: 'ponytail', labelEn: 'Ponytail', labelAr: 'ذيل حصان', group: 'female' },
];

export function sanitizeProfilePhotoName(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() || 'profile-photo.png';
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^A-Za-z0-9._\-\u0600-\u06FF ]/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .replace(/\s+/g, '_');
  return (cleaned || 'profile-photo.png').slice(0, 120);
}

export function validateProfilePhotoFile(file: {
  name: string;
  type: string;
  size: number;
}): {
  valid: boolean;
  sanitizedName: string;
  error?: ProfilePhotoErrorCode;
} {
  const sanitizedName = sanitizeProfilePhotoName(file.name);
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, sanitizedName, error: 'empty' };
  }
  if (file.size > MAX_PROFILE_PHOTO_BYTES) {
    return { valid: false, sanitizedName, error: 'too_large' };
  }
  const normalizedMime = (file.type || '').toLowerCase().trim();
  if (!ALLOWED_PROFILE_PHOTO_MIME_TYPES.includes(normalizedMime)) {
    return { valid: false, sanitizedName, error: 'invalid_type' };
  }
  const lowerName = sanitizedName.toLowerCase();
  if (!ALLOWED_PROFILE_PHOTO_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return { valid: false, sanitizedName, error: 'invalid_extension' };
  }
  return { valid: true, sanitizedName };
}

export function isSafeProfilePhotoUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/webp;base64,')
  ) {
    return trimmed.length > 32;
  }
  // Allow same-origin root-relative asset paths (block protocol-relative //evil.com)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return !/[\u0000-\u001f\u007f]/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getStudentInitials(name: string, fallback = 'ST'): string {
  const clean = (name || '').trim().replace(/\s+/g, ' ');
  if (!clean) return fallback;
  const parts = clean.split(' ').filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase() || fallback;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function buildAvatarSeedConfig(
  name: string,
  gender: 'male' | 'female' = 'male',
  seedOffset = 0,
  style: AvatarStyle = 'portrait'
): AvatarGeneratorConfig {
  const h = hashSeed(`${name || 'student'}::${gender}::${seedOffset}`);
  const backdrop = AVATAR_BACKDROP_PRESETS[h % AVATAR_BACKDROP_PRESETS.length];
  const skinTone = AVATAR_SKIN_TONES[(h >>> 3) % AVATAR_SKIN_TONES.length];
  const eligibleHair = AVATAR_HEAD_STYLES.filter(
    (s) => s.group === 'all' || s.group === gender
  );
  const headStyle = eligibleHair[(h >>> 6) % eligibleHair.length].id;
  const hairColors =
    headStyle === 'hijab'
      ? AVATAR_HAIR_COLORS.slice(3)
      : AVATAR_HAIR_COLORS.slice(0, 3);
  const hairColor = hairColors[(h >>> 9) % hairColors.length];
  const uniform = AVATAR_UNIFORM_PRESETS[(h >>> 12) % AVATAR_UNIFORM_PRESETS.length];

  return {
    style,
    name: name.trim(),
    backdropId: backdrop.id,
    skinToneId: skinTone.id,
    hairColorId: hairColor.id,
    headStyle,
    uniformId: uniform.id,
    glasses: (h >>> 15) % 4 === 0,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Renders a crisp 512×512 PNG avatar data URL using HTML5 Canvas.
 * Returns null if running outside a browser canvas environment (e.g., SSR/jsdom without canvas).
 */
export function renderAvatarToDataUrl(
  config: AvatarGeneratorConfig,
  size = 512
): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    return null;
  }
  if (!ctx) return null;

  const backdrop =
    AVATAR_BACKDROP_PRESETS.find((b) => b.id === config.backdropId) ??
    AVATAR_BACKDROP_PRESETS[0];
  const skin =
    AVATAR_SKIN_TONES.find((s) => s.id === config.skinToneId) ?? AVATAR_SKIN_TONES[1];
  const hair =
    AVATAR_HAIR_COLORS.find((h) => h.id === config.hairColorId) ?? AVATAR_HAIR_COLORS[0];
  const uniform =
    AVATAR_UNIFORM_PRESETS.find((u) => u.id === config.uniformId) ??
    AVATAR_UNIFORM_PRESETS[0];

  const cx = size / 2;
  const s = size / 512;

  // Backdrop linear gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, backdrop.startHex);
  grad.addColorStop(1, backdrop.endHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural geometric accent arcs
  ctx.save();
  ctx.strokeStyle = backdrop.accentHex;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.arc(cx, size * 0.44, 178 * s, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.14;
  ctx.fillStyle = backdrop.accentHex;
  ctx.beginPath();
  ctx.arc(size * 0.85, size * 0.16, 120 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (config.style === 'monogram') {
    const initials = getStudentInitials(config.name, 'ST');
    const isArabic = /[\u0600-\u06FF]/.test(initials);

    // Subtle framed inner square ring
    ctx.save();
    ctx.strokeStyle = backdrop.textHex;
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = 3 * s;
    drawRoundedRect(ctx, 44 * s, 44 * s, size - 88 * s, size - 88 * s, 36 * s);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = backdrop.textHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.round((isArabic ? 148 : 172) * s)}px "IBM Plex Sans Arabic", "Inter", system-ui, sans-serif`;
    ctx.fillText(isArabic ? initials.split('').join(' ') : initials, cx, size * 0.51);
  } else {
    // Portrait style — clean flat-geometric school portrait
    // 1. Hair back layer for long hair / ponytail / hijab
    if (config.headStyle === 'classic_long') {
      ctx.fillStyle = hair.hex;
      drawRoundedRect(ctx, 152 * s, 146 * s, 208 * s, 226 * s, 94 * s);
      ctx.fill();
    } else if (config.headStyle === 'ponytail') {
      ctx.fillStyle = hair.hex;
      ctx.beginPath();
      ctx.ellipse(342 * s, 196 * s, 34 * s, 72 * s, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(320 * s, 154 * s, 22 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (config.headStyle === 'hijab') {
      ctx.fillStyle = hair.hex;
      ctx.beginPath();
      ctx.ellipse(cx, 250 * s, 128 * s, 146 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      // Soft shoulder drape
      ctx.beginPath();
      ctx.moveTo(126 * s, 355 * s);
      ctx.quadraticCurveTo(154 * s, 290 * s, cx, 316 * s);
      ctx.quadraticCurveTo(358 * s, 290 * s, 386 * s, 355 * s);
      ctx.lineTo(410 * s, 512 * s);
      ctx.lineTo(102 * s, 512 * s);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Shoulders / school uniform
    ctx.fillStyle = uniform.primaryHex;
    ctx.beginPath();
    ctx.moveTo(80 * s, 512 * s);
    ctx.quadraticCurveTo(96 * s, 368 * s, 206 * s, 348 * s);
    ctx.lineTo(306 * s, 348 * s);
    ctx.quadraticCurveTo(416 * s, 368 * s, 432 * s, 512 * s);
    ctx.closePath();
    ctx.fill();

    // Subtle lapel / center placket
    ctx.fillStyle = uniform.collarHex;
    ctx.beginPath();
    ctx.moveTo(212 * s, 348 * s);
    ctx.lineTo(256 * s, 424 * s);
    ctx.lineTo(300 * s, 348 * s);
    ctx.closePath();
    ctx.fill();

    // 3. Neck (with subtle chin shadow)
    ctx.fillStyle = skin.shadowHex;
    drawRoundedRect(ctx, 224 * s, 304 * s, 64 * s, 68 * s, 24 * s);
    ctx.fill();
    ctx.fillStyle = skin.hex;
    drawRoundedRect(ctx, 224 * s, 326 * s, 64 * s, 46 * s, 18 * s);
    ctx.fill();

    // Collar trim
    ctx.fillStyle = uniform.collarHex;
    ctx.beginPath();
    ctx.moveTo(212 * s, 348 * s);
    ctx.lineTo(240 * s, 392 * s);
    ctx.lineTo(256 * s, 372 * s);
    ctx.lineTo(272 * s, 392 * s);
    ctx.lineTo(300 * s, 348 * s);
    ctx.lineTo(286 * s, 342 * s);
    ctx.lineTo(256 * s, 366 * s);
    ctx.lineTo(226 * s, 342 * s);
    ctx.closePath();
    ctx.fill();

    // 4. Ears (hidden when wearing hijab)
    if (config.headStyle !== 'hijab') {
      ctx.fillStyle = skin.shadowHex;
      ctx.beginPath();
      ctx.ellipse(164 * s, 232 * s, 16 * s, 24 * s, -0.1, 0, Math.PI * 2);
      ctx.ellipse(348 * s, 232 * s, 16 * s, 24 * s, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Face shape
    ctx.fillStyle = skin.hex;
    ctx.beginPath();
    ctx.ellipse(cx, 224 * s, 88 * s, 102 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle Hijab forehead, side wrap, and chin drape
    if (config.headStyle === 'hijab') {
      // Top forehead under-cap + scarf arch covering upper hairline
      ctx.fillStyle = hair.hex;
      ctx.beginPath();
      ctx.ellipse(cx, 178 * s, 96 * s, 68 * s, 0, Math.PI * 0.96, Math.PI * 2.04);
      ctx.closePath();
      ctx.fill();

      // Side temple wraps framing the face cleanly
      ctx.beginPath();
      ctx.ellipse(174 * s, 232 * s, 24 * s, 68 * s, -0.1, 0, Math.PI * 2);
      ctx.ellipse(338 * s, 232 * s, 24 * s, 68 * s, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Outer smooth scarf contour framing cheeks and curving under the chin
      ctx.strokeStyle = hair.hex;
      ctx.lineWidth = 26 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(cx, 224 * s, 94 * s, 114 * s, 0, Math.PI * 0.72, Math.PI * 2.28);
      ctx.stroke();

      // Graceful lower chin wrap curving across the neck above uniform collar
      ctx.fillStyle = hair.hex;
      ctx.beginPath();
      ctx.moveTo(156 * s, 274 * s);
      ctx.quadraticCurveTo(cx, 356 * s, 356 * s, 274 * s);
      ctx.quadraticCurveTo(372 * s, 354 * s, 316 * s, 378 * s);
      ctx.quadraticCurveTo(cx, 404 * s, 196 * s, 378 * s);
      ctx.quadraticCurveTo(140 * s, 354 * s, 156 * s, 274 * s);
      ctx.closePath();
      ctx.fill();

      // Subtle inner scarf fold highlight
      ctx.strokeStyle = backdrop.textHex;
      ctx.globalAlpha = 0.18;
      ctx.lineWidth = 4.5 * s;
      ctx.beginPath();
      ctx.ellipse(cx, 224 * s, 86 * s, 102 * s, 0, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(186 * s, 312 * s);
      ctx.quadraticCurveTo(cx, 358 * s, 326 * s, 312 * s);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (config.headStyle === 'short') {
      ctx.fillStyle = hair.hex;
      ctx.beginPath();
      ctx.ellipse(cx, 174 * s, 92 * s, 60 * s, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(174 * s, 198 * s, 18 * s, 32 * s, -0.2, 0, Math.PI * 2);
      ctx.ellipse(338 * s, 198 * s, 18 * s, 32 * s, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (config.headStyle === 'side_part') {
      ctx.fillStyle = hair.hex;
      ctx.beginPath();
      ctx.ellipse(cx, 172 * s, 94 * s, 64 * s, -0.08, Math.PI * 0.92, Math.PI * 2.08);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(166 * s, 196 * s);
      ctx.quadraticCurveTo(222 * s, 134 * s, 344 * s, 166 * s);
      ctx.quadraticCurveTo(346 * s, 122 * s, 256 * s, 118 * s);
      ctx.quadraticCurveTo(166 * s, 124 * s, 166 * s, 196 * s);
      ctx.fill();
    } else if (config.headStyle === 'curly') {
      ctx.fillStyle = hair.hex;
      const puffs = [
        [188, 152, 34],
        [226, 130, 38],
        [268, 126, 38],
        [308, 140, 34],
        [334, 168, 30],
        [170, 182, 28],
      ];
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px * s, py * s, pr * s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (config.headStyle === 'classic_long' || config.headStyle === 'ponytail') {
      ctx.fillStyle = hair.hex;
      ctx.beginPath();
      ctx.ellipse(cx, 172 * s, 92 * s, 58 * s, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(216 * s, 166 * s, 52 * s, Math.PI * 0.95, Math.PI * 1.9);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(296 * s, 166 * s, 52 * s, Math.PI * 1.1, Math.PI * 2.05);
      ctx.fill();
    }

    // 6. Eyebrows
    ctx.strokeStyle = config.headStyle === 'hijab' ? '#3B2820' : hair.hex;
    ctx.lineWidth = 5 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(202 * s, 206 * s);
    ctx.quadraticCurveTo(218 * s, 199 * s, 234 * s, 205 * s);
    ctx.moveTo(278 * s, 205 * s);
    ctx.quadraticCurveTo(294 * s, 199 * s, 310 * s, 206 * s);
    ctx.stroke();

    // 7. Eyes
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(218 * s, 226 * s, 7.5 * s, 0, Math.PI * 2);
    ctx.arc(294 * s, 226 * s, 7.5 * s, 0, Math.PI * 2);
    ctx.fill();
    // Subtle catchlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(220.5 * s, 223.5 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.arc(296.5 * s, 223.5 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();

    // 8. Optional glasses
    if (config.glasses) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 4.5 * s;
      drawRoundedRect(ctx, 192 * s, 208 * s, 52 * s, 36 * s, 10 * s);
      ctx.stroke();
      drawRoundedRect(ctx, 268 * s, 208 * s, 52 * s, 36 * s, 10 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(244 * s, 224 * s);
      ctx.lineTo(268 * s, 224 * s);
      ctx.stroke();
    }

    // 9. Nose (subtle curved line)
    ctx.strokeStyle = skin.shadowHex;
    ctx.lineWidth = 4 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, 232 * s);
    ctx.quadraticCurveTo(264 * s, 250 * s, 253 * s, 255 * s);
    ctx.stroke();

    // 10. Warm calm smile
    ctx.strokeStyle = '#8A4F41';
    ctx.lineWidth = 5 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(232 * s, 274 * s);
    ctx.quadraticCurveTo(cx, 290 * s, 280 * s, 274 * s);
    ctx.stroke();
  }

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/**
 * Reads an uploaded image file and center-crops/resizes it to a square PNG data URL.
 * Re-encoding through canvas strips EXIF metadata and enforces compact dimensions.
 * Falls back safely to a validated FileReader data URL when image decoding/canvas isn't available.
 */
export function processProfilePhotoFile(
  file: File,
  outputSize = 512
): Promise<{ dataUrl?: string; error?: ProfilePhotoErrorCode }> {
  const check = validateProfilePhotoFile({
    name: file.name,
    type: file.type,
    size: file.size,
  });
  if (!check.valid) {
    return Promise.resolve({ error: check.error || 'invalid_type' });
  }

  return new Promise((resolve) => {
    if (typeof FileReader === 'undefined') {
      resolve({ error: 'decode_failed' });
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => resolve({ error: 'decode_failed' });
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!isSafeProfilePhotoUrl(rawUrl)) {
        resolve({ error: 'invalid_type' });
        return;
      }

      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve({ dataUrl: rawUrl });
        return;
      }

      const img = new Image();
      img.onerror = () => resolve({ dataUrl: rawUrl });
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = outputSize;
          canvas.height = outputSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: rawUrl });
            return;
          }
          const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
          if (!side || side <= 0) {
            resolve({ dataUrl: rawUrl });
            return;
          }
          const sx = Math.floor(((img.naturalWidth || img.width) - side) / 2);
          const sy = Math.floor(((img.naturalHeight || img.height) - side) / 2);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, outputSize, outputSize);
          // JPEG keeps compact localStorage footprint while still passing strict MIME checks
          const encoded = canvas.toDataURL('image/jpeg', 0.86);
          resolve({ dataUrl: isSafeProfilePhotoUrl(encoded) ? encoded : rawUrl });
        } catch {
          resolve({ dataUrl: rawUrl });
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
