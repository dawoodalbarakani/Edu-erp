export type PasswordStrengthLevel = 'weak' | 'fair' | 'good' | 'strong';

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  level: PasswordStrengthLevel;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
  };
  meetsEnterprisePolicy: boolean;
}

export const MIN_ENTERPRISE_PASSWORD_LENGTH = 12;

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const value = password || '';
  const checks = {
    minLength: value.length >= MIN_ENTERPRISE_PASSWORD_LENGTH,
    hasUpper: /[A-Z]/.test(value),
    hasLower: /[a-z]/.test(value),
    hasNumber: /[0-9]/.test(value),
    hasSymbol: /[^A-Za-z0-9]/.test(value),
  };

  let raw = 0;
  if (value.length >= 8) raw += 1;
  if (checks.minLength) raw += 1;
  if (checks.hasUpper && checks.hasLower) raw += 1;
  if (checks.hasNumber) raw += 1;
  if (checks.hasSymbol) raw += 1;

  const score = Math.min(4, Math.max(0, value.length === 0 ? 0 : raw - (raw === 5 ? 1 : 0))) as 0 | 1 | 2 | 3 | 4;
  const level: PasswordStrengthLevel =
    score >= 4 ? 'strong' : score === 3 ? 'good' : score === 2 ? 'fair' : 'weak';

  const meetsEnterprisePolicy =
    checks.minLength && checks.hasUpper && checks.hasLower && checks.hasNumber;

  return { score, level, checks, meetsEnterprisePolicy };
}

