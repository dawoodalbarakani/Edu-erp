import type { SystemRole } from '@manara/domain';
import type {
  ActionPermissionKey,
  ApprovalRequestItem,
  ApprovalWorkflowDef,
  AuditDiffEntry,
  BatchIoJobRecord,
  CoreSnapshot,
  CoreUserAccount,
  GlobalConfigEntry,
  GlobalVariableEntry,
  LocalizationOverrideEntry,
  NavigationMenuEntry,
  PrintDocumentType,
  PrintTemplateDef,
  SecurityPolicyConfig,
  SequenceRule,
  SettingsBundlePayload,
  SystemMessageEntry,
  UserGroup,
} from '../domain/entities';
import {
  advanceApprovalRequest,
  allocateNextSequence,
  buildSettingsBundle,
  parseAndValidateCsvImport,
  REDACTED_SECRET_MARKER,
  validateConfigEntry,
  validateGlobalVariableEntry,
  validateSettingsBundle,
  type CsvDryRunResult,
} from '../domain/rules';
import type { CoreRepository } from './ports';

export class CoreUseCases {
  constructor(private readonly repo: CoreRepository) {}

  async getKernelSnapshot(): Promise<CoreSnapshot> {
    return this.repo.getSnapshot();
  }

  async setModuleStatus(code: string, isActive: boolean, actorName: string, actorRole: SystemRole) {
    const snapshot = await this.repo.getSnapshot();
    const target = snapshot.modules.find((m) => m.code === code);
    if (!target) throw new Error(`Module ${code} not found`);
    if (target.isCoreLocked && !isActive) {
      throw new Error(`Core module ${code} cannot be disabled`);
    }

    const updated = await this.repo.toggleModule(code, isActive);
    await this.recordAudit({
      actorName,
      actorRole,
      action: isActive ? 'ENABLE_MODULE' : 'DISABLE_MODULE',
      moduleCode: 'core',
      entityType: 'ErpModule',
      entityId: code,
      branchId: 'all',
      summaryEn: `${isActive ? 'Enabled' : 'Disabled'} module ${target.nameEn}`,
      summaryAr: `${isActive ? 'تفعيل' : 'تعطيل'} وحدة ${target.nameAr}`,
      beforeJson: { isActive: target.isActive },
      afterJson: { isActive },
    });
    return updated;
  }

  async updateNavigation(id: string, patch: Partial<NavigationMenuEntry>) {
    return this.repo.updateNavigationItem(id, patch);
  }

  async setRoleActionPermission(
    role: SystemRole,
    moduleCode: string,
    action: ActionPermissionKey,
    enabled: boolean,
    actorName: string,
    actorRole: SystemRole
  ) {
    if (role === 'super_admin' && !enabled) {
      throw new Error('Super Admin permissions are locked and cannot be revoked');
    }
    const updated = await this.repo.updateRoleActionGrant(role, moduleCode, action, enabled);
    await this.recordAudit({
      actorName,
      actorRole,
      action: 'UPDATE_RBAC_ACTION',
      moduleCode: 'core',
      entityType: 'RoleActionGrant',
      entityId: `${role}:${moduleCode}:${action}`,
      branchId: 'all',
      summaryEn: `${enabled ? 'Granted' : 'Revoked'} ${moduleCode}.${action} for role ${role}`,
      summaryAr: `${enabled ? 'منح' : 'سحب'} صلاحية ${moduleCode}.${action} للدور ${role}`,
      beforeJson: { enabled: !enabled },
      afterJson: { enabled },
    });
    return updated;
  }

  async saveUser(user: CoreUserAccount, actorName: string, actorRole: SystemRole) {
    const saved = await this.repo.upsertUser(user);
    await this.recordAudit({
      actorName,
      actorRole,
      action: 'SAVE_USER',
      moduleCode: 'core',
      entityType: 'UserAccount',
      entityId: saved.id,
      branchId: saved.defaultBranchId || 'all',
      summaryEn: `Saved user ${saved.displayNameEn} (${saved.primaryRole})`,
      summaryAr: `حفظ بيانات المستخدم ${saved.displayNameAr} (${saved.primaryRole})`,
      beforeJson: {},
      afterJson: {
        email: saved.email,
        primaryRole: saved.primaryRole,
        groupIds: saved.groupIds,
        branchIds: saved.branchIds,
        status: saved.status,
      },
    });
    return saved;
  }

  async saveGroup(group: UserGroup) {
    return this.repo.upsertGroup(group);
  }

