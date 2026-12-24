'use client';

import * as React from 'react';
import { toast } from 'sonner';
import type { SystemRole } from '@manara/domain';
import { erpApi, getAccessToken } from '@manara/api-client';
import {
  advanceApprovalRequest,
  allocateNextSequence,
  analyzeTemplateInterpolation,
  buildSettingsBundle,
  buildVariablesMap,
  canPerformModuleAction,
  coerceConfigValue,
  createInitialCoreSnapshot,
  interpolateTemplateVars,
  mergeCoreNavigation,
  parseAndValidateCsvImport,
  REDACTED_SECRET_MARKER,
  resolveConfigEntry,
  resolveEffectivePermissions,
  validateConfigEntry,
  validateGlobalVariableEntry,
  validateSettingsBundle,
  type ActionPermissionKey,
  type ApprovalRequestItem,
  type ApprovalWorkflowDef,
  type AuditDiffEntry,
  type BatchIoJobRecord,
  type CoreSnapshot,
  type CoreUserAccount,
  type GlobalConfigEntry,
  type GlobalVariableEntry,
  type LocalizationOverrideEntry,
  type NavigationMenuEntry,
  type NotificationRuleDef,
  type PrintDocumentType,
  type PrintTemplateDef,
  type SecurityPolicyConfig,
  type SequenceRule,
  type SettingsBundlePayload,
  type SystemLogEntry,
  type SystemMessageEntry,
  type TemplateInterpolationReport,
  type UserGroup,
  type CsvDryRunResult,
} from '@manara/core';
import { useErp } from '@/components/erp/store';

const CORE_STORAGE_KEY = 'manara_core_kernel_v1';

const LEGACY_NAV_LABEL_EN = new Set([
  'Executive Dashboard',
  'Organization & Branches',
  'Students & 360 Profile',
  'Guardians & Households',
  'Behavior & Counseling',
  'Health & Clinic',
  'Documents, Clearance & IDs',
  'Transfers & Lifecycle',
  'Academics & Timetable',
  'Examinations & Grades',
  'Finance & Accounting',
  'HR & Payroll',
  'Campus Operations',
  'Communication & Docs',
  'Identity, Groups & RBAC',
  'Modules, Menus & Sequences',
  'Config, Vars & Languages',
  'Workflows & Approvals',
  'Print Studio & Batch IO',
  'Notifications, Audit & Logs',
  'User Portals',
  'Reports & Analytics',
  'Layout, Theme & Settings',
]);

const LEGACY_NAV_LABEL_AR = new Set([
  'لوحة القيادة',
  'المؤسسة والفروع',
  'دليل الطلاب وملف 360',
  'أولياء الأمور والأسر',
  'السلوك والإرشاد',
  'الصحة والعيادة',
  'الوثائق والشهادات والبطاقات',
  'التنقلات والترفيع والتخرج',
  'القبول والتسجيل',
  'المناهج والجدول',
  'الحضور والغياب',
  'الاختبارات والنتائج',
  'الرسوم والمحاسبة',
  'الموارد البشرية والرواتب',
  'الخدمات المساندة',
  'التواصل والوثائق',
  'المستخدمون والمجموعات والصلاحيات',
  'الوحدات والقوائم والتسلسلات',
  'الإعدادات والمتغيرات واللغات',
  'سير العمل والاعتمادات',
  'استوديو الطباعة والاستيراد',
  'الإشعارات والتدقيق والسجلات',
  'بوابات المستخدمين',
  'التقارير والتحليلات',
  'التصميم والمظهر والإعدادات',
]);

function loadInitialCoreState(): CoreSnapshot {
  if (typeof window === 'undefined') return createInitialCoreSnapshot();
  try {
    const raw = window.localStorage.getItem(CORE_STORAGE_KEY);
    if (!raw) return createInitialCoreSnapshot();
    const parsed = JSON.parse(raw) as Partial<CoreSnapshot>;
    const base = createInitialCoreSnapshot();
    const defaultByCode = new Map(base.navigation.map((item) => [item.code, item]));
    const navigation = Array.isArray(parsed.navigation)
      ? mergeCoreNavigation(
          parsed.navigation.map((item) => {
            const next = defaultByCode.get(item.code);
            if (!next) return item;
            const labelEn = LEGACY_NAV_LABEL_EN.has(item.labelEn) ? next.labelEn : item.labelEn;
            const labelAr = LEGACY_NAV_LABEL_AR.has(item.labelAr) ? next.labelAr : item.labelAr;
            if (labelEn !== item.labelEn || labelAr !== item.labelAr) {
              return { ...item, labelEn, labelAr };
            }
            return item;
          }),
          base.navigation
        )
      : base.navigation;
    return {
      ...base,
      ...parsed,
      navigation,
    };
  } catch {
    return createInitialCoreSnapshot();
  }
}

