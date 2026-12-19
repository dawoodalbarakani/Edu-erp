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

interface PrismaDelegate {
  findMany: (args?: Record<string, unknown>) => Promise<Array<Record<string, unknown>>>;
  findFirst: (args?: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  upsert: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  update: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  create: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

export type PrismaCoreClient = {
  organization: PrismaDelegate;
  erpModule?: PrismaDelegate;
  navigationItem: PrismaDelegate;
  systemAction?: PrismaDelegate;
  user: PrismaDelegate;
  userGroup?: PrismaDelegate;
  role: PrismaDelegate;
  session: PrismaDelegate;
  securityPolicy?: PrismaDelegate;
  sequence: PrismaDelegate;
  configuration: PrismaDelegate;
  globalVariable?: PrismaDelegate;
  localizationOverride?: PrismaDelegate;
  systemMessage?: PrismaDelegate;
  approvalWorkflow: PrismaDelegate;
  approvalRequest: PrismaDelegate;
  printTemplate?: PrismaDelegate;
  notificationRule?: PrismaDelegate;
  batchIoJob?: PrismaDelegate;
  systemLog?: PrismaDelegate;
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
    const [sequences, configs, workflows, requests, auditRows, sessionRows, navRows] = await Promise.all([
      this.prisma.sequence.findMany(),
      this.prisma.configuration.findMany(),
      this.prisma.approvalWorkflow.findMany(),
      this.prisma.approvalRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 40 }),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.session.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
      this.prisma.navigationItem.findMany({ orderBy: { sortOrder: 'asc' } }),
    ]);

