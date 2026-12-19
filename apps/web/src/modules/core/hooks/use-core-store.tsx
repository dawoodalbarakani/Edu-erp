'use client';

import * as React from 'react';
import { toast } from 'sonner';
import type { SystemRole } from '@manara/domain';
import {
  advanceApprovalRequest,
  allocateNextSequence,
  buildVariablesMap,
  canPerformModuleAction,
  createInitialCoreSnapshot,
  interpolateTemplateVars,
  parseAndValidateCsvImport,
  resolveEffectivePermissions,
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
  type SystemLogEntry,
  type SystemMessageEntry,
  type UserGroup,
  type CsvDryRunResult,
} from '@manara/core';
import { useErp } from '@/components/erp/store';

const CORE_STORAGE_KEY = 'manara_core_kernel_v1';

function loadInitialCoreState(): CoreSnapshot {
  if (typeof window === 'undefined') return createInitialCoreSnapshot();
  try {
    const raw = window.localStorage.getItem(CORE_STORAGE_KEY);
    if (!raw) return createInitialCoreSnapshot();
    const parsed = JSON.parse(raw) as Partial<CoreSnapshot>;
    const base = createInitialCoreSnapshot();
    return {
      ...base,
      ...parsed,
    };
  } catch {
    return createInitialCoreSnapshot();
  }
}

interface CoreContextValue extends CoreSnapshot {
  effectivePermissions: Record<string, Set<ActionPermissionKey>>;
  isModuleEnabled: (moduleCode: string) => boolean;
  canPerform: (moduleCode: string, action: ActionPermissionKey) => boolean;
  resolveVar: (key: string) => string;
  interpolate: (template: string, extraVars?: Record<string, string>) => string;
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
  saveGlobalConfig: (entry: GlobalConfigEntry) => void;
  saveGlobalVariable: (entry: GlobalVariableEntry) => void;
  saveLocalizationOverride: (entry: LocalizationOverrideEntry) => void;
  saveSystemMessage: (entry: SystemMessageEntry) => void;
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
    (key: string) => variablesMap[key] ?? '',
    [variablesMap]
  );

  const interpolate = React.useCallback(
    (template: string, extraVars?: Record<string, string>) =>
      interpolateTemplateVars(template, extraVars ? { ...variablesMap, ...extraVars } : variablesMap),
    [variablesMap]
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
    (entry: GlobalConfigEntry) => {
      setState((prev) => {
        const prevItem = prev.configs.find((c) => c.key === entry.key);
        const obs = appendAuditAndLog(prev, {
          action: 'UPDATE_CONFIG',
          moduleCode: 'core',
          entityType: 'GlobalConfig',
          entityId: entry.key,
          summaryEn: `Updated config ${entry.key} = ${entry.value}`,
          summaryAr: `تحديث الإعداد ${entry.key} إلى ${entry.value}`,
          beforeJson: prevItem ? { value: prevItem.value } : {},
          afterJson: { value: entry.value },
          path: '/api/v1/core/configs',
        });
        const exists = prev.configs.some((c) => c.key === entry.key);
        return {
          ...prev,
          configs: exists ? prev.configs.map((c) => (c.key === entry.key ? entry : c)) : [entry, ...prev.configs],
          ...obs,
        };
      });
      toast.success(language === 'ar' ? 'تم حفظ الإعداد العام' : 'Global configuration updated');
    },
    [appendAuditAndLog, language]
  );

  const saveGlobalVariable = React.useCallback(
    (entry: GlobalVariableEntry) => {
      setState((prev) => {
        const exists = prev.variables.some((v) => v.key === entry.key);
        return {
          ...prev,
          variables: exists ? prev.variables.map((v) => (v.key === entry.key ? entry : v)) : [entry, ...prev.variables],
        };
      });
      toast.success(language === 'ar' ? 'تم حفظ المتغير العام' : 'Global variable saved');
    },
    [language]
  );

  const saveLocalizationOverride = React.useCallback(
    (entry: LocalizationOverrideEntry) => {
      setState((prev) => {
        const exists = prev.localizationOverrides.some((l) => l.key === entry.key);
        return {
          ...prev,
          localizationOverrides: exists
            ? prev.localizationOverrides.map((l) => (l.key === entry.key ? entry : l))
            : [entry, ...prev.localizationOverrides],
        };
      });
      toast.success(language === 'ar' ? 'تم حفظ الترجمة المخصصة' : 'Localization override saved');
    },
    [language]
  );

  const saveSystemMessage = React.useCallback(
    (entry: SystemMessageEntry) => {
      setState((prev) => {
        const exists = prev.systemMessages.some((m) => m.code === entry.code);
        return {
          ...prev,
          systemMessages: exists
            ? prev.systemMessages.map((m) => (m.code === entry.code ? entry : m))
            : [entry, ...prev.systemMessages],
        };
      });
      toast.success(language === 'ar' ? 'تم حفظ رسالة النظام' : 'System message saved');
    },
    [language]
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
    saveGlobalVariable,
    saveLocalizationOverride,
    saveSystemMessage,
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