  async revokeSession(sessionId: string, actorName: string, actorRole: SystemRole) {
    const revoked = await this.repo.revokeSession(sessionId);
    if (revoked) {
      await this.recordAudit({
        actorName,
        actorRole,
        action: 'REVOKE_SESSION',
        moduleCode: 'core',
        entityType: 'Session',
        entityId: sessionId,
        branchId: 'all',
        summaryEn: `Revoked active session for ${revoked.userEmail}`,
        summaryAr: `إنهاء الجلسة النشطة للمستخدم ${revoked.userEmail}`,
        beforeJson: { status: 'active' },
        afterJson: { status: 'revoked' },
      });
    }
    return revoked;
  }

  async updateSecurityPolicy(patch: Partial<SecurityPolicyConfig>) {
    return this.repo.updateSecurityPolicy(patch);
  }

  async saveSequenceRule(rule: SequenceRule) {
    return this.repo.upsertSequence(rule);
  }

  async allocateSequence(key: string, branchCode = 'RYD'): Promise<{ formatted: string; rule: SequenceRule }> {
    const snapshot = await this.repo.getSnapshot();
    const rule = snapshot.sequences.find((s) => s.key === key);
    if (!rule) throw new Error(`Sequence rule "${key}" not found`);
    const { formatted, nextRule } = allocateNextSequence(rule, branchCode, new Date());
    await this.repo.saveSequenceState(nextRule);
    return { formatted, rule: nextRule };
  }

