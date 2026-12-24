import type { SystemRole } from '@manara/domain';
import type { CoreRepository } from '../application/ports';
import type {
  ActionPermissionKey,
  ActiveSessionRecord,
  ApprovalRequestItem,
  ApprovalWorkflowDef,
  AuditDiffEntry,
  BatchIoJobRecord,
  CoreSnapshot,
  CoreUserAccount,
  ErpModuleDef,
  GlobalConfigEntry,
  GlobalVariableEntry,
  LocalizationOverrideEntry,
  NavigationMenuEntry,
  NotificationRuleDef,
  PrintDocumentType,
  PrintTemplateDef,
  RoleActionGrant,
  SecurityPolicyConfig,
  SequenceRule,
  SystemActionDef,
  SystemMessageEntry,
  UserGroup,
} from '../domain/entities';
import { createInitialCoreSnapshot } from '../domain/seed-core';
import { mergeCoreNavigation } from '../domain/rules';

interface PrismaDelegate {
  findMany: (args?: Record<string, unknown>) => Promise<Array<Record<string, unknown>>>;
  findFirst: (args?: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  upsert: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  update: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  create: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  delete?: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  deleteMany: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

export type PrismaCoreClient = {
  organization: PrismaDelegate;
  erpModule: PrismaDelegate;
  navigationItem: PrismaDelegate;
  systemAction: PrismaDelegate;
  user: PrismaDelegate;
  userGroup: PrismaDelegate;
  role: PrismaDelegate;
  permission: PrismaDelegate;
  rolePermission: PrismaDelegate;
  session: PrismaDelegate;
  securityPolicy: PrismaDelegate;
  sequence: PrismaDelegate;
  configuration: PrismaDelegate;
  globalVariable: PrismaDelegate;
  localizationOverride: PrismaDelegate;
  systemMessage: PrismaDelegate;
  approvalWorkflow: PrismaDelegate;
  approvalRequest: PrismaDelegate;
  printTemplate: PrismaDelegate;
  notificationRule: PrismaDelegate;
  batchIoJob: PrismaDelegate;
  systemLog: PrismaDelegate;
  auditLog: PrismaDelegate;
};

export class PrismaCoreRepository implements CoreRepository {
  private readonly fallback = createInitialCoreSnapshot();

  constructor(private readonly prisma: PrismaCoreClient) {}

  private async getOrgId(): Promise<string> {
    const org = await this.prisma.organization.findFirst({ select: { id: true } });
    return String(org?.id || 'org-manara');
  }

  async getSnapshot(): Promise<CoreSnapshot> {
    const [sequences, configs, workflows, requests, auditRows, sessionRows, navRows, varRows, locRows, msgRows] =
      await Promise.all([
        this.prisma.sequence.findMany(),
        this.prisma.configuration.findMany(),
        this.prisma.approvalWorkflow.findMany(),
        this.prisma.approvalRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 40 }),
        this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
        this.prisma.session.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
        this.prisma.navigationItem.findMany({ orderBy: { sortOrder: 'asc' } }),
        this.prisma.globalVariable.findMany(),
        this.prisma.localizationOverride.findMany(),
        this.prisma.systemMessage.findMany(),
      ]);

    return {
      ...structuredClone(this.fallback),
      navigation: navRows.length > 0
        ? mergeCoreNavigation(
            navRows.map((n) => ({
              id: String(n.id),
              code: String(n.code) as NavigationMenuEntry['code'],
              moduleCode: String(n.groupKey || 'core'),
              groupKey: String(n.groupKey || 'core') as NavigationMenuEntry['groupKey'],
              labelEn: String(n.labelEn),
              labelAr: String(n.labelAr),
              iconName: String(n.icon || 'LayoutDashboard'),
              route: String(n.route || '/'),
              requiredPermission: String(n.requiredPermission || 'core.view'),
              sortOrder: Number(n.sortOrder ?? 0),
              isActive: Boolean(n.isActive ?? true),
            })),
            structuredClone(this.fallback.navigation)
          )
        : structuredClone(this.fallback.navigation),
      sequences: sequences.length > 0
        ? sequences.map((s) => ({
            id: String(s.id),
            key: String(s.key),
            labelEn: String(s.labelEn || s.key),
            labelAr: String(s.labelAr || s.key),
            prefix: String(s.prefix || 'SEQ'),
            pattern: String(s.pattern || '{PREFIX}-{YYYY}-{SEQ:4}'),
            padding: Number(s.padding ?? 4),
            currentValue: Number(s.currentValue ?? 0),
            resetCycle: (String(s.resetCycle || 'yearly') as SequenceRule['resetCycle']),
            lastResetKey: String(s.lastResetKey || '2026'),
          }))
        : structuredClone(this.fallback.sequences),
      configs: configs.length > 0
        ? configs.map((c) => {
            const payload = (c.valueJson as Record<string, unknown> | undefined) ?? {};
            return {
              id: String(c.id),
              key: String(c.key),
              category: (String(payload.category || 'general') as GlobalConfigEntry['category']),
              labelEn: String(payload.labelEn || c.key),
              labelAr: String(payload.labelAr || c.key),
              valueType: (String(payload.valueType || 'string') as GlobalConfigEntry['valueType']),
              value: String(payload.value ?? ''),
              branchId: String(payload.branchId || 'all'),
              descriptionEn: payload.descriptionEn ? String(payload.descriptionEn) : undefined,
              descriptionAr: payload.descriptionAr ? String(payload.descriptionAr) : undefined,
              isSystem: Boolean(payload.isSystem ?? false),
              updatedAt: c.updatedAt instanceof Date ? c.updatedAt.toISOString().slice(0, 10) : String(c.updatedAt || '').slice(0, 10),
            };
          })
        : structuredClone(this.fallback.configs),
      variables: varRows.length > 0
        ? varRows.map((v) => {
            const rawOverride = v.branchOverride;
            const overrideObj =
              rawOverride && typeof rawOverride === 'object' && !Array.isArray(rawOverride)
                ? (rawOverride as Record<string, unknown>)
                : {};
            const branchOverride: Record<string, string> = {};
            let meta: Record<string, unknown> = {};
            for (const [k, val] of Object.entries(overrideObj)) {
              if (k === '__meta' && val && typeof val === 'object') {
                meta = val as Record<string, unknown>;
              } else {
                branchOverride[k] = String(val ?? '');
              }
            }
            return {
              id: String(v.id),
              key: String(v.key),
              category: (meta.category ? String(meta.category) : undefined) as GlobalVariableEntry['category'],
              labelEn: String(v.labelEn || v.key),
              labelAr: String(v.labelAr || v.key),
              value: String(v.value ?? ''),
              branchOverride,
              isSecret: Boolean(meta.isSecret ?? false),
              descriptionEn: String(meta.descriptionEn || ''),
              descriptionAr: String(meta.descriptionAr || ''),
              updatedAt: v.updatedAt instanceof Date ? v.updatedAt.toISOString().slice(0, 10) : undefined,
            };
          })
        : structuredClone(this.fallback.variables),
      localizationOverrides: locRows.length > 0
        ? locRows.map((l) => ({
            id: String(l.id),
            key: String(l.key),
            moduleCode: String(l.moduleCode || 'core'),
            en: String(l.en ?? ''),
            ar: String(l.ar ?? ''),
            updatedAt: l.updatedAt instanceof Date ? l.updatedAt.toISOString().slice(0, 10) : String(l.updatedAt || '').slice(0, 10),
          }))
        : structuredClone(this.fallback.localizationOverrides),
      systemMessages: msgRows.length > 0
        ? msgRows.map((m) => ({
            id: String(m.id),
            code: String(m.code),
            severity: (String(m.severity || 'info') as SystemMessageEntry['severity']),
            moduleCode: String(m.moduleCode || 'core'),
            titleEn: String(m.titleEn || m.code),
            titleAr: String(m.titleAr || m.code),
            bodyEn: String(m.bodyEn || ''),
            bodyAr: String(m.bodyAr || ''),
          }))
        : structuredClone(this.fallback.systemMessages),
      workflows: workflows.length > 0
        ? workflows.map((w) => ({
            id: String(w.id),
            code: String(w.code),
            nameEn: String(w.nameEn || w.code),
            nameAr: String(w.nameAr || w.code),
            moduleCode: String(w.module),
            entityType: (String(w.entityType || 'admission') as ApprovalWorkflowDef['entityType']),
            conditionLabel: String(w.conditionLabel || ''),
            isActive: Boolean(w.isActive ?? true),
            stages: Array.isArray(w.stepsJson) ? (w.stepsJson as ApprovalWorkflowDef['stages']) : [],
          }))
        : structuredClone(this.fallback.workflows),
      approvalRequests: requests.length > 0
        ? requests.map((r) => {
            const payload = (r.payload as Record<string, unknown> | undefined) ?? {};
            return {
              id: String(r.id),
              requestNo: String(payload.requestNo || r.id),
              workflowId: String(r.workflowId),
              workflowCode: String(payload.workflowCode || 'WF'),
              moduleCode: String(payload.moduleCode || 'core'),
              entityType: (String(r.entityType || 'admission') as ApprovalWorkflowDef['entityType']),
              entityId: String(r.entityId),
              titleEn: String(payload.titleEn || r.entityId),
              titleAr: String(payload.titleAr || r.entityId),
              requesterName: String(payload.requesterName || 'System'),
              branchId: String(payload.branchId || 'all'),
              currentStage: Number(payload.currentStage ?? 1),
              totalStages: Number(payload.totalStages ?? 1),
              status: (String(r.status || 'pending') as ApprovalRequestItem['status']),
              amount: typeof payload.amount === 'number' ? payload.amount : undefined,
              createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString().slice(0, 16).replace('T', ' ') : String(r.createdAt || ''),
              history: Array.isArray(payload.history) ? (payload.history as ApprovalRequestItem['history']) : [],
            };
          })
        : structuredClone(this.fallback.approvalRequests),
      sessions: sessionRows.length > 0
        ? sessionRows.map((s) => ({
            id: String(s.id),
            userId: String(s.userId),
            userEmail: String(s.userId),
            userNameEn: String(s.userId),
            deviceLabel: String(s.userAgent || 'Browser Session'),
            ipAddress: String(s.ipAddress || '127.0.0.1'),
            branchCode: 'RYD',
            issuedAt: s.createdAt instanceof Date ? s.createdAt.toISOString().slice(0, 16).replace('T', ' ') : '',
            expiresAt: s.expiresAt instanceof Date ? s.expiresAt.toISOString().slice(0, 16).replace('T', ' ') : '',
            status: s.revokedAt ? 'revoked' : 'active',
          }))
        : structuredClone(this.fallback.sessions),
      auditDiffs: auditRows.length > 0
        ? auditRows.map((a) => ({
            id: String(a.id),
            timestamp: a.createdAt instanceof Date ? a.createdAt.toISOString().slice(0, 16).replace('T', ' ') : '',
            actorName: String(a.actorUserId || 'System'),
            actorRole: 'super_admin',
            action: String(a.action),
            moduleCode: String(a.module),
            entityType: String(a.entityType),
            entityId: String(a.entityId),
            branchId: String(a.branchId || 'all'),
            correlationId: String(a.correlationId || ''),
            summaryEn: `${String(a.action)} · ${String(a.entityType)} ${String(a.entityId)}`,
            summaryAr: `${String(a.action)} · ${String(a.entityType)} ${String(a.entityId)}`,
            beforeJson: (a.beforeJson as Record<string, unknown>) || {},
            afterJson: (a.afterJson as Record<string, unknown>) || {},
          }))
        : structuredClone(this.fallback.auditDiffs),
    };
  }

