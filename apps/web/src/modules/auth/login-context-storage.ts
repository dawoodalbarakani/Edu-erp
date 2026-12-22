import type { BootstrapSetupPayload, LoginContextResponse } from '@manara/contracts';
import { ERP_INITIAL_SETUP_STORAGE_KEY, LAST_FISCAL_YEAR_STORAGE_KEY } from '@manara/domain';

export function getLastUsedFiscalYear(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LAST_FISCAL_YEAR_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLastUsedFiscalYear(value: string): void {
  if (typeof window === 'undefined' || !value.trim()) return;
  try {
    window.localStorage.setItem(LAST_FISCAL_YEAR_STORAGE_KEY, value.trim());
  } catch {
    // ignore storage quota errors
  }
}

export function buildPreviewLoginContext(): LoginContextResponse {
  const saved = loadSavedSetupContext();
  if (saved) return saved;

  const currentYear = new Date().getFullYear();
  const prevYear = currentYear - 1;
  return {
    needsBootstrap: false,
    organizations: [
      {
        id: 'org-manara-main',
        code: 'MNR-HQ',
        nameEn: 'Manara Educational Group',
        nameAr: 'مجموعة منارة التعليمية',
        defaultLanguage: 'ar',
        defaultCurrency: 'SAR',
      },
      {
        id: 'org-manara-intl',
        code: 'MNR-INTL',
        nameEn: 'Manara International Academy',
        nameAr: 'أكاديمية منارة الدولية',
        defaultLanguage: 'en',
        defaultCurrency: 'USD',
      },
    ],
    branches: [
      {
        id: 'br-riyadh',
        organizationId: 'org-manara-main',
        code: 'RYD-01',
        nameEn: 'Riyadh Main Campus',
        nameAr: 'فرع الرياض الرئيسي',
        cityEn: 'Riyadh',
        cityAr: 'الرياض',
      },
      {
        id: 'br-jeddah',
        organizationId: 'org-manara-main',
        code: 'JED-01',
        nameEn: 'Jeddah Campus',
        nameAr: 'فرع جدة',
        cityEn: 'Jeddah',
        cityAr: 'جدة',
      },
      {
        id: 'br-dammam',
        organizationId: 'org-manara-intl',
        code: 'DMM-01',
        nameEn: 'Dammam International Campus',
        nameAr: 'فرع الدمام الدولي',
        cityEn: 'Dammam',
        cityAr: 'الدمام',
      },
    ],
    fiscalYears: [
      {
        id: `fy-${currentYear}`,
        organizationId: 'org-manara-main',
        code: `FY-${currentYear}`,
        startDate: `${currentYear}-01-01`,
        endDate: `${currentYear}-12-31`,
        isClosed: false,
      },
      {
        id: `fy-${prevYear}`,
        organizationId: 'org-manara-main',
        code: `FY-${prevYear}`,
        startDate: `${prevYear}-01-01`,
        endDate: `${prevYear}-12-31`,
        isClosed: true,
      },
      {
        id: `fy-intl-${currentYear}`,
        organizationId: 'org-manara-intl',
        code: `FY-${currentYear}`,
        startDate: `${currentYear}-01-01`,
        endDate: `${currentYear}-12-31`,
        isClosed: false,
      },
    ],
    defaultCurrency: 'SAR',
    defaultLanguage: 'ar',
    enabledLanguages: ['ar', 'en'],
  };
}

export function loadSavedSetupContext(): LoginContextResponse | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ERP_INITIAL_SETUP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LoginContextResponse;
    if (!parsed || !Array.isArray(parsed.organizations) || parsed.organizations.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Stores non-sensitive organization, branch, language, currency, and financial year
 * metadata from the first-time setup wizard. Passwords are NEVER stored locally.
 */
export function saveSetupContextSnapshot(payload: BootstrapSetupPayload): LoginContextResponse {
  const orgId = `org-${(payload.organization?.code || 'MAIN').trim().toLowerCase()}`;
  const branchId = `br-${(payload.mainBranch?.code || 'HQ').trim().toLowerCase()}`;
  const currentYear = new Date().getFullYear();
  const fyCode = (payload.fiscalYear?.code || `FY-${currentYear}`).trim().toUpperCase();
  const fyId = `fy-${fyCode.toLowerCase()}`;
  const defaultLanguage: 'ar' | 'en' = payload.defaultLanguage === 'en' ? 'en' : 'ar';
  const defaultCurrency = (payload.defaultCurrency || 'SAR').trim().toUpperCase();
  const enabledLanguages: Array<'ar' | 'en'> =
    Array.isArray(payload.languages) && payload.languages.length > 0 ? payload.languages : ['ar', 'en'];

  const snapshot: LoginContextResponse = {
    needsBootstrap: false,
    organizations: [
      {
        id: orgId,
        code: (payload.organization?.code || 'MNR-HQ').trim().toUpperCase(),
        nameEn: (payload.organization?.nameEn || 'Main Organization').trim(),
        nameAr: (payload.organization?.nameAr || 'المؤسسة الرئيسية').trim(),
        defaultLanguage,
        defaultCurrency,
      },
    ],
    branches: [
      {
        id: branchId,
        organizationId: orgId,
        code: (payload.mainBranch?.code || 'BR-MAIN').trim().toUpperCase(),
        nameEn: (payload.mainBranch?.nameEn || 'Main Branch').trim(),
        nameAr: (payload.mainBranch?.nameAr || 'الفرع الرئيسي').trim(),
        cityEn: (payload.mainBranch?.cityEn || '').trim(),
        cityAr: (payload.mainBranch?.cityAr || '').trim(),
      },
    ],
    fiscalYears: [
      {
        id: fyId,
        organizationId: orgId,
        code: fyCode,
        startDate: payload.fiscalYear?.startDate || `${currentYear}-01-01`,
        endDate: payload.fiscalYear?.endDate || `${currentYear}-12-31`,
        isClosed: false,
      },
    ],
    defaultCurrency,
    defaultLanguage,
    enabledLanguages,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ERP_INITIAL_SETUP_STORAGE_KEY, JSON.stringify(snapshot));
      window.localStorage.setItem(LAST_FISCAL_YEAR_STORAGE_KEY, fyCode);
    } catch {
      // ignore storage errors
    }
  }

  return snapshot;
}