export function validateEmailAddress(email: string): boolean {
  const trimmed = (email || '').trim();
  if (!trimmed || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

/**
 * Only allow relative in-app redirect targets to prevent open-redirect attacks.
 */
export function isSafeRedirectPath(rawPath: string | null | undefined, fallback = '/'): string {
  if (!rawPath || typeof rawPath !== 'string') return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;
  if (trimmed.toLowerCase().includes('javascript:')) return fallback;
  return trimmed;
}

export function hasRequiredPermissions(
  userPermissions: ReadonlyArray<string>,
  requiredPermissions: ReadonlyArray<string>,
  role?: string
): boolean {
  if (!requiredPermissions || requiredPermissions.length === 0) return true;
  if (role === 'super_admin') return true;
  const set = new Set(userPermissions);
  if (set.has('*')) return true;
  return requiredPermissions.every((perm) => set.has(perm));
}

export function getAuthorizedBranchIds(
  userBranchIds: ReadonlyArray<string>,
  availableBranchIds: ReadonlyArray<string>,
  isSuperAdmin = false
): string[] {
  if (isSuperAdmin && userBranchIds.length === 0) {
    return [...availableBranchIds];
  }
  const allowed = new Set(userBranchIds);
  return availableBranchIds.filter((id) => allowed.has(id));
}

export function parseSessionDeviceLabel(userAgent?: string | null): string {
  if (!userAgent || !userAgent.trim()) return 'Web Browser';
  const ua = userAgent.toLowerCase();

  let browser = 'Browser';
  if (ua.includes('edg/')) browser = 'Edge';
  else if (ua.includes('chrome/') && !ua.includes('edg/')) browser = 'Chrome';
  else if (ua.includes('firefox/')) browser = 'Firefox';
  else if (ua.includes('safari/') && !ua.includes('chrome/')) browser = 'Safari';

  let os = 'Unknown Device';
  if (ua.includes('iphone')) os = 'iPhone';
  else if (ua.includes('ipad')) os = 'iPad';
  else if (ua.includes('android')) os = 'Android';
  else if (ua.includes('mac os x') || ua.includes('macintosh')) os = 'macOS';
  else if (ua.includes('windows')) os = 'Windows';
  else if (ua.includes('linux')) os = 'Linux';

  return `${browser} · ${os}`;
}

export function maskEmailAddress(email: string): string {
  const [local, domain] = (email || '').split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
}

export interface ErpCurrencyPreset {
  code: string;
  nameEn: string;
  nameAr: string;
  symbol: string;
  subUnit: string;
  defaultRate: number;
}

export const SUPPORTED_ERP_CURRENCIES: ReadonlyArray<ErpCurrencyPreset> = [
  { code: 'SAR', nameEn: 'Saudi Riyal', nameAr: 'ريال سعودي', symbol: 'SAR', subUnit: 'Halala', defaultRate: 1 },
  { code: 'USD', nameEn: 'US Dollar', nameAr: 'دولار أمريكي', symbol: '$', subUnit: 'Cent', defaultRate: 3.75 },
  { code: 'EUR', nameEn: 'Euro', nameAr: 'يورو', symbol: '€', subUnit: 'Cent', defaultRate: 4.05 },
  { code: 'AED', nameEn: 'UAE Dirham', nameAr: 'درهم إماراتي', symbol: 'AED', subUnit: 'Fils', defaultRate: 1.02 },
  { code: 'KWD', nameEn: 'Kuwaiti Dinar', nameAr: 'دينار كويتي', symbol: 'KWD', subUnit: 'Fils', defaultRate: 12.2 },
  { code: 'QAR', nameEn: 'Qatari Riyal', nameAr: 'ريال قطري', symbol: 'QAR', subUnit: 'Dirham', defaultRate: 1.03 },
  { code: 'EGP', nameEn: 'Egyptian Pound', nameAr: 'جنيه مصري', symbol: 'EGP', subUnit: 'Piastre', defaultRate: 0.08 },
  { code: 'GBP', nameEn: 'British Pound', nameAr: 'جنيه إسترليني', symbol: '£', subUnit: 'Penny', defaultRate: 4.75 },
];

export const ERP_TIMEZONE_PRESETS: ReadonlyArray<{ value: string; labelEn: string; labelAr: string }> = [
  { value: 'Asia/Riyadh', labelEn: 'Riyadh (UTC+03:00)', labelAr: 'الرياض (UTC+03:00)' },
  { value: 'Asia/Dubai', labelEn: 'Dubai (UTC+04:00)', labelAr: 'دبي (UTC+04:00)' },
  { value: 'Asia/Kuwait', labelEn: 'Kuwait (UTC+03:00)', labelAr: 'الكويت (UTC+03:00)' },
  { value: 'Asia/Qatar', labelEn: 'Doha (UTC+03:00)', labelAr: 'الدوحة (UTC+03:00)' },
  { value: 'Africa/Cairo', labelEn: 'Cairo (UTC+02:00)', labelAr: 'القاهرة (UTC+02:00)' },
  { value: 'Europe/London', labelEn: 'London (UTC+00:00)', labelAr: 'لندن (UTC+00:00)' },
  { value: 'UTC', labelEn: 'UTC (UTC+00:00)', labelAr: 'التوقيت العالمي (UTC)' },
];

export const ERP_WORK_WEEK_PRESETS: ReadonlyArray<{
  id: string;
  labelEn: string;
  labelAr: string;
  days: string[];
}> = [
  {
    id: 'sun-thu',
    labelEn: 'Sun – Thu (Middle East)',
    labelAr: 'الأحد – الخميس',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
  },
  {
    id: 'mon-fri',
    labelEn: 'Mon – Fri (International)',
    labelAr: 'الإثنين – الجمعة',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  },
];

export const LAST_FISCAL_YEAR_STORAGE_KEY = 'manara_erp_last_fiscal_year';
export const ERP_INITIAL_SETUP_STORAGE_KEY = 'manara_erp_initial_setup_v1';

export function validateSetupCode(code: string): boolean {
  const trimmed = (code || '').trim();
  return /^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/.test(trimmed);
}

export function validateUsernameOrEmail(identifier: string): boolean {
  const trimmed = (identifier || '').trim();
  if (!trimmed || trimmed.length > 254) return false;
  if (trimmed.includes('@')) return validateEmailAddress(trimmed);
  return /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/.test(trimmed);
}

export function validateFiscalYearRange(startDate: string, endDate: string): boolean {
  if (!startDate || !endDate) return false;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false;
  return start.getTime() < end.getTime();
}

export function generateMonthlyFinancialPeriods(startDate: string, endDate: string): Array<{
  code: string;
  startDate: string;
  endDate: string;
}> {
  if (!validateFiscalYearRange(startDate, endDate)) return [];
  const start = new Date(startDate);
  const end = new Date(endDate);
  const periods: Array<{ code: string; startDate: string; endDate: string }> = [];
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  let guard = 0;

  while (cursor.getTime() <= end.getTime() && guard < 24) {
    guard += 1;
    const year = cursor.getUTCFullYear();
    const month = cursor.getUTCMonth();
    const periodStart = new Date(Math.max(cursor.getTime(), start.getTime()));
    const monthEnd = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999));
    const periodEnd = new Date(Math.min(monthEnd.getTime(), end.getTime()));
    const monthNum = String(month + 1).padStart(2, '0');
    periods.push({
      code: `${year}-${monthNum}`,
      startDate: periodStart.toISOString(),
      endDate: periodEnd.toISOString(),
    });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return periods;
}

export interface MinimalOrgOption {
  id: string;
}

export interface MinimalBranchOption {
  id: string;
  organizationId: string;
}

export interface MinimalFiscalYearOption {
  id: string;
  organizationId: string;
  code: string;
  startDate: string;
  endDate: string;
  isClosed?: boolean;
}

/**
 * Resolves initial login selections:
 * - Organization defaults to the first available organization.
 * - Branch defaults to the first branch belonging to the selected organization.
 * - Financial year defaults to the last used year (if valid for the org),
 *   otherwise the year covering `referenceDate` (or matching its calendar year),
 *   otherwise the first available year for the org.
 */
export function resolveDefaultLoginContext(params: {
  organizations: ReadonlyArray<MinimalOrgOption>;
  branches: ReadonlyArray<MinimalBranchOption>;
  fiscalYears: ReadonlyArray<MinimalFiscalYearOption>;
  lastUsedFiscalYear?: string | null;
  referenceDate?: Date;
}): {
  organizationId: string;
  branchId: string;
  fiscalYearId: string;
} {
  const { organizations, branches, fiscalYears, lastUsedFiscalYear, referenceDate = new Date() } = params;
  const organizationId = organizations[0]?.id ?? '';
  const orgBranches = branches.filter((b) => !organizationId || b.organizationId === organizationId);
  const branchId = orgBranches[0]?.id ?? branches[0]?.id ?? '';

  const orgYears = fiscalYears.filter((fy) => !organizationId || fy.organizationId === organizationId);
  const candidates = orgYears.length > 0 ? orgYears : fiscalYears;

  let fiscalYearId = '';
  if (lastUsedFiscalYear) {
    const matchedLast = candidates.find((fy) => fy.id === lastUsedFiscalYear || fy.code === lastUsedFiscalYear);
    if (matchedLast) fiscalYearId = matchedLast.id;
  }

  if (!fiscalYearId) {
    const nowMs = referenceDate.getTime();
    const activeRange = candidates.find((fy) => {
      const start = new Date(fy.startDate).getTime();
      const end = new Date(fy.endDate).getTime();
      return !Number.isNaN(start) && !Number.isNaN(end) && nowMs >= start && nowMs <= end;
    });
    if (activeRange) fiscalYearId = activeRange.id;
  }

  if (!fiscalYearId) {
    const currentYearStr = String(referenceDate.getFullYear());
    const matchingCode = candidates.find((fy) => fy.code.includes(currentYearStr));
    if (matchingCode) fiscalYearId = matchingCode.id;
  }

  if (!fiscalYearId) {
    fiscalYearId = candidates[0]?.id ?? '';
  }

  return { organizationId, branchId, fiscalYearId };
}

