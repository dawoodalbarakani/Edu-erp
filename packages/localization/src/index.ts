import type { Language } from '@momken/shared';

export interface TranslationOverrideRecord {
  tenantId: string;
  key: string;
  moduleCode: string;
  en: string;
  ar: string;
}

export interface SystemMessageCatalogItem {
  code: string;
  severity: 'info' | 'success' | 'warning' | 'error';
  moduleCode: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
}

export const CORE_SYSTEM_MESSAGES: SystemMessageCatalogItem[] = [
  {
    code: 'ERR_RBAC_DENIED',
    severity: 'error',
    moduleCode: 'core.security',
    titleEn: 'Permission Denied',
    titleAr: 'صلاحية غير كافية',
    bodyEn: 'Your role or group does not have access to execute this action.',
    bodyAr: 'لا يملك دورك أو مجموعتك صلاحية تنفيذ هذا الإجراء.',
  },
  {
    code: 'ERR_TENANT_ISOLATION',
    severity: 'error',
    moduleCode: 'core.identity',
    titleEn: 'Tenant Scope Violation',
    titleAr: 'تجاوز نطاق المستأجر',
    bodyEn: 'Requested record belongs to another tenant or branch boundary.',
    bodyAr: 'السجل المطلوب يتبع مستأجراً أو فرعاً آخر.',
  },
  {
    code: 'ERR_WORKFLOW_INVALID',
    severity: 'warning',
    moduleCode: 'core.workflows',
    titleEn: 'Workflow Transition Blocked',
    titleAr: 'تعذر انتقال سير العمل',
    bodyEn: 'Current record state or guard rule does not allow this transition.',
    bodyAr: 'حالة السجل الحالية أو قاعدة التحقق تمنع هذا الانتقال.',
  },
];

export class LocalizationRegistry {
  private readonly bundles = new Map<string, Record<Language, Record<string, string>>>();

  registerNamespace(namespace: string, bundles: Record<Language, Record<string, string>>): void {
    const existing = this.bundles.get(namespace) ?? { en: {}, ar: {} };
    this.bundles.set(namespace, {
      en: { ...existing.en, ...bundles.en },
      ar: { ...existing.ar, ...bundles.ar },
    });
  }

  translate(
    namespace: string,
    key: string,
    language: Language,
    overrides: TranslationOverrideRecord[] = [],
    tenantId?: string,
    fallback?: string
  ): string {
    const override = overrides.find(
      (o) => o.key === `${namespace}.${key}` && (!tenantId || o.tenantId === tenantId)
    );
    if (override) {
      return language === 'ar' ? override.ar : override.en;
    }
    const ns = this.bundles.get(namespace);
    const val = ns?.[language]?.[key] ?? ns?.en?.[key];
    return val ?? fallback ?? key;
  }

  resolveMessage(
    code: string,
    language: Language,
    customCatalog: SystemMessageCatalogItem[] = []
  ): { title: string; body: string; severity: SystemMessageCatalogItem['severity'] } {
    const item =
      customCatalog.find((m) => m.code === code) ??
      CORE_SYSTEM_MESSAGES.find((m) => m.code === code);
    if (!item) {
      return { title: code, body: '', severity: 'info' };
    }
    return {
      title: language === 'ar' ? item.titleAr : item.titleEn,
      body: language === 'ar' ? item.bodyAr : item.bodyEn,
      severity: item.severity,
    };
  }
}

export function getDirectionForLanguage(language: Language): 'rtl' | 'ltr' {
  return language === 'ar' ? 'rtl' : 'ltr';
}