  async saveConfig(entry: GlobalConfigEntry, actorName = 'System', actorRole: SystemRole = 'super_admin') {
    const validation = validateConfigEntry(entry);
    if (!validation.valid) {
      throw new Error(validation.errorsEn.join(' '));
    }
    const snapshot = await this.repo.getSnapshot();
    const prev = snapshot.configs.find((c) => c.key === entry.key && c.branchId === entry.branchId);
    const normalized: GlobalConfigEntry = {
      ...entry,
      key: entry.key.trim(),
      value: String(entry.value).trim(),
      branchId: entry.branchId || 'all',
      isSystem: prev?.isSystem ?? entry.isSystem ?? false,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    const saved = await this.repo.upsertConfig(normalized);
    await this.recordAudit({
      actorName,
      actorRole,
      action: prev ? 'UPDATE_GLOBAL_CONFIG' : 'CREATE_GLOBAL_CONFIG',
      moduleCode: 'core',
      entityType: 'GlobalConfig',
      entityId: saved.key,
      branchId: saved.branchId,
      summaryEn: `${prev ? 'Updated' : 'Created'} config ${saved.key} = ${saved.value}`,
      summaryAr: `${prev ? 'تحديث' : 'إنشاء'} الإعداد ${saved.key} = ${saved.value}`,
      beforeJson: prev ? { value: prev.value, valueType: prev.valueType } : {},
      afterJson: { value: saved.value, valueType: saved.valueType },
    });
    return saved;
  }

  async deleteConfig(key: string, actorName = 'System', actorRole: SystemRole = 'super_admin') {
    const snapshot = await this.repo.getSnapshot();
    const target = snapshot.configs.find((c) => c.key === key);
    if (!target) return false;
    if (target.isSystem) {
      throw new Error(`System configuration "${key}" is protected and cannot be deleted.`);
    }
    const removed = await this.repo.deleteConfig(key);
    if (removed) {
      await this.recordAudit({
        actorName,
        actorRole,
        action: 'DELETE_GLOBAL_CONFIG',
        moduleCode: 'core',
        entityType: 'GlobalConfig',
        entityId: key,
        branchId: target.branchId,
        summaryEn: `Deleted config ${key}`,
        summaryAr: `حذف الإعداد ${key}`,
        beforeJson: { value: target.value, category: target.category },
        afterJson: {},
      });
    }
    return removed;
  }

  async saveVariable(entry: GlobalVariableEntry, actorName = 'System', actorRole: SystemRole = 'super_admin') {
    const validation = validateGlobalVariableEntry(entry);
    if (!validation.valid) {
      throw new Error(validation.errorsEn.join(' '));
    }
    const snapshot = await this.repo.getSnapshot();
    const prev = snapshot.variables.find((v) => v.key === entry.key.trim());
    const preserveRedacted = entry.isSecret && entry.value === REDACTED_SECRET_MARKER && prev;
    const nextOverrides: Record<string, string> = {};
    for (const [bId, bVal] of Object.entries(entry.branchOverride ?? {})) {
      if (entry.isSecret && bVal === REDACTED_SECRET_MARKER && prev?.branchOverride?.[bId]) {
        nextOverrides[bId] = prev.branchOverride[bId];
      } else if (String(bVal).trim()) {
        nextOverrides[bId] = String(bVal).trim();
      }
    }
    const normalized: GlobalVariableEntry = {
      ...entry,
      key: entry.key.trim(),
      value: preserveRedacted ? prev.value : entry.value,
      branchOverride: nextOverrides,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    const saved = await this.repo.upsertVariable(normalized);
    await this.recordAudit({
      actorName,
      actorRole,
      action: prev ? 'UPDATE_GLOBAL_VARIABLE' : 'CREATE_GLOBAL_VARIABLE',
      moduleCode: 'core',
      entityType: 'GlobalVariable',
      entityId: saved.key,
      branchId: 'all',
      summaryEn: `${prev ? 'Updated' : 'Created'} variable {{${saved.key}}}`,
      summaryAr: `${prev ? 'تحديث' : 'إنشاء'} المتغير {{${saved.key}}}`,
      beforeJson: prev
        ? { value: prev.isSecret ? REDACTED_SECRET_MARKER : prev.value, overridesCount: Object.keys(prev.branchOverride ?? {}).length }
        : {},
      afterJson: {
        value: saved.isSecret ? REDACTED_SECRET_MARKER : saved.value,
        overridesCount: Object.keys(saved.branchOverride ?? {}).length,
        isSecret: Boolean(saved.isSecret),
      },
    });
    return saved;
  }

  async deleteVariable(key: string, actorName = 'System', actorRole: SystemRole = 'super_admin') {
    const snapshot = await this.repo.getSnapshot();
    const target = snapshot.variables.find((v) => v.key === key);
    if (!target) return false;
    const removed = await this.repo.deleteVariable(key);
    if (removed) {
      await this.recordAudit({
        actorName,
        actorRole,
        action: 'DELETE_GLOBAL_VARIABLE',
        moduleCode: 'core',
        entityType: 'GlobalVariable',
        entityId: key,
        branchId: 'all',
        summaryEn: `Deleted variable {{${key}}}`,
        summaryAr: `حذف المتغير {{${key}}}`,
        beforeJson: { value: target.isSecret ? REDACTED_SECRET_MARKER : target.value },
        afterJson: {},
      });
    }
    return removed;
  }

  async saveLocalizationOverride(entry: LocalizationOverrideEntry) {
    return this.repo.upsertLocalizationOverride({
      ...entry,
      key: entry.key.trim(),
      updatedAt: new Date().toISOString().slice(0, 10),
    });
  }

  async deleteLocalizationOverride(key: string) {
    return this.repo.deleteLocalizationOverride(key);
  }

  async saveSystemMessage(entry: SystemMessageEntry) {
    return this.repo.upsertSystemMessage({
      ...entry,
      code: entry.code.trim().toUpperCase(),
    });
  }

  async deleteSystemMessage(code: string) {
    return this.repo.deleteSystemMessage(code);
  }

  async exportSettingsBundle(): Promise<SettingsBundlePayload> {
    const snapshot = await this.repo.getSnapshot();
    return buildSettingsBundle(snapshot);
  }

  async importSettingsBundle(raw: unknown, actorName = 'System', actorRole: SystemRole = 'super_admin') {
    const validated = validateSettingsBundle(raw);
    if (!validated.valid || !validated.bundle) {
      throw new Error(validated.errorsEn.join(' '));
    }
    const { bundle } = validated;
    for (const cfg of bundle.configs) await this.saveConfig(cfg, actorName, actorRole);
    for (const v of bundle.variables) await this.saveVariable(v, actorName, actorRole);
    for (const l of bundle.localizationOverrides) await this.saveLocalizationOverride(l);
    for (const m of bundle.systemMessages) await this.saveSystemMessage(m);
    if (bundle.securityPolicy) await this.updateSecurityPolicy(bundle.securityPolicy);
    await this.recordAudit({
      actorName,
      actorRole,
      action: 'IMPORT_SETTINGS_BUNDLE',
      moduleCode: 'core',
      entityType: 'SettingsBundle',
      entityId: 'bundle-v1',
      branchId: 'all',
      summaryEn: `Imported ${bundle.configs.length} configs, ${bundle.variables.length} variables, ${bundle.localizationOverrides.length} overrides, ${bundle.systemMessages.length} messages`,
      summaryAr: `استيراد ${bundle.configs.length} إعداداً، ${bundle.variables.length} متغيراً، ${bundle.localizationOverrides.length} ترجمة، ${bundle.systemMessages.length} رسالة`,
      beforeJson: {},
      afterJson: {
        configs: bundle.configs.length,
        variables: bundle.variables.length,
        localizationOverrides: bundle.localizationOverrides.length,
        systemMessages: bundle.systemMessages.length,
      },
    });
    return {
      importedConfigs: bundle.configs.length,
      importedVariables: bundle.variables.length,
      importedOverrides: bundle.localizationOverrides.length,
      importedMessages: bundle.systemMessages.length,
    };
  }

  async saveWorkflow(wf: ApprovalWorkflowDef) {
    return this.repo.upsertWorkflow(wf);
  }

  async decideApproval(
    requestId: string,
    actor: { name: string; role: SystemRole; decision: 'approved' | 'rejected'; comment: string }
  ): Promise<ApprovalRequestItem> {
    const snapshot = await this.repo.getSnapshot();
    const existing = snapshot.approvalRequests.find((r) => r.id === requestId);
    if (!existing) throw new Error(`Approval request ${requestId} not found`);
    const wf = snapshot.workflows.find((w) => w.id === existing.workflowId) ?? {
      id: existing.workflowId,
      code: existing.workflowCode,
      nameEn: existing.workflowCode,
      nameAr: existing.workflowCode,
      moduleCode: existing.moduleCode,
      entityType: existing.entityType,
      conditionLabel: '',
      isActive: true,
      stages: [],
    };
    const updated = advanceApprovalRequest(existing, wf, actor);
    const saved = await this.repo.saveApprovalRequest(updated);
    await this.recordAudit({
      actorName: actor.name,
      actorRole: actor.role,
      action: actor.decision === 'approved' ? 'APPROVE_WORKFLOW_STEP' : 'REJECT_WORKFLOW_STEP',
      moduleCode: existing.moduleCode,
      entityType: 'ApprovalRequest',
      entityId: existing.requestNo,
      branchId: existing.branchId,
      summaryEn: `${actor.decision === 'approved' ? 'Approved' : 'Rejected'} ${existing.requestNo} (stage ${existing.currentStage}/${existing.totalStages})`,
      summaryAr: `${actor.decision === 'approved' ? 'اعتماد' : 'رفض'} الطلب ${existing.requestNo} (المرحلة ${existing.currentStage}/${existing.totalStages})`,
      beforeJson: { currentStage: existing.currentStage, status: existing.status },
      afterJson: { currentStage: saved.currentStage, status: saved.status },
    });
    return saved;
  }

  async savePrintTemplate(code: PrintDocumentType, patch: Partial<PrintTemplateDef>) {
    return this.repo.updatePrintTemplate(code, patch);
  }

  async dryRunCsvImport(input: {
    entityType: BatchIoJobRecord['entityType'];
    fileName: string;
    csvText: string;
    requiredFields: string[];
    uniqueField?: string;
    existingKeys?: Set<string>;
    actorName: string;
    branchId: string;
    commit?: boolean;
  }): Promise<{ dryRun: CsvDryRunResult; job: BatchIoJobRecord }> {
    const dryRun = parseAndValidateCsvImport({
      csvText: input.csvText,
      requiredFields: input.requiredFields,
      uniqueField: input.uniqueField,
      existingKeys: input.existingKeys,
    });
    const seq = await this.allocateSequence('approval_req', 'IO');
    const job: BatchIoJobRecord = {
      id: `job-${Date.now()}`,
      jobNo: `IO-${seq.formatted.slice(-4)}`,
      direction: 'import',
      entityType: input.entityType,
      format: 'csv',
      fileName: input.fileName,
      totalRows: dryRun.totalRows,
      validRows: dryRun.validRows.length,
      errorRows: dryRun.errors.length,
      status: dryRun.errors.length > 0 && input.commit ? 'failed' : input.commit ? 'completed' : 'dry_run',
      actorName: input.actorName,
      branchId: input.branchId,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      errors: dryRun.errors,
    };
    await this.repo.recordBatchJob(job);
    return { dryRun, job };
  }

  private async recordAudit(input: Omit<AuditDiffEntry, 'id' | 'timestamp' | 'correlationId'>) {
    await this.repo.appendAuditDiff({
      ...input,
      id: `adiff-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      correlationId: `corr-${Math.random().toString(16).slice(2, 8)}`,
    });
  }
}