interface CoreContextValue extends CoreSnapshot {
  effectivePermissions: Record<string, Set<ActionPermissionKey>>;
  isModuleEnabled: (moduleCode: string) => boolean;
  canPerform: (moduleCode: string, action: ActionPermissionKey) => boolean;
  resolveVar: (key: string, branchId?: string) => string;
  interpolate: (template: string, extraVars?: Record<string, string>) => string;
  analyzeTemplate: (template: string, branchId?: string, options?: { maskSecrets?: boolean }) => TemplateInterpolationReport;
  getConfigValue: <T = string | number | boolean | unknown>(key: string, branchId?: string) => T | undefined;
  getTranslationOverride: (key: string, fallback: string) => string;
  getPrintTemplate: (docType: PrintDocumentType) => PrintTemplateDef;
  toggleModuleStatus: (code: string, isActive: boolean) => void;
  updateNavigationItem: (id: string, patch: Partial<NavigationMenuEntry>) => void;
  moveNavigationItem: (id: string, direction: 'up' | 'down') => void;
  toggleActionStatus: (id: string, isActive: boolean) => void;
  saveUserAccount: (user: CoreUserAccount) => void;
  saveUserGroup: (group: UserGroup) => void;
  toggleRoleActionPermission: (role: SystemRole, moduleCode: string, action: ActionPermissionKey) => void;
  toggleGroupActionPermission: (groupId: string, moduleCode: string, action: ActionPermissionKey) => void;
  revokeUserSession: (sessionId: string) => void;
  updateSecurityPolicy: (patch: Partial<SecurityPolicyConfig>) => void;
  saveSequenceRule: (rule: SequenceRule) => void;
  allocateSequenceNumber: (key: string, branchCode?: string) => string;
  saveGlobalConfig: (entry: GlobalConfigEntry) => boolean;
  deleteGlobalConfig: (key: string) => boolean;
  saveGlobalVariable: (entry: GlobalVariableEntry) => boolean;
  deleteGlobalVariable: (key: string) => boolean;
  saveLocalizationOverride: (entry: LocalizationOverrideEntry) => void;
  deleteLocalizationOverride: (key: string) => void;
  saveSystemMessage: (entry: SystemMessageEntry) => void;
  deleteSystemMessage: (code: string) => void;
  exportSettingsBundle: () => SettingsBundlePayload;
  importSettingsBundle: (raw: unknown) => { ok: boolean; errors: string[] };
  saveWorkflow: (wf: ApprovalWorkflowDef) => void;
  decideApprovalRequest: (requestId: string, decision: 'approved' | 'rejected', comment: string) => void;
  updatePrintTemplate: (code: PrintDocumentType, patch: Partial<PrintTemplateDef>) => void;
  saveNotificationRule: (rule: NotificationRuleDef) => void;
  runBatchCsvDryRun: (input: {
    entityType: BatchIoJobRecord['entityType'];
    fileName: string;
    csvText: string;
    requiredFields: string[];
    uniqueField?: string;
    commit?: boolean;
  }) => CsvDryRunResult;
  resetCoreKernel: () => void;
}

const CoreContext = React.createContext<CoreContextValue | null>(null);