    return {
      ...structuredClone(this.fallback),
      navigation: navRows.length > 0
        ? navRows.map((n) => ({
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
          }))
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
              updatedAt: c.updatedAt instanceof Date ? c.updatedAt.toISOString().slice(0, 10) : String(c.updatedAt || '').slice(0, 10),
            };
          })
        : structuredClone(this.fallback.configs),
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
    const mod = this.fallback.modules.find((m) => m.code === code);
    if (!mod) return null;
    mod.isActive = isActive;
    if (this.prisma.erpModule) {
      await this.prisma.erpModule.upsert({
        where: { code },
        update: { isActive },
        create: { code, nameEn: mod.nameEn, nameAr: mod.nameAr, category: mod.category, version: mod.version, isActive },
      });
    }
    return structuredClone(mod);
  }

  async updateNavigationItem(id: string, patch: Partial<NavigationMenuEntry>): Promise<NavigationMenuEntry | null> {
    const item = this.fallback.navigation.find((n) => n.id === id);
    if (!item) return null;
    Object.assign(item, patch);
    try {
      await this.prisma.navigationItem.update({
        where: { id },
        data: { labelEn: item.labelEn, labelAr: item.labelAr, sortOrder: item.sortOrder, isActive: item.isActive },
      });
    } catch {
      // Seed fallback item if not yet persisted
    }
    return structuredClone(item);
  }

  async toggleAction(id: string, isActive: boolean): Promise<SystemActionDef | null> {
    const act = this.fallback.actions.find((a) => a.id === id);
    if (!act) return null;
    act.isActive = isActive;
    return structuredClone(act);
  }

  async upsertUser(user: CoreUserAccount): Promise<CoreUserAccount> {
    const idx = this.fallback.users.findIndex((u) => u.id === user.id);
    if (idx >= 0) this.fallback.users[idx] = structuredClone(user);
    else this.fallback.users.unshift(structuredClone(user));
    return structuredClone(user);
  }

  async upsertGroup(group: UserGroup): Promise<UserGroup> {
    const idx = this.fallback.groups.findIndex((g) => g.id === group.id);
    if (idx >= 0) this.fallback.groups[idx] = structuredClone(group);
    else this.fallback.groups.unshift(structuredClone(group));
    return structuredClone(group);
  }

  async updateRoleActionGrant(
    role: SystemRole,
    moduleCode: string,
    action: ActionPermissionKey,
    enabled: boolean
  ): Promise<RoleActionGrant | null> {
    const grant = this.fallback.roleGrants.find((rg) => rg.role === role);
    if (!grant) return null;
    const set = new Set(grant.permissions[moduleCode] ?? []);
    if (enabled) set.add(action);
    else set.delete(action);
    grant.permissions[moduleCode] = Array.from(set);
    return structuredClone(grant);
  }

  async revokeSession(sessionId: string): Promise<ActiveSessionRecord | null> {
    const ses = this.fallback.sessions.find((s) => s.id === sessionId);
    if (!ses) return null;
    ses.status = 'revoked';
    try {
      await this.prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
    } catch {
      // Ignore if synthetic session id
    }
    return structuredClone(ses);
  }

  async updateSecurityPolicy(patch: Partial<SecurityPolicyConfig>): Promise<SecurityPolicyConfig> {
    this.fallback.securityPolicy = { ...this.fallback.securityPolicy, ...patch };
    return structuredClone(this.fallback.securityPolicy);
  }

  async upsertSequence(rule: SequenceRule): Promise<SequenceRule> {
    const idx = this.fallback.sequences.findIndex((s) => s.key === rule.key);
    if (idx >= 0) this.fallback.sequences[idx] = structuredClone(rule);
    else this.fallback.sequences.push(structuredClone(rule));
    const organizationId = await this.getOrgId();
    try {
      await this.prisma.sequence.upsert({
        where: { organizationId_key: { organizationId, key: rule.key } },
        update: { prefix: rule.prefix, currentValue: rule.currentValue, pattern: rule.pattern, padding: rule.padding, resetCycle: rule.resetCycle, lastResetKey: rule.lastResetKey },
        create: { organizationId, key: rule.key, prefix: rule.prefix, currentValue: rule.currentValue, pattern: rule.pattern, padding: rule.padding, resetCycle: rule.resetCycle, lastResetKey: rule.lastResetKey },
      });
    } catch {
      // Ignore if schema not migrated yet
    }
    return structuredClone(rule);
  }

  async saveSequenceState(rule: SequenceRule): Promise<void> {
    await this.upsertSequence(rule);
  }

  async upsertConfig(entry: GlobalConfigEntry): Promise<GlobalConfigEntry> {
    const idx = this.fallback.configs.findIndex((c) => c.key === entry.key);
    if (idx >= 0) this.fallback.configs[idx] = structuredClone(entry);
    else this.fallback.configs.push(structuredClone(entry));
    const organizationId = await this.getOrgId();
    try {
      await this.prisma.configuration.upsert({
        where: { organizationId_key: { organizationId, key: entry.key } },
        update: { valueJson: { category: entry.category, labelEn: entry.labelEn, labelAr: entry.labelAr, valueType: entry.valueType, value: entry.value, branchId: entry.branchId } },
        create: { organizationId, key: entry.key, valueJson: { category: entry.category, labelEn: entry.labelEn, labelAr: entry.labelAr, valueType: entry.valueType, value: entry.value, branchId: entry.branchId } },
      });
    } catch {
      // Ignore if offline
    }
    return structuredClone(entry);
  }

  async upsertVariable(entry: GlobalVariableEntry): Promise<GlobalVariableEntry> {
    const idx = this.fallback.variables.findIndex((v) => v.key === entry.key);
    if (idx >= 0) this.fallback.variables[idx] = structuredClone(entry);
    else this.fallback.variables.push(structuredClone(entry));
    return structuredClone(entry);
  }

  async upsertLocalizationOverride(entry: LocalizationOverrideEntry): Promise<LocalizationOverrideEntry> {
    const idx = this.fallback.localizationOverrides.findIndex((l) => l.key === entry.key);
    if (idx >= 0) this.fallback.localizationOverrides[idx] = structuredClone(entry);
    else this.fallback.localizationOverrides.unshift(structuredClone(entry));
    return structuredClone(entry);
  }

  async upsertSystemMessage(entry: SystemMessageEntry): Promise<SystemMessageEntry> {
    const idx = this.fallback.systemMessages.findIndex((m) => m.code === entry.code);
    if (idx >= 0) this.fallback.systemMessages[idx] = structuredClone(entry);
    else this.fallback.systemMessages.unshift(structuredClone(entry));
    return structuredClone(entry);
  }

  async upsertWorkflow(wf: ApprovalWorkflowDef): Promise<ApprovalWorkflowDef> {
    const idx = this.fallback.workflows.findIndex((w) => w.code === wf.code);
    if (idx >= 0) this.fallback.workflows[idx] = structuredClone(wf);
    else this.fallback.workflows.unshift(structuredClone(wf));
    const organizationId = await this.getOrgId();
    try {
      await this.prisma.approvalWorkflow.upsert({
        where: { code: wf.code },
        update: { module: wf.moduleCode, stepsJson: wf.stages },
        create: { organizationId, code: wf.code, module: wf.moduleCode, stepsJson: wf.stages },
      });
    } catch {
      // Ignore if offline
    }
    return structuredClone(wf);
  }

  async saveApprovalRequest(req: ApprovalRequestItem): Promise<ApprovalRequestItem> {
    const idx = this.fallback.approvalRequests.findIndex((r) => r.id === req.id);
    if (idx >= 0) this.fallback.approvalRequests[idx] = structuredClone(req);
    else this.fallback.approvalRequests.unshift(structuredClone(req));
    return structuredClone(req);
  }

  async updatePrintTemplate(code: PrintDocumentType, patch: Partial<PrintTemplateDef>): Promise<PrintTemplateDef | null> {
    const tpl = this.fallback.printTemplates.find((p) => p.code === code);
    if (!tpl) return null;
    Object.assign(tpl, patch);
    return structuredClone(tpl);
  }

  async upsertNotificationRule(rule: NotificationRuleDef): Promise<NotificationRuleDef> {
    const idx = this.fallback.notificationRules.findIndex((n) => n.code === rule.code);
    if (idx >= 0) this.fallback.notificationRules[idx] = structuredClone(rule);
    else this.fallback.notificationRules.unshift(structuredClone(rule));
    return structuredClone(rule);
  }

  async recordBatchJob(job: BatchIoJobRecord): Promise<BatchIoJobRecord> {
    this.fallback.batchJobs.unshift(structuredClone(job));
    return structuredClone(job);
  }

  async appendAuditDiff(entry: AuditDiffEntry): Promise<void> {
    this.fallback.auditDiffs.unshift(structuredClone(entry));
    try {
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
    } catch {
      // Ignore if DB unavailable
    }
  }
}