  async toggleModule(code: string, isActive: boolean): Promise<ErpModuleDef | null> {
    const module = this.fallback.modules.find((item) => item.code === code);
    if (!module) return null;

    await this.prisma.erpModule.upsert({
      where: { code },
      update: { isActive },
      create: {
        code,
        nameEn: module.nameEn,
        nameAr: module.nameAr,
        category: module.category,
        version: module.version,
        isActive,
      },
    });

    module.isActive = isActive;
    return structuredClone(module);
  }
  async updateNavigationItem(id: string, patch: Partial<NavigationMenuEntry>): Promise<NavigationMenuEntry | null> {
    const item = this.fallback.navigation.find((navigationItem) => navigationItem.id === id);
    if (!item) return null;

    const updated = { ...item, ...patch };
    await this.prisma.navigationItem.update({
      where: { id },
      data: {
        labelEn: updated.labelEn,
        labelAr: updated.labelAr,
        sortOrder: updated.sortOrder,
        isActive: updated.isActive,
      },
    });

    Object.assign(item, updated);
    return structuredClone(item);
  }

  async toggleAction(id: string, isActive: boolean): Promise<SystemActionDef | null> {
    const action = this.fallback.actions.find((item) => item.id === id);
    if (!action) return null;

    await this.prisma.systemAction.update({
      where: { id },
      data: { isActive },
    });

    action.isActive = isActive;
    return structuredClone(action);
  }
  async upsertUser(_user: CoreUserAccount): Promise<CoreUserAccount> {
    throw new Error(
      'Core user writes are unsupported until they are routed through the identity provisioning workflow.'
    );
  }
  async upsertGroup(group: UserGroup): Promise<UserGroup> {
    await this.prisma.userGroup.upsert({
      where: { code: group.code },
      update: {
        nameEn: group.nameEn,
        nameAr: group.nameAr,
        descriptionEn: group.descriptionEn,
        descriptionAr: group.descriptionAr,
        branchScope: group.branchScope,
        permissions: group.permissions,
      },
      create: {
        code: group.code,
        nameEn: group.nameEn,
        nameAr: group.nameAr,
        descriptionEn: group.descriptionEn,
        descriptionAr: group.descriptionAr,
        branchScope: group.branchScope,
        permissions: group.permissions,
      },
    });

    const index = this.fallback.groups.findIndex((item) => item.id === group.id || item.code === group.code);
    if (index >= 0) this.fallback.groups[index] = structuredClone(group);
    else this.fallback.groups.unshift(structuredClone(group));
    return structuredClone(group);
  }
  async updateRoleActionGrant(
    role: SystemRole,
    moduleCode: string,
    action: ActionPermissionKey,
    enabled: boolean
  ): Promise<RoleActionGrant | null> {
    const roleRecord = await this.prisma.role.findFirst({ where: { code: role }, select: { id: true } });
    const permissionRecord = await this.prisma.permission.findFirst({
      where: { code: `${moduleCode}.${action}` },
      select: { id: true },
    });
    if (!roleRecord || !permissionRecord) return null;

    const roleId = String(roleRecord.id);
    const permissionId = String(permissionRecord.id);
    if (enabled) {
      await this.prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId, permissionId } },
        update: {},
        create: { roleId, permissionId },
      });
    } else {
      await this.prisma.rolePermission.deleteMany({ where: { roleId, permissionId } });
    }

    const grant = this.fallback.roleGrants.find((item) => item.role === role);
    if (!grant) return null;
    const permissions = new Set(grant.permissions[moduleCode] ?? []);
    if (enabled) permissions.add(action);
    else permissions.delete(action);
    grant.permissions[moduleCode] = Array.from(permissions);
    return structuredClone(grant);
  }
  async revokeSession(sessionId: string): Promise<ActiveSessionRecord | null> {
    const session = this.fallback.sessions.find((item) => item.id === sessionId);
    if (!session) return null;

    await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });

    session.status = 'revoked';
    return structuredClone(session);
  }
  async updateSecurityPolicy(patch: Partial<SecurityPolicyConfig>): Promise<SecurityPolicyConfig> {
    const existing = await this.prisma.securityPolicy.findFirst({ select: { id: true } });
    if (existing) {
      await this.prisma.securityPolicy.update({ where: { id: existing.id }, data: patch });
    } else {
      await this.prisma.securityPolicy.create({ data: patch });
    }

    this.fallback.securityPolicy = { ...this.fallback.securityPolicy, ...patch };
    return structuredClone(this.fallback.securityPolicy);
  }
  async upsertSequence(rule: SequenceRule): Promise<SequenceRule> {
    const organizationId = await this.getOrgId();
    await this.prisma.sequence.upsert({
      where: { organizationId_key: { organizationId, key: rule.key } },
      update: {
        labelEn: rule.labelEn,
        labelAr: rule.labelAr,
        prefix: rule.prefix,
        currentValue: rule.currentValue,
        pattern: rule.pattern,
        padding: rule.padding,
        resetCycle: rule.resetCycle,
        lastResetKey: rule.lastResetKey,
      },
      create: {
        organizationId,
        key: rule.key,
        labelEn: rule.labelEn,
        labelAr: rule.labelAr,
        prefix: rule.prefix,
        currentValue: rule.currentValue,
        pattern: rule.pattern,
        padding: rule.padding,
        resetCycle: rule.resetCycle,
        lastResetKey: rule.lastResetKey,
      },
    });

    const index = this.fallback.sequences.findIndex((item) => item.key === rule.key);
    if (index >= 0) this.fallback.sequences[index] = structuredClone(rule);
    else this.fallback.sequences.push(structuredClone(rule));
    return structuredClone(rule);
  }
  async saveSequenceState(rule: SequenceRule): Promise<void> {
    await this.upsertSequence(rule);
  }

  async upsertConfig(entry: GlobalConfigEntry): Promise<GlobalConfigEntry> {
    const organizationId = await this.getOrgId();
    const valueJson = {
      category: entry.category,
      labelEn: entry.labelEn,
      labelAr: entry.labelAr,
      valueType: entry.valueType,
      value: entry.value,
      branchId: entry.branchId,
      descriptionEn: entry.descriptionEn,
      descriptionAr: entry.descriptionAr,
      isSystem: entry.isSystem ?? false,
    };

    // A successful return means the durable write completed.
    await this.prisma.configuration.upsert({
      where: { organizationId_key: { organizationId, key: entry.key } },
      update: { valueJson },
      create: { organizationId, key: entry.key, valueJson },
    });

    const idx = this.fallback.configs.findIndex((c) => c.key === entry.key && c.branchId === entry.branchId);
    if (idx >= 0) this.fallback.configs[idx] = structuredClone(entry);
    else this.fallback.configs.push(structuredClone(entry));
    return structuredClone(entry);
  }

  async deleteConfig(key: string): Promise<boolean> {
    const organizationId = await this.getOrgId();
    const result = await this.prisma.configuration.deleteMany({ where: { organizationId, key } });
    const deleted = Number(result.count ?? 0) > 0;
    if (!deleted) return false;

    const index = this.fallback.configs.findIndex((config) => config.key === key);
    if (index >= 0) this.fallback.configs.splice(index, 1);
    return true;
  }
  async upsertVariable(entry: GlobalVariableEntry): Promise<GlobalVariableEntry> {
    const packedOverrides = {
      ...entry.branchOverride,
      __meta: {
        category: entry.category,
        isSecret: Boolean(entry.isSecret),
        descriptionEn: entry.descriptionEn,
        descriptionAr: entry.descriptionAr,
      },
    };
    await this.prisma.globalVariable.upsert({
      where: { key: entry.key },
      update: {
        labelEn: entry.labelEn,
        labelAr: entry.labelAr,
        value: entry.value,
        branchOverride: packedOverrides,
      },
      create: {
        key: entry.key,
        labelEn: entry.labelEn,
        labelAr: entry.labelAr,
        value: entry.value,
        branchOverride: packedOverrides,
      },
    });

    const index = this.fallback.variables.findIndex((variable) => variable.key === entry.key);
    if (index >= 0) this.fallback.variables[index] = structuredClone(entry);
    else this.fallback.variables.push(structuredClone(entry));
    return structuredClone(entry);
  }
  async deleteVariable(key: string): Promise<boolean> {
    const result = await this.prisma.globalVariable.deleteMany({ where: { key } });
    const deleted = Number(result.count ?? 0) > 0;
    if (!deleted) return false;

    const index = this.fallback.variables.findIndex((variable) => variable.key === key);
    if (index >= 0) this.fallback.variables.splice(index, 1);
    return true;
  }
  async upsertLocalizationOverride(entry: LocalizationOverrideEntry): Promise<LocalizationOverrideEntry> {
    await this.prisma.localizationOverride.upsert({
      where: { key: entry.key },
      update: { moduleCode: entry.moduleCode, en: entry.en, ar: entry.ar },
      create: { key: entry.key, moduleCode: entry.moduleCode, en: entry.en, ar: entry.ar },
    });

    const index = this.fallback.localizationOverrides.findIndex((item) => item.key === entry.key);
    if (index >= 0) this.fallback.localizationOverrides[index] = structuredClone(entry);
    else this.fallback.localizationOverrides.unshift(structuredClone(entry));
    return structuredClone(entry);
  }
  async deleteLocalizationOverride(key: string): Promise<boolean> {
    const result = await this.prisma.localizationOverride.deleteMany({ where: { key } });
    const deleted = Number(result.count ?? 0) > 0;
    if (!deleted) return false;

    const index = this.fallback.localizationOverrides.findIndex((item) => item.key === key);
    if (index >= 0) this.fallback.localizationOverrides.splice(index, 1);
    return true;
  }
  async upsertSystemMessage(entry: SystemMessageEntry): Promise<SystemMessageEntry> {
    await this.prisma.systemMessage.upsert({
      where: { code: entry.code },
      update: {
        severity: entry.severity,
        moduleCode: entry.moduleCode,
        titleEn: entry.titleEn,
        titleAr: entry.titleAr,
        bodyEn: entry.bodyEn,
        bodyAr: entry.bodyAr,
      },
      create: {
        code: entry.code,
        severity: entry.severity,
        moduleCode: entry.moduleCode,
        titleEn: entry.titleEn,
        titleAr: entry.titleAr,
        bodyEn: entry.bodyEn,
        bodyAr: entry.bodyAr,
      },
    });

    const index = this.fallback.systemMessages.findIndex((item) => item.code === entry.code);
    if (index >= 0) this.fallback.systemMessages[index] = structuredClone(entry);
    else this.fallback.systemMessages.unshift(structuredClone(entry));
    return structuredClone(entry);
  }
  async deleteSystemMessage(code: string): Promise<boolean> {
    const result = await this.prisma.systemMessage.deleteMany({ where: { code } });
    const deleted = Number(result.count ?? 0) > 0;
    if (!deleted) return false;

    const index = this.fallback.systemMessages.findIndex((item) => item.code === code);
    if (index >= 0) this.fallback.systemMessages.splice(index, 1);
    return true;
  }
  async upsertWorkflow(workflow: ApprovalWorkflowDef): Promise<ApprovalWorkflowDef> {
    const organizationId = await this.getOrgId();
    await this.prisma.approvalWorkflow.upsert({
      where: { code: workflow.code },
      update: {
        nameEn: workflow.nameEn,
        nameAr: workflow.nameAr,
        module: workflow.moduleCode,
        entityType: workflow.entityType,
        conditionLabel: workflow.conditionLabel,
        isActive: workflow.isActive,
        stepsJson: workflow.stages,
      },
      create: {
        organizationId,
        code: workflow.code,
        nameEn: workflow.nameEn,
        nameAr: workflow.nameAr,
        module: workflow.moduleCode,
        entityType: workflow.entityType,
        conditionLabel: workflow.conditionLabel,
        isActive: workflow.isActive,
        stepsJson: workflow.stages,
      },
    });

    const index = this.fallback.workflows.findIndex((item) => item.code === workflow.code);
    if (index >= 0) this.fallback.workflows[index] = structuredClone(workflow);
    else this.fallback.workflows.unshift(structuredClone(workflow));
    return structuredClone(workflow);
  }
  async saveApprovalRequest(request: ApprovalRequestItem): Promise<ApprovalRequestItem> {
    const payload = {
      requestNo: request.requestNo,
      workflowCode: request.workflowCode,
      moduleCode: request.moduleCode,
      titleEn: request.titleEn,
      titleAr: request.titleAr,
      requesterName: request.requesterName,
      branchId: request.branchId,
      currentStage: request.currentStage,
      totalStages: request.totalStages,
      amount: request.amount,
      history: request.history,
      createdAt: request.createdAt,
    };
    await this.prisma.approvalRequest.upsert({
      where: { id: request.id },
      update: {
        workflowId: request.workflowId,
        entityType: request.entityType,
        entityId: request.entityId,
        status: request.status,
        payload,
      },
      create: {
        id: request.id,
        workflowId: request.workflowId,
        entityType: request.entityType,
        entityId: request.entityId,
        status: request.status,
        payload,
      },
    });

    const index = this.fallback.approvalRequests.findIndex((item) => item.id === request.id);
    if (index >= 0) this.fallback.approvalRequests[index] = structuredClone(request);
    else this.fallback.approvalRequests.unshift(structuredClone(request));
    return structuredClone(request);
  }
  async updatePrintTemplate(code: PrintDocumentType, patch: Partial<PrintTemplateDef>): Promise<PrintTemplateDef | null> {
    const template = this.fallback.printTemplates.find((item) => item.code === code);
    if (!template) return null;
    const updated = { ...template, ...patch };
    await this.prisma.printTemplate.update({
      where: { code },
      data: {
        nameEn: updated.nameEn,
        nameAr: updated.nameAr,
        paperSize: updated.paperSize,
        orientation: updated.orientation,
        marginMm: updated.marginMm,
        showOrgHeader: updated.showOrgHeader,
        showQrVerification: updated.showQrVerification,
        showWatermark: updated.showWatermark,
        watermarkText: updated.watermarkText,
        footerNoteEn: updated.footerNoteEn,
        footerNoteAr: updated.footerNoteAr,
        accentHex: updated.accentHex,
      },
    });
    Object.assign(template, updated);
    return structuredClone(template);
  }
  async upsertNotificationRule(rule: NotificationRuleDef): Promise<NotificationRuleDef> {
    await this.prisma.notificationRule.upsert({
      where: { code: rule.code },
      update: {
        eventKey: rule.eventKey,
        nameEn: rule.nameEn,
        nameAr: rule.nameAr,
        channels: rule.channels,
        subjectEn: rule.subjectEn,
        subjectAr: rule.subjectAr,
        bodyEn: rule.bodyEn,
        bodyAr: rule.bodyAr,
        isActive: rule.isActive,
      },
      create: {
        code: rule.code,
        eventKey: rule.eventKey,
        nameEn: rule.nameEn,
        nameAr: rule.nameAr,
        channels: rule.channels,
        subjectEn: rule.subjectEn,
        subjectAr: rule.subjectAr,
        bodyEn: rule.bodyEn,
        bodyAr: rule.bodyAr,
        isActive: rule.isActive,
      },
    });

    const index = this.fallback.notificationRules.findIndex((item) => item.code === rule.code);
    if (index >= 0) this.fallback.notificationRules[index] = structuredClone(rule);
    else this.fallback.notificationRules.unshift(structuredClone(rule));
    return structuredClone(rule);
  }
  async recordBatchJob(job: BatchIoJobRecord): Promise<BatchIoJobRecord> {
    await this.prisma.batchIoJob.create({
      data: {
        id: job.id,
        jobNo: job.jobNo,
        direction: job.direction,
        entityType: job.entityType,
        format: job.format,
        fileName: job.fileName,
        totalRows: job.totalRows,
        validRows: job.validRows,
        errorRows: job.errorRows,
        status: job.status,
        actorName: job.actorName,
        branchId: job.branchId,
        errorsJson: job.errors,
        createdAt: new Date(job.createdAt),
      },
    });
    this.fallback.batchJobs.unshift(structuredClone(job));
    return structuredClone(job);
  }
  async appendAuditDiff(entry: AuditDiffEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        action: entry.action,
        module: entry.moduleCode,
        entityType: entry.entityType,
        entityId: entry.entityId,
        correlationId: entry.correlationId,
        beforeJson: entry.beforeJson,
        afterJson: entry.afterJson,
      },
    });
    this.fallback.auditDiffs.unshift(structuredClone(entry));
  }
}