export function CoreProvider({ children }: { children: React.ReactNode }) {
  const { activeRole, selectedBranchId, language, roleMatrix } = useErp();
  const [state, setState] = React.useState<CoreSnapshot>(loadInitialCoreState);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(CORE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const activeUserGroups = React.useMemo(() => {
    const matchedUser = state.users.find((u) => u.primaryRole === activeRole);
    return matchedUser ? matchedUser.groupIds : [];
  }, [activeRole, state.users]);

  const effectivePermissions = React.useMemo(
    () =>
      resolveEffectivePermissions({
        role: activeRole,
        userGroupIds: activeUserGroups,
        roleGrants: state.roleGrants,
        groups: state.groups,
        modules: state.modules,
      }),
    [activeRole, activeUserGroups, state.groups, state.modules, state.roleGrants]
  );

  const actorLabel = React.useMemo(() => {
    const meta = roleMatrix.find((r) => r.role === activeRole);
    return meta ? meta.labelEn : activeRole;
  }, [activeRole, roleMatrix]);

  const appendAuditAndLog = React.useCallback(
    (
      prev: CoreSnapshot,
      params: {
        action: string;
        moduleCode: string;
        entityType: string;
        entityId: string;
        summaryEn: string;
        summaryAr: string;
        beforeJson: Record<string, unknown>;
        afterJson: Record<string, unknown>;
        path: string;
      }
    ): { auditDiffs: AuditDiffEntry[]; systemLogs: SystemLogEntry[] } => {
      const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const corr = `corr-${Math.random().toString(16).slice(2, 8)}`;
      const auditEntry: AuditDiffEntry = {
        id: `adiff-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: ts,
        actorName: actorLabel,
        actorRole: activeRole,
        action: params.action,
        moduleCode: params.moduleCode,
        entityType: params.entityType,
        entityId: params.entityId,
        branchId: selectedBranchId,
        correlationId: corr,
        summaryEn: params.summaryEn,
        summaryAr: params.summaryAr,
        beforeJson: params.beforeJson,
        afterJson: params.afterJson,
      };
      const logEntry: SystemLogEntry = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: `${ts}:00`,
        level: 'info',
        moduleCode: params.moduleCode,
        correlationId: corr,
        method: 'PATCH',
        path: params.path,
        statusCode: 200,
        durationMs: 18,
        branchId: selectedBranchId,
        message: params.summaryEn,
      };
      return {
        auditDiffs: [auditEntry, ...prev.auditDiffs].slice(0, 80),
        systemLogs: [logEntry, ...prev.systemLogs].slice(0, 80),
      };
    },
    [activeRole, actorLabel, selectedBranchId]
  );

  const isModuleEnabled = React.useCallback(
    (moduleCode: string) => {
      const mod = state.modules.find((m) => m.code === moduleCode);
      return mod ? mod.isActive : true;
    },
    [state.modules]
  );

  const canPerform = React.useCallback(
    (moduleCode: string, action: ActionPermissionKey) =>
      canPerformModuleAction(effectivePermissions, moduleCode, action),
    [effectivePermissions]
  );

  const variablesMap = React.useMemo(
    () => buildVariablesMap(state.variables, selectedBranchId),
    [selectedBranchId, state.variables]
  );

  const resolveVar = React.useCallback(
    (key: string, branchId?: string) => {
      if (branchId && branchId !== selectedBranchId) {
        return buildVariablesMap(state.variables, branchId)[key] ?? '';
      }
      return variablesMap[key] ?? '';
    },
    [selectedBranchId, state.variables, variablesMap]
  );

  const interpolate = React.useCallback(
    (template: string, extraVars?: Record<string, string>) =>
      interpolateTemplateVars(template, extraVars ? { ...variablesMap, ...extraVars } : variablesMap),
    [variablesMap]
  );

  const analyzeTemplate = React.useCallback(
    (template: string, branchId?: string, options?: { maskSecrets?: boolean }): TemplateInterpolationReport => {
      const targetMap = buildVariablesMap(state.variables, branchId ?? selectedBranchId, {
        maskSecrets: options?.maskSecrets ?? true,
      });
      return analyzeTemplateInterpolation(template, targetMap);
    },
    [selectedBranchId, state.variables]
  );

  const getConfigValue = React.useCallback(
    <T = string | number | boolean | unknown>(key: string, branchId?: string): T | undefined => {
      const entry = resolveConfigEntry(state.configs, key, branchId ?? selectedBranchId);
      return coerceConfigValue(entry) as T | undefined;
    },
    [selectedBranchId, state.configs]
  );

  const getTranslationOverride = React.useCallback(
    (key: string, fallback: string) => {
      const found = state.localizationOverrides.find((l) => l.key === key);
      if (!found) return fallback;
      const val = language === 'ar' ? found.ar : found.en;
      return val.trim() ? val : fallback;
    },
    [language, state.localizationOverrides]
  );

  const getPrintTemplate = React.useCallback(
    (docType: PrintDocumentType): PrintTemplateDef =>
      state.printTemplates.find((p) => p.code === docType) ?? state.printTemplates[0],
    [state.printTemplates]
  );

  const toggleModuleStatus = React.useCallback(
    (code: string, isActive: boolean) => {
      const target = state.modules.find((m) => m.code === code);
      if (!target) return;
      if (target.isCoreLocked && !isActive) {
        toast.error(language === 'ar' ? 'لا يمكن تعطيل الوحدة الأساسية للنظام' : 'Core system module is locked and cannot be disabled');
        return;
      }
      setState((prev) => {
        const obs = appendAuditAndLog(prev, {
          action: isActive ? 'ENABLE_MODULE' : 'DISABLE_MODULE',
          moduleCode: 'core',
          entityType: 'ErpModule',
          entityId: code,
          summaryEn: `${isActive ? 'Enabled' : 'Disabled'} module ${target.nameEn}`,
          summaryAr: `${isActive ? 'تفعيل' : 'تعطيل'} وحدة ${target.nameAr}`,
          beforeJson: { isActive: target.isActive },
          afterJson: { isActive },
          path: `/api/v1/core/modules/${code}`,
        });
        return {
          ...prev,
          modules: prev.modules.map((m) => (m.code === code ? { ...m, isActive } : m)),
          ...obs,
        };
      });
      toast.success(
        language === 'ar'
          ? `${isActive ? 'تم تفعيل' : 'تم تعطيل'} ${target.nameAr}`
          : `${target.nameEn} ${isActive ? 'enabled' : 'disabled'}`
      );
    },
    [appendAuditAndLog, language, state.modules]
  );

  const updateNavigationItem = React.useCallback(
    (id: string, patch: Partial<NavigationMenuEntry>) => {
      setState((prev) => ({
        ...prev,
        navigation: prev.navigation.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      }));
      toast.success(language === 'ar' ? 'تم تحديث عنصر القائمة' : 'Navigation item updated');
    },
    [language]
  );

  const moveNavigationItem = React.useCallback((id: string, direction: 'up' | 'down') => {
    setState((prev) => {
      const sorted = [...prev.navigation].sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = sorted.findIndex((n) => n.id === id);
      if (idx < 0) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
      const currentOrder = sorted[idx].sortOrder;
      sorted[idx] = { ...sorted[idx], sortOrder: sorted[swapIdx].sortOrder };
      sorted[swapIdx] = { ...sorted[swapIdx], sortOrder: currentOrder };
      return { ...prev, navigation: sorted };
    });
  }, []);

  const toggleActionStatus = React.useCallback(
    (id: string, isActive: boolean) => {
      setState((prev) => ({
        ...prev,
        actions: prev.actions.map((a) => (a.id === id ? { ...a, isActive } : a)),
      }));
      toast.success(language === 'ar' ? 'تم تحديث حالة الإجراء' : 'System action updated');
    },
    [language]
  );

  const saveUserAccount = React.useCallback(
    (user: CoreUserAccount) => {
      setState((prev) => {
        const exists = prev.users.some((u) => u.id === user.id);
        const oldUser = prev.users.find((u) => u.id === user.id);
        const obs = appendAuditAndLog(prev, {
          action: exists ? 'UPDATE_USER' : 'CREATE_USER',
          moduleCode: 'core',
          entityType: 'UserAccount',
          entityId: user.email,
          summaryEn: `${exists ? 'Updated' : 'Created'} user account ${user.displayNameEn}`,
          summaryAr: `${exists ? 'تحديث' : 'إنشاء'} حساب المستخدم ${user.displayNameAr}`,
          beforeJson: oldUser ? { primaryRole: oldUser.primaryRole, groupIds: oldUser.groupIds, branchIds: oldUser.branchIds, status: oldUser.status } : {},
          afterJson: { primaryRole: user.primaryRole, groupIds: user.groupIds, branchIds: user.branchIds, status: user.status },
          path: '/api/v1/core/users',
        });
        return {
          ...prev,
          users: exists ? prev.users.map((u) => (u.id === user.id ? user : u)) : [user, ...prev.users],
          ...obs,
        };
      });
      toast.success(language === 'ar' ? 'تم حفظ حساب المستخدم' : 'User account saved');
    },
    [appendAuditAndLog, language]
  );

  const saveUserGroup = React.useCallback(
    (group: UserGroup) => {
      setState((prev) => {
        const exists = prev.groups.some((g) => g.id === group.id);
        return {
          ...prev,
          groups: exists ? prev.groups.map((g) => (g.id === group.id ? group : g)) : [group, ...prev.groups],
        };
      });
      toast.success(language === 'ar' ? 'تم حفظ المجموعة' : 'Security group saved');
    },
    [language]
  );

  const toggleRoleActionPermission = React.useCallback(
    (role: SystemRole, moduleCode: string, action: ActionPermissionKey) => {
      if (role === 'super_admin') return;
      setState((prev) => {
        const grant = prev.roleGrants.find((rg) => rg.role === role);
        const current = new Set(grant?.permissions[moduleCode] ?? []);
        const nextEnabled = !current.has(action);
        if (nextEnabled) current.add(action);
        else current.delete(action);

        const obs = appendAuditAndLog(prev, {
          action: 'UPDATE_ROLE_PERMISSION',
          moduleCode: 'core',
          entityType: 'RolePermission',
          entityId: `${role}.${moduleCode}.${action}`,
          summaryEn: `${nextEnabled ? 'Granted' : 'Revoked'} ${moduleCode}.${action} on ${role}`,
          summaryAr: `${nextEnabled ? 'منح' : 'إلغاء'} ${moduleCode}.${action} للدور ${role}`,
          beforeJson: { enabled: !nextEnabled },
          afterJson: { enabled: nextEnabled },
          path: '/api/v1/core/permissions/role',
        });

        return {
          ...prev,
          roleGrants: prev.roleGrants.map((rg) =>
            rg.role === role
              ? { ...rg, permissions: { ...rg.permissions, [moduleCode]: Array.from(current) } }
              : rg
          ),
          ...obs,
        };
      });
    },
    [appendAuditAndLog]
  );

  const toggleGroupActionPermission = React.useCallback(
    (groupId: string, moduleCode: string, action: ActionPermissionKey) => {
      setState((prev) => ({
        ...prev,
        groups: prev.groups.map((grp) => {
          if (grp.id !== groupId) return grp;
          const current = new Set(grp.permissions[moduleCode] ?? []);
          if (current.has(action)) current.delete(action);
          else current.add(action);
          return {
            ...grp,
            permissions: { ...grp.permissions, [moduleCode]: Array.from(current) },
          };
        }),
      }));
    },
    []
  );

  const revokeUserSession = React.useCallback(
    (sessionId: string) => {
      setState((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        const obs = appendAuditAndLog(prev, {
          action: 'REVOKE_SESSION',
          moduleCode: 'core',
          entityType: 'Session',
          entityId: sessionId,
          summaryEn: `Revoked session for ${target?.userEmail || sessionId}`,
          summaryAr: `إنهاء الجلسة النشطة للمستخدم ${target?.userEmail || sessionId}`,
          beforeJson: { status: 'active' },
          afterJson: { status: 'revoked' },
          path: `/api/v1/core/sessions/${sessionId}/revoke`,
        });
        return {
          ...prev,
          sessions: prev.sessions.map((s) => (s.id === sessionId ? { ...s, status: 'revoked' } : s)),
          ...obs,
        };
      });
      toast.success(language === 'ar' ? 'تم إنهاء الجلسة فوراً' : 'Session revoked');
    },
    [appendAuditAndLog, language]
  );

  const updateSecurityPolicy = React.useCallback(
    (patch: Partial<SecurityPolicyConfig>) => {
      setState((prev) => {
        const nextPolicy = { ...prev.securityPolicy, ...patch };
        const obs = appendAuditAndLog(prev, {
          action: 'UPDATE_SECURITY_POLICY',
          moduleCode: 'core',
          entityType: 'SecurityPolicy',
          entityId: 'org-policy',
          summaryEn: 'Updated institution password and session policy',
          summaryAr: 'تحديث سياسة كلمات المرور والجلسات الأمنية',
          beforeJson: prev.securityPolicy as unknown as Record<string, unknown>,
          afterJson: nextPolicy as unknown as Record<string, unknown>,
          path: '/api/v1/core/security-policy',
        });
        return { ...prev, securityPolicy: nextPolicy, ...obs };
      });
      toast.success(language === 'ar' ? 'تم تحديث السياسة الأمنية' : 'Security policy updated');
    },
    [appendAuditAndLog, language]
  );

  const saveSequenceRule = React.useCallback(
    (rule: SequenceRule) => {
      setState((prev) => {
        const oldRule = prev.sequences.find((s) => s.key === rule.key);
        const obs = appendAuditAndLog(prev, {
          action: 'UPDATE_SEQUENCE',
          moduleCode: 'core',
          entityType: 'SequenceRule',
          entityId: rule.key,
          summaryEn: `Saved numbering pattern for ${rule.labelEn}`,
          summaryAr: `حفظ نمط الترقيم التلقائي (${rule.labelAr})`,
          beforeJson: oldRule ? { pattern: oldRule.pattern, currentValue: oldRule.currentValue, resetCycle: oldRule.resetCycle } : {},
          afterJson: { pattern: rule.pattern, currentValue: rule.currentValue, resetCycle: rule.resetCycle },
          path: '/api/v1/core/sequences',
        });
        const exists = prev.sequences.some((s) => s.id === rule.id || s.key === rule.key);
        return {
          ...prev,
          sequences: exists ? prev.sequences.map((s) => (s.key === rule.key ? rule : s)) : [...prev.sequences, rule],
          ...obs,
        };
      });
      toast.success(language === 'ar' ? 'تم حفظ قاعدة الترقيم' : 'Sequence rule saved');
    },
    [appendAuditAndLog, language]
  );

  const allocateSequenceNumber = React.useCallback(
    (key: string, branchCode = 'RYD'): string => {
      const rule = state.sequences.find((s) => s.key === key);
      if (!rule) return `${key.toUpperCase()}-${Date.now()}`;
      const { formatted, nextRule } = allocateNextSequence(rule, branchCode, new Date());
      setState((prev) => ({
        ...prev,
        sequences: prev.sequences.map((s) => (s.key === key ? nextRule : s)),
      }));
      return formatted;
    },
    [state.sequences]
  );

  const saveGlobalConfig = React.useCallback(
    (entry: GlobalConfigEntry): boolean => {
      const validation = validateConfigEntry(entry);
      if (!validation.valid) {
        toast.error(language === 'ar' ? validation.errorsAr[0] : validation.errorsEn[0]);
        return false;
      }
      const normalized: GlobalConfigEntry = {
        ...entry,
        key: entry.key.trim(),
        value: String(entry.value).trim(),
        branchId: entry.branchId || 'all',
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => {
        const prevItem = prev.configs.find((c) => c.key === normalized.key && c.branchId === normalized.branchId);
        const obs = appendAuditAndLog(prev, {
          action: prevItem ? 'UPDATE_CONFIG' : 'CREATE_CONFIG',
          moduleCode: 'core',
          entityType: 'GlobalConfig',
          entityId: normalized.key,
          summaryEn: `${prevItem ? 'Updated' : 'Created'} config ${normalized.key} = ${normalized.value}`,
          summaryAr: `${prevItem ? 'تحديث' : 'إنشاء'} الإعداد ${normalized.key} إلى ${normalized.value}`,
          beforeJson: prevItem ? { value: prevItem.value, branchId: prevItem.branchId } : {},
          afterJson: { value: normalized.value, branchId: normalized.branchId },
          path: '/api/v1/core/configs',
        });
        const exists = prev.configs.some((c) => c.id === normalized.id || (c.key === normalized.key && c.branchId === normalized.branchId));
        return {
          ...prev,
          configs: exists
            ? prev.configs.map((c) =>
                c.id === normalized.id || (c.key === normalized.key && c.branchId === normalized.branchId)
                  ? { ...normalized, isSystem: c.isSystem ?? normalized.isSystem }
                  : c
              )
            : [normalized, ...prev.configs],
          ...obs,
        };
      });
      if (getAccessToken()) {
        void erpApi.core.saveConfig(normalized as unknown as Record<string, unknown>).catch(() => undefined);
      }
      toast.success(language === 'ar' ? 'تم حفظ الإعداد العام' : 'Global configuration updated');
      return true;
    },
    [appendAuditAndLog, language]
  );

  const deleteGlobalConfig = React.useCallback(
    (key: string): boolean => {
      const target = state.configs.find((c) => c.key === key);
      if (!target) return false;
      if (target.isSystem) {
        toast.error(language === 'ar' ? 'هذا الإعداد أساسي ومحمي من الحذف' : 'System configuration is protected and cannot be deleted');
        return false;
      }
      setState((prev) => {
        const obs = appendAuditAndLog(prev, {
          action: 'DELETE_CONFIG',
          moduleCode: 'core',
          entityType: 'GlobalConfig',
          entityId: key,
          summaryEn: `Deleted config ${key}`,
          summaryAr: `حذف الإعداد ${key}`,
          beforeJson: { value: target.value, category: target.category },
          afterJson: {},
          path: `/api/v1/core/configs/${key}`,
        });
        return {
          ...prev,
          configs: prev.configs.filter((c) => c.key !== key),
          ...obs,
        };
      });
      if (getAccessToken()) {
        void erpApi.core.deleteConfig(key).catch(() => undefined);
      }
      toast.success(language === 'ar' ? 'تم حذف الإعداد العام' : 'Global configuration deleted');
      return true;
    },
    [appendAuditAndLog, language, state.configs]
  );

  const saveGlobalVariable = React.useCallback(
    (entry: GlobalVariableEntry): boolean => {
      const validation = validateGlobalVariableEntry(entry);
      if (!validation.valid) {
        toast.error(language === 'ar' ? validation.errorsAr[0] : validation.errorsEn[0]);
        return false;
      }
      const normalized: GlobalVariableEntry = {
        ...entry,
        key: entry.key.trim(),
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => {
        const prevItem = prev.variables.find((v) => v.key === normalized.key);
        const preservedVal =
          normalized.isSecret && normalized.value === REDACTED_SECRET_MARKER && prevItem ? prevItem.value : normalized.value;
        const merged: GlobalVariableEntry = { ...normalized, value: preservedVal };
        const obs = appendAuditAndLog(prev, {
          action: prevItem ? 'UPDATE_VARIABLE' : 'CREATE_VARIABLE',
          moduleCode: 'core',
          entityType: 'GlobalVariable',
          entityId: merged.key,
          summaryEn: `${prevItem ? 'Updated' : 'Created'} variable {{${merged.key}}}`,
          summaryAr: `${prevItem ? 'تحديث' : 'إنشاء'} المتغير {{${merged.key}}}`,
          beforeJson: prevItem
            ? {
                value: prevItem.isSecret ? REDACTED_SECRET_MARKER : prevItem.value,
                overridesCount: Object.keys(prevItem.branchOverride ?? {}).length,
              }
            : {},
          afterJson: {
            value: merged.isSecret ? REDACTED_SECRET_MARKER : merged.value,
            overridesCount: Object.keys(merged.branchOverride ?? {}).length,
            isSecret: Boolean(merged.isSecret),
          },
          path: '/api/v1/core/variables',
        });
        const exists = prev.variables.some((v) => v.key === merged.key);
        return {
          ...prev,
          variables: exists ? prev.variables.map((v) => (v.key === merged.key ? merged : v)) : [merged, ...prev.variables],
          ...obs,
        };
      });
      if (getAccessToken()) {
        void erpApi.core.saveVariable(normalized as unknown as Record<string, unknown>).catch(() => undefined);
      }
      toast.success(language === 'ar' ? 'تم حفظ المتغير العام' : 'Global variable saved');
      return true;
    },
    [appendAuditAndLog, language]
  );

  const deleteGlobalVariable = React.useCallback(
    (key: string): boolean => {
      const target = state.variables.find((v) => v.key === key);
      if (!target) return false;
      setState((prev) => {
        const obs = appendAuditAndLog(prev, {
          action: 'DELETE_VARIABLE',
          moduleCode: 'core',
          entityType: 'GlobalVariable',
          entityId: key,
          summaryEn: `Deleted variable {{${key}}}`,
          summaryAr: `حذف المتغير {{${key}}}`,
          beforeJson: { value: target.isSecret ? REDACTED_SECRET_MARKER : target.value },
          afterJson: {},
          path: `/api/v1/core/variables/${key}`,
        });
        return {
          ...prev,
          variables: prev.variables.filter((v) => v.key !== key),
          ...obs,
        };
      });
      if (getAccessToken()) {
        void erpApi.core.deleteVariable(key).catch(() => undefined);
      }
      toast.success(language === 'ar' ? 'تم حذف المتغير العام' : 'Global variable deleted');
      return true;
    },
    [appendAuditAndLog, language, state.variables]
  );

  const saveLocalizationOverride = React.useCallback(
    (entry: LocalizationOverrideEntry) => {
      const normalized: LocalizationOverrideEntry = {
        ...entry,
        key: entry.key.trim(),
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => {
        const exists = prev.localizationOverrides.some((l) => l.key === normalized.key);
        return {
          ...prev,
          localizationOverrides: exists
            ? prev.localizationOverrides.map((l) => (l.key === normalized.key ? normalized : l))
            : [normalized, ...prev.localizationOverrides],
        };
      });
      if (getAccessToken()) {
        void erpApi.core.saveLocalization(normalized as unknown as Record<string, unknown>).catch(() => undefined);
      }
      toast.success(language === 'ar' ? 'تم حفظ الترجمة المخصصة' : 'Localization override saved');
    },
    [language]
  );

  const deleteLocalizationOverride = React.useCallback(
    (key: string) => {
      setState((prev) => ({
        ...prev,
        localizationOverrides: prev.localizationOverrides.filter((l) => l.key !== key),
      }));
      if (getAccessToken()) {
        void erpApi.core.deleteLocalization(key).catch(() => undefined);
      }
      toast.success(language === 'ar' ? 'تم حذف مفتاح الترجمة' : 'Localization override deleted');
    },
    [language]
  );

  const saveSystemMessage = React.useCallback(
    (entry: SystemMessageEntry) => {
      const normalized: SystemMessageEntry = { ...entry, code: entry.code.trim().toUpperCase() };
      setState((prev) => {
        const exists = prev.systemMessages.some((m) => m.code === normalized.code);
        return {
          ...prev,
          systemMessages: exists
            ? prev.systemMessages.map((m) => (m.code === normalized.code ? normalized : m))
            : [normalized, ...prev.systemMessages],
        };
      });
      if (getAccessToken()) {
        void erpApi.core.saveMessage(normalized as unknown as Record<string, unknown>).catch(() => undefined);
      }
      toast.success(language === 'ar' ? 'تم حفظ رسالة النظام' : 'System message saved');
    },
    [language]
  );

  const deleteSystemMessage = React.useCallback(
    (code: string) => {
      setState((prev) => ({
        ...prev,
        systemMessages: prev.systemMessages.filter((m) => m.code !== code),
      }));
      if (getAccessToken()) {
        void erpApi.core.deleteMessage(code).catch(() => undefined);
      }
      toast.success(language === 'ar' ? 'تم حذف رسالة النظام' : 'System message deleted');
    },
    [language]
  );

  const exportSettingsBundle = React.useCallback((): SettingsBundlePayload => {
    return buildSettingsBundle(state);
  }, [state]);

  const importSettingsBundle = React.useCallback(
    (raw: unknown): { ok: boolean; errors: string[] } => {
      const validated = validateSettingsBundle(raw);
      if (!validated.valid || !validated.bundle) {
        return { ok: false, errors: language === 'ar' ? validated.errorsAr : validated.errorsEn };
      }
      const { bundle } = validated;
      setState((prev) => {
        const nextConfigs = [...prev.configs];
        for (const cfg of bundle.configs) {
          const idx = nextConfigs.findIndex((c) => c.key === cfg.key && c.branchId === cfg.branchId);
          if (idx >= 0) nextConfigs[idx] = { ...cfg, isSystem: nextConfigs[idx].isSystem ?? cfg.isSystem };
          else nextConfigs.push(cfg);
        }
        const nextVars = [...prev.variables];
        for (const v of bundle.variables) {
          const idx = nextVars.findIndex((existing) => existing.key === v.key);
          if (idx >= 0) {
            const existing = nextVars[idx];
            const preservedVal = v.isSecret && v.value === REDACTED_SECRET_MARKER ? existing.value : v.value;
            nextVars[idx] = { ...v, value: preservedVal };
          } else {
            nextVars.push(v);
          }
        }
        const nextLocs = [...prev.localizationOverrides];
        for (const l of bundle.localizationOverrides) {
          const idx = nextLocs.findIndex((existing) => existing.key === l.key);
          if (idx >= 0) nextLocs[idx] = l;
          else nextLocs.unshift(l);
        }
        const nextMsgs = [...prev.systemMessages];
        for (const m of bundle.systemMessages) {
          const idx = nextMsgs.findIndex((existing) => existing.code === m.code);
          if (idx >= 0) nextMsgs[idx] = m;
          else nextMsgs.unshift(m);
        }
        const obs = appendAuditAndLog(prev, {
          action: 'IMPORT_SETTINGS_BUNDLE',
          moduleCode: 'core',
          entityType: 'SettingsBundle',
          entityId: 'bundle-v1',
          summaryEn: `Imported ${bundle.configs.length} configs, ${bundle.variables.length} variables, ${bundle.localizationOverrides.length} overrides, ${bundle.systemMessages.length} messages`,
          summaryAr: `استيراد ${bundle.configs.length} إعداداً، ${bundle.variables.length} متغيراً، ${bundle.localizationOverrides.length} ترجمة، ${bundle.systemMessages.length} رسالة`,
          beforeJson: {},
          afterJson: {
            configs: bundle.configs.length,
            variables: bundle.variables.length,
            overrides: bundle.localizationOverrides.length,
            messages: bundle.systemMessages.length,
          },
          path: '/api/v1/core/settings/import',
        });
        return {
          ...prev,
          configs: nextConfigs,
          variables: nextVars,
          localizationOverrides: nextLocs,
          systemMessages: nextMsgs,
          securityPolicy: bundle.securityPolicy ?? prev.securityPolicy,
          ...obs,
        };
      });
      if (getAccessToken()) {
        void erpApi.core.importSettings(bundle as unknown as Record<string, unknown>).catch(() => undefined);
      }
      toast.success(
        language === 'ar' ? 'تم استيراد حزمة الإعدادات بنجاح' : 'Settings bundle imported successfully'
      );
      return { ok: true, errors: [] };
    },
    [appendAuditAndLog, language]
  );

  const saveWorkflow = React.useCallback(
    (wf: ApprovalWorkflowDef) => {
      setState((prev) => {
        const exists = prev.workflows.some((w) => w.id === wf.id || w.code === wf.code);
        return {
          ...prev,
          workflows: exists ? prev.workflows.map((w) => (w.id === wf.id ? wf : w)) : [wf, ...prev.workflows],
        };
      });
      toast.success(language === 'ar' ? 'تم حفظ مسار الاعتماد' : 'Approval workflow saved');
    },
    [language]
  );

  const decideApprovalRequest = React.useCallback(
    (requestId: string, decision: 'approved' | 'rejected', comment: string) => {
      setState((prev) => {
        const req = prev.approvalRequests.find((r) => r.id === requestId);
        if (!req || req.status !== 'pending') return prev;
        const wf = prev.workflows.find((w) => w.id === req.workflowId) ?? prev.workflows[0];
        const nextReq = advanceApprovalRequest(req, wf, {
          name: actorLabel,
          role: activeRole,
          decision,
          comment,
        });
        const obs = appendAuditAndLog(prev, {
          action: decision === 'approved' ? 'APPROVE_WORKFLOW_STEP' : 'REJECT_WORKFLOW_STEP',
          moduleCode: req.moduleCode,
          entityType: 'ApprovalRequest',
          entityId: req.requestNo,
          summaryEn: `${decision === 'approved' ? 'Approved' : 'Rejected'} ${req.requestNo} (stage ${req.currentStage}/${req.totalStages})`,
          summaryAr: `${decision === 'approved' ? 'اعتماد' : 'رفض'} الطلب ${req.requestNo} (المرحلة ${req.currentStage}/${req.totalStages})`,
          beforeJson: { currentStage: req.currentStage, status: req.status },
          afterJson: { currentStage: nextReq.currentStage, status: nextReq.status },
          path: `/api/v1/core/approvals/${requestId}/decide`,
        });
        return {
          ...prev,
          approvalRequests: prev.approvalRequests.map((r) => (r.id === requestId ? nextReq : r)),
          ...obs,
        };
      });
      toast.success(
        decision === 'approved'
          ? language === 'ar' ? 'تم تسجيل قرار الاعتماد' : 'Approval decision recorded'
          : language === 'ar' ? 'تم رفض الطلب وتوثيق السبب' : 'Request rejected and logged'
      );
    },
    [activeRole, actorLabel, appendAuditAndLog, language]
  );

  const updatePrintTemplate = React.useCallback(
    (code: PrintDocumentType, patch: Partial<PrintTemplateDef>) => {
      setState((prev) => ({
        ...prev,
        printTemplates: prev.printTemplates.map((tpl) => (tpl.code === code ? { ...tpl, ...patch } : tpl)),
      }));
      toast.success(language === 'ar' ? 'تم تحديث قالب الطباعة' : 'Print template updated');
    },
    [language]
  );

  const saveNotificationRule = React.useCallback(
    (rule: NotificationRuleDef) => {
      setState((prev) => {
        const exists = prev.notificationRules.some((n) => n.id === rule.id || n.code === rule.code);
        return {
          ...prev,
          notificationRules: exists
            ? prev.notificationRules.map((n) => (n.id === rule.id ? rule : n))
            : [rule, ...prev.notificationRules],
        };
      });
      toast.success(language === 'ar' ? 'تم حفظ قاعدة الإشعار' : 'Notification rule saved');
    },
    [language]
  );

  const runBatchCsvDryRun = React.useCallback(
    (input: {
      entityType: BatchIoJobRecord['entityType'];
      fileName: string;
      csvText: string;
      requiredFields: string[];
      uniqueField?: string;
      commit?: boolean;
    }): CsvDryRunResult => {
      const dryRun = parseAndValidateCsvImport({
        csvText: input.csvText,
        requiredFields: input.requiredFields,
        uniqueField: input.uniqueField,
      });
      setState((prev) => {
        const seqRule = prev.sequences.find((s) => s.key === 'approval_req') ?? prev.sequences[0];
        const allocated = allocateNextSequence(seqRule, 'IO');
        const job: BatchIoJobRecord = {
          id: `job-${Date.now()}`,
          jobNo: `IO-${allocated.formatted.slice(-4)}`,
          direction: 'import',
          entityType: input.entityType,
          format: 'csv',
          fileName: input.fileName || 'upload.csv',
          totalRows: dryRun.totalRows,
          validRows: dryRun.validRows.length,
          errorRows: dryRun.errors.length,
          status: input.commit && dryRun.errors.length === 0 ? 'completed' : input.commit ? 'failed' : 'dry_run',
          actorName: actorLabel,
          branchId: selectedBranchId,
          createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          errors: dryRun.errors,
        };
        return {
          ...prev,
          batchJobs: [job, ...prev.batchJobs],
        };
      });
      return dryRun;
    },
    [actorLabel, selectedBranchId]
  );

  const resetCoreKernel = React.useCallback(() => {
    setState(createInitialCoreSnapshot());
    try {
      window.localStorage.removeItem(CORE_STORAGE_KEY);
    } catch {
      // ignore
    }
    toast.success(language === 'ar' ? 'تمت استعادة إعدادات النواة الافتراضية' : 'Core Kernel defaults restored');
  }, [language]);

  const value: CoreContextValue = {
    ...state,
    effectivePermissions,
    isModuleEnabled,
    canPerform,
    resolveVar,
    interpolate,
    analyzeTemplate,
    getConfigValue,
    getTranslationOverride,
    getPrintTemplate,
    toggleModuleStatus,
    updateNavigationItem,
    moveNavigationItem,
    toggleActionStatus,
    saveUserAccount,
    saveUserGroup,
    toggleRoleActionPermission,
    toggleGroupActionPermission,
    revokeUserSession,
    updateSecurityPolicy,
    saveSequenceRule,
    allocateSequenceNumber,
    saveGlobalConfig,
    deleteGlobalConfig,
    saveGlobalVariable,
    deleteGlobalVariable,
    saveLocalizationOverride,
    deleteLocalizationOverride,
    saveSystemMessage,
    deleteSystemMessage,
    exportSettingsBundle,
    importSettingsBundle,
    saveWorkflow,
    decideApprovalRequest,
    updatePrintTemplate,
    saveNotificationRule,
    runBatchCsvDryRun,
    resetCoreKernel,
  };

  return <CoreContext.Provider value={value}>{children}</CoreContext.Provider>;
}

export function useCore(): CoreContextValue {
  const ctx = React.useContext(CoreContext);
  if (!ctx) throw new Error('useCore must be used inside CoreProvider');
  return ctx;
}
