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
  NavigationMenuEntry,
  PrintDocumentType,
  PrintTemplateDef,
  SecurityPolicyConfig,
  SequenceRule,
  UserGroup,
} from '../domain/entities';
import {
  advanceApprovalRequest,
  allocateNextSequence,
  parseAndValidateCsvImport,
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

  async saveConfig(entry: GlobalConfigEntry) {
    return this.repo.upsertConfig(entry);
  }

  async saveVariable(entry: GlobalVariableEntry) {
    return this.repo.upsertVariable(entry);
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
