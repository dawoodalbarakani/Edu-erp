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
  SystemLogEntry,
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

export class CorePersistenceUnsupportedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CorePersistenceUnsupportedError';
  }
}

export class PrismaCoreRepository implements CoreRepository {
  private readonly fallback = createInitialCoreSnapshot();

  constructor(private readonly prisma: PrismaCoreClient) {}

  private async getOrgId(): Promise<string> {
    const organization = await this.prisma.organization.findFirst({ select: { id: true } });
    if (!organization?.id) {
      throw new Error('Core persistence requires an initialized organization record.');
    }
    return String(organization.id);
  }

  async getSnapshot(): Promise<CoreSnapshot> {
    const [
      moduleRows,
      actionRows,
      userRows,
      groupRows,
      roleRows,
      policyRow,
      sequences,
      configs,
      workflows,
      requests,
      auditRows,
      sessionRows,
      navRows,
      varRows,
      locRows,
      msgRows,
      printRows,
      notificationRows,
      batchRows,
      systemLogRows,
    ] = await Promise.all([
      this.prisma.erpModule.findMany(),
      this.prisma.systemAction.findMany(),
      this.prisma.user.findMany({ include: { roles: { include: { role: true } }, branches: true } }),
      this.prisma.userGroup.findMany(),
      this.prisma.role.findMany({ include: { permissions: { include: { permission: true } } } }),
      this.prisma.securityPolicy.findFirst(),
      this.prisma.sequence.findMany(),
      this.prisma.configuration.findMany(),
      this.prisma.approvalWorkflow.findMany(),
      this.prisma.approvalRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 40 }),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.session.findMany({
        include: { user: { include: { branches: { include: { branch: true } } } } },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      this.prisma.navigationItem.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.globalVariable.findMany(),
      this.prisma.localizationOverride.findMany(),
      this.prisma.systemMessage.findMany(),
      this.prisma.printTemplate.findMany(),
      this.prisma.notificationRule.findMany(),
      this.prisma.batchIoJob.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.systemLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);

    const staticModuleMetadata = new Map<string, ErpModuleDef>(this.fallback.modules.map((module) => [module.code, module] as const));
    const modules: ErpModuleDef[] = moduleRows.map((row) => {
      const metadata = staticModuleMetadata.get(String(row.code));
      return {
        id: String(row.id),
        code: String(row.code),
        nameEn: String(row.nameEn),
        nameAr: String(row.nameAr),
        category: String(row.category) as ErpModuleDef['category'],
        version: String(row.version || '1.0.0'),
        owner: metadata?.owner ?? 'platform',
        dependencies: metadata?.dependencies ?? [],
        isCoreLocked: Boolean(row.isCoreLocked),
        isActive: Boolean(row.isActive),
        descriptionEn: metadata?.descriptionEn ?? '',
        descriptionAr: metadata?.descriptionAr ?? '',
      };
    });

    const users: CoreUserAccount[] = userRows.map((row) => {
      const userRoles = Array.isArray(row.roles) ? row.roles as Array<Record<string, unknown>> : [];
      const role = userRoles[0]?.role as Record<string, unknown> | undefined;
      const branches = Array.isArray(row.branches) ? row.branches as Array<Record<string, unknown>> : [];
      const branchIds = branches.map((branch) => String(branch.branchId));
      const defaultBranch = branches.find((branch) => Boolean(branch.isDefault));
      const displayName = String(row.displayName || row.email);
      return {
        id: String(row.id),
        email: String(row.email),
        displayNameEn: displayName,
        displayNameAr: displayName,
        primaryRole: String(role?.code || 'teacher') as SystemRole,
        groupIds: [],
        branchIds,
        defaultBranchId: defaultBranch ? String(defaultBranch.branchId) : branchIds[0] || '',
        preferredLanguage: String(row.preferredLanguage || 'ar') as CoreUserAccount['preferredLanguage'],
        mfaEnabled: Boolean(row.mfaEnabled),
        status: Boolean(row.isActive) ? 'active' : 'locked',
        lastLoginAt: row.lastLoginAt instanceof Date ? row.lastLoginAt.toISOString() : '',
      };
    });

    const groups: UserGroup[] = groupRows.map((row) => ({
      id: String(row.id),
      code: String(row.code),
      nameEn: String(row.nameEn),
      nameAr: String(row.nameAr),
      descriptionEn: String(row.descriptionEn || ''),
      descriptionAr: String(row.descriptionAr || ''),
      branchScope: Array.isArray(row.branchScope) ? row.branchScope.map(String) : ['all'],
      permissions: row.permissions && typeof row.permissions === 'object' && !Array.isArray(row.permissions)
        ? row.permissions as UserGroup['permissions']
        : {},
    }));

    const roleGrants: RoleActionGrant[] = roleRows.map((row) => {
      const permissions: RoleActionGrant['permissions'] = {};
      const grants = Array.isArray(row.permissions) ? row.permissions as Array<Record<string, unknown>> : [];
      for (const grant of grants) {
        const permission = grant.permission as Record<string, unknown> | undefined;
        if (!permission) continue;
        const moduleCode = String(permission.module || String(permission.code || '').split('.')[0]);
        const action = String(permission.code || '').split('.').at(-1) as ActionPermissionKey;
        if (!['view', 'create', 'update', 'delete', 'approve', 'export', 'print'].includes(action)) continue;
        const current = new Set(permissions[moduleCode] ?? []);
        current.add(action);
        permissions[moduleCode] = Array.from(current);
      }
      return {
        role: String(row.code) as SystemRole,
        labelEn: String(row.nameEn),
        labelAr: String(row.nameAr),
        permissions,
      };
    });

    const actions: SystemActionDef[] = actionRows.map((row) => ({
      id: String(row.id),
      code: String(row.code),
      moduleCode: String(row.moduleCode),
      actionType: String(row.actionType) as ActionPermissionKey,
      labelEn: String(row.labelEn),
      labelAr: String(row.labelAr),
      scope: String(row.scope || 'toolbar') as SystemActionDef['scope'],
      requiresConfirmation: Boolean(row.requiresConfirmation),
      auditable: Boolean(row.auditable),
      isActive: Boolean(row.isActive),
    }));

    return {
      modules,
      navigation: navRows.map((row) => ({
        id: String(row.id),
        code: String(row.code) as NavigationMenuEntry['code'],
        moduleCode: String(row.groupKey || 'core'),
        groupKey: String(row.groupKey || 'core') as NavigationMenuEntry['groupKey'],
        labelEn: String(row.labelEn),
        labelAr: String(row.labelAr),
        iconName: String(row.icon || 'LayoutDashboard'),
        route: String(row.route || '/'),
        requiredPermission: String(row.requiredPermission || 'core.view'),
        sortOrder: Number(row.sortOrder ?? 0),
        isActive: Boolean(row.isActive ?? true),
      })),
      actions,
      users,
      groups,
      roleGrants,
      sessions: sessionRows.map((row) => {
        const user = row.user as Record<string, unknown> | undefined;
        const branches = Array.isArray(user?.branches) ? user.branches as Array<Record<string, unknown>> : [];
        const firstBranch = branches[0]?.branch as Record<string, unknown> | undefined;
        return {
          id: String(row.id),
          userId: String(row.userId),
          userEmail: String(user?.email || ''),
          userNameEn: String(user?.displayName || ''),
          deviceLabel: String(row.userAgent || 'Browser Session'),
          ipAddress: String(row.ipAddress || ''),
          branchCode: String(firstBranch?.code || ''),
          issuedAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt || ''),
          expiresAt: row.expiresAt instanceof Date ? row.expiresAt.toISOString() : String(row.expiresAt || ''),
          status: row.revokedAt ? 'revoked' : 'active',
        };
      }),
      securityPolicy: policyRow ? {
        minPasswordLength: Number(policyRow.minPasswordLength ?? 10),
        requireUppercaseAndSymbol: Boolean(policyRow.requireUppercaseAndSymbol ?? true),
        mfaRequiredForAdmins: Boolean(policyRow.mfaRequiredForAdmins ?? true),
        maxFailedAttempts: Number(policyRow.maxFailedAttempts ?? 5),
        sessionTimeoutMinutes: Number(policyRow.sessionTimeoutMinutes ?? 30),
        refreshRotationEnabled: Boolean(policyRow.refreshRotationEnabled ?? true),
        enforceBranchIsolation: Boolean(policyRow.enforceBranchIsolation ?? true),
      } : {
        minPasswordLength: 10,
        requireUppercaseAndSymbol: true,
        mfaRequiredForAdmins: true,
        maxFailedAttempts: 5,
        sessionTimeoutMinutes: 30,
        refreshRotationEnabled: true,
        enforceBranchIsolation: true,
      },
      sequences: sequences.map((row) => ({
        id: String(row.id),
        key: String(row.key),
        labelEn: String(row.labelEn || row.key),
        labelAr: String(row.labelAr || row.key),
        prefix: String(row.prefix || 'SEQ'),
        pattern: String(row.pattern || '{PREFIX}-{YYYY}-{SEQ:4}'),
        padding: Number(row.padding ?? 4),
        currentValue: Number(row.currentValue ?? 0),
        resetCycle: String(row.resetCycle || 'yearly') as SequenceRule['resetCycle'],
        lastResetKey: String(row.lastResetKey || ''),
      })),
      configs: configs.map((row) => {
        const payload = row.valueJson && typeof row.valueJson === 'object'
          ? row.valueJson as Record<string, unknown>
          : {};
        return {
          id: String(row.id),
          key: String(row.key),
          category: String(payload.category || 'general') as GlobalConfigEntry['category'],
          labelEn: String(payload.labelEn || row.key),
          labelAr: String(payload.labelAr || row.key),
          valueType: String(payload.valueType || 'string') as GlobalConfigEntry['valueType'],
          value: String(payload.value ?? ''),
          branchId: String(payload.branchId || 'all'),
          descriptionEn: payload.descriptionEn ? String(payload.descriptionEn) : undefined,
          descriptionAr: payload.descriptionAr ? String(payload.descriptionAr) : undefined,
          isSystem: Boolean(payload.isSystem ?? false),
          updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString().slice(0, 10) : String(row.updatedAt || '').slice(0, 10),
        };
      }),
      variables: varRows.map((row) => {
        const rawOverrides = row.branchOverride;
        const overrides = rawOverrides && typeof rawOverrides === 'object' && !Array.isArray(rawOverrides)
          ? rawOverrides as Record<string, unknown>
          : {};
        const branchOverride: Record<string, string> = {};
        let metadata: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(overrides)) {
          if (key === '__meta' && value && typeof value === 'object') metadata = value as Record<string, unknown>;
          else branchOverride[key] = String(value ?? '');
        }
        return {
          id: String(row.id),
          key: String(row.key),
          category: metadata.category ? String(metadata.category) as GlobalVariableEntry['category'] : undefined,
          labelEn: String(row.labelEn || row.key),
          labelAr: String(row.labelAr || row.key),
          value: String(row.value ?? ''),
          branchOverride,
          isSecret: Boolean(metadata.isSecret ?? false),
          descriptionEn: String(metadata.descriptionEn || ''),
          descriptionAr: String(metadata.descriptionAr || ''),
          updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString().slice(0, 10) : undefined,
        };
      }),
      localizationOverrides: locRows.map((row) => ({
        id: String(row.id),
        key: String(row.key),
        moduleCode: String(row.moduleCode || 'core'),
        en: String(row.en ?? ''),
        ar: String(row.ar ?? ''),
        updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString().slice(0, 10) : String(row.updatedAt || '').slice(0, 10),
      })),
      systemMessages: msgRows.map((row) => ({
        id: String(row.id),
        code: String(row.code),
        severity: String(row.severity || 'info') as SystemMessageEntry['severity'],
        moduleCode: String(row.moduleCode || 'core'),
        titleEn: String(row.titleEn || row.code),
        titleAr: String(row.titleAr || row.code),
        bodyEn: String(row.bodyEn || ''),
        bodyAr: String(row.bodyAr || ''),
      })),
      workflows: workflows.map((row) => ({
        id: String(row.id),
        code: String(row.code),
        nameEn: String(row.nameEn || row.code),
        nameAr: String(row.nameAr || row.code),
        moduleCode: String(row.module),
        entityType: String(row.entityType || 'admission') as ApprovalWorkflowDef['entityType'],
        conditionLabel: String(row.conditionLabel || ''),
        isActive: Boolean(row.isActive ?? true),
        stages: Array.isArray(row.stepsJson) ? row.stepsJson as ApprovalWorkflowDef['stages'] : [],
      })),
      approvalRequests: requests.map((row) => {
        const payload = row.payload && typeof row.payload === 'object'
          ? row.payload as Record<string, unknown>
          : {};
        return {
          id: String(row.id),
          requestNo: String(payload.requestNo || row.id),
          workflowId: String(row.workflowId),
          workflowCode: String(payload.workflowCode || 'WF'),
          moduleCode: String(payload.moduleCode || 'core'),
          entityType: String(row.entityType || 'admission') as ApprovalWorkflowDef['entityType'],
          entityId: String(row.entityId),
          titleEn: String(payload.titleEn || row.entityId),
          titleAr: String(payload.titleAr || row.entityId),
          requesterName: String(payload.requesterName || 'System'),
          branchId: String(payload.branchId || 'all'),
          currentStage: Number(payload.currentStage ?? 1),
          totalStages: Number(payload.totalStages ?? 1),
          status: String(row.status || 'pending') as ApprovalRequestItem['status'],
          amount: typeof payload.amount === 'number' ? payload.amount : undefined,
          createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt || ''),
          history: Array.isArray(payload.history) ? payload.history as ApprovalRequestItem['history'] : [],
        };
      }),
      printTemplates: printRows.map((row) => ({
        id: String(row.id),
        code: String(row.code) as PrintDocumentType,
        nameEn: String(row.nameEn),
        nameAr: String(row.nameAr),
        paperSize: String(row.paperSize || 'A4') as PrintTemplateDef['paperSize'],
        orientation: String(row.orientation || 'portrait') as PrintTemplateDef['orientation'],
        marginMm: Number(row.marginMm ?? 16),
        showOrgHeader: Boolean(row.showOrgHeader),
        showQrVerification: Boolean(row.showQrVerification),
        showWatermark: Boolean(row.showWatermark),
        watermarkText: String(row.watermarkText || ''),
        footerNoteEn: String(row.footerNoteEn || ''),
        footerNoteAr: String(row.footerNoteAr || ''),
        accentHex: String(row.accentHex || '#1d4ed8'),
      })),
      notificationRules: notificationRows.map((row) => ({
        id: String(row.id),
        code: String(row.code),
        eventKey: String(row.eventKey),
        nameEn: String(row.nameEn),
        nameAr: String(row.nameAr),
        channels: Array.isArray(row.channels) ? row.channels as NotificationRuleDef['channels'] : ['in_app'],
        subjectEn: String(row.subjectEn || ''),
        subjectAr: String(row.subjectAr || ''),
        bodyEn: String(row.bodyEn || ''),
        bodyAr: String(row.bodyAr || ''),
        isActive: Boolean(row.isActive),
      })),
      batchJobs: batchRows.map((row) => ({
        id: String(row.id),
        jobNo: String(row.jobNo),
        direction: String(row.direction) as BatchIoJobRecord['direction'],
        entityType: String(row.entityType) as BatchIoJobRecord['entityType'],
        format: String(row.format) as BatchIoJobRecord['format'],
        fileName: String(row.fileName),
        totalRows: Number(row.totalRows ?? 0),
        validRows: Number(row.validRows ?? 0),
        errorRows: Number(row.errorRows ?? 0),
        status: String(row.status) as BatchIoJobRecord['status'],
        actorName: String(row.actorName),
        branchId: String(row.branchId || 'all'),
        createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt || ''),
        errors: Array.isArray(row.errorsJson) ? row.errorsJson as BatchIoJobRecord['errors'] : [],
      })),
      systemLogs: systemLogRows.map((row) => ({
        id: String(row.id),
        timestamp: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt || ''),
        level: String(row.level || 'info') as SystemLogEntry['level'],
        moduleCode: String(row.moduleCode),
        correlationId: String(row.correlationId),
        method: String(row.method),
        path: String(row.path),
        statusCode: Number(row.statusCode),
        durationMs: Number(row.durationMs ?? 0),
        branchId: String(row.branchId || 'all'),
        message: String(row.message),
      })),
      auditDiffs: auditRows.map((row) => ({
        id: String(row.id),
        timestamp: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt || ''),
        actorName: String(row.actorUserId || 'System'),
        actorRole: 'super_admin',
        action: String(row.action),
        moduleCode: String(row.module),
        entityType: String(row.entityType),
        entityId: String(row.entityId || ''),
        branchId: String(row.branchId || 'all'),
        correlationId: String(row.correlationId || ''),
        summaryEn: `${String(row.action)} · ${String(row.entityType)} ${String(row.entityId || '')}`,
        summaryAr: `${String(row.action)} · ${String(row.entityType)} ${String(row.entityId || '')}`,
        beforeJson: row.beforeJson && typeof row.beforeJson === 'object' ? row.beforeJson as Record<string, unknown> : {},
        afterJson: row.afterJson && typeof row.afterJson === 'object' ? row.afterJson as Record<string, unknown> : {},
      })),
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
    throw new CorePersistenceUnsupportedError(
      'Core user writes are not supported here; use the identity provisioning workflow.'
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
    const updatedRole = await this.prisma.role.findFirst({
      where: { id: roleId },
      include: { permissions: { include: { permission: true } } },
    });
    if (!updatedRole) return null;
    const permissions: RoleActionGrant['permissions'] = {};
    const grants = Array.isArray(updatedRole.permissions)
      ? updatedRole.permissions as Array<Record<string, unknown>>
      : [];
    for (const grant of grants) {
      const permission = grant.permission as Record<string, unknown> | undefined;
      if (!permission) continue;
      const key = String(permission.module || String(permission.code || '').split('.')[0]);
      const actionKey = String(permission.code || '').split('.').at(-1) as ActionPermissionKey;
      if (!['view', 'create', 'update', 'delete', 'approve', 'export', 'print'].includes(actionKey)) continue;
      const current = new Set(permissions[key] ?? []);
      current.add(actionKey);
      permissions[key] = Array.from(current);
    }
    return {
      role: String(updatedRole.code) as SystemRole,
      labelEn: String(updatedRole.nameEn),
      labelAr: String(updatedRole.nameAr),
      permissions,
    };
  }
  async revokeSession(sessionId: string): Promise<ActiveSessionRecord | null> {
    const existing = await this.prisma.session.findFirst({
      where: { id: sessionId },
      include: { user: { include: { branches: { include: { branch: true } } } },
    });
    if (!existing) return null;
    const saved = await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
      include: { user: { include: { branches: { include: { branch: true } } } },
    });
    const user = saved.user as Record<string, unknown> | undefined;
    const branches = Array.isArray(user?.branches) ? user.branches as Array<Record<string, unknown>> : [];
    const branch = branches[0]?.branch as Record<string, unknown> | undefined;
    return {
      id: String(saved.id),
      userId: String(saved.userId),
      userEmail: String(user?.email || ''),
      userNameEn: String(user?.displayName || ''),
      deviceLabel: String(saved.userAgent || 'Browser Session'),
      ipAddress: String(saved.ipAddress || ''),
      branchCode: String(branch?.code || ''),
      issuedAt: saved.createdAt instanceof Date ? saved.createdAt.toISOString() : String(saved.createdAt || ''),
      expiresAt: saved.expiresAt instanceof Date ? saved.expiresAt.toISOString() : String(saved.expiresAt || ''),
      status: saved.revokedAt ? 'revoked' : 'active',
    };
  }
  async updateSecurityPolicy(patch: Partial<SecurityPolicyConfig>): Promise<SecurityPolicyConfig> {
    const existing = await this.prisma.securityPolicy.findFirst({ select: { id: true } });
    const saved = existing
      ? await this.prisma.securityPolicy.update({ where: { id: existing.id }, data: patch })
      : await this.prisma.securityPolicy.create({ data: patch });
    return {
      minPasswordLength: Number(saved.minPasswordLength ?? 10),
      requireUppercaseAndSymbol: Boolean(saved.requireUppercaseAndSymbol ?? true),
      mfaRequiredForAdmins: Boolean(saved.mfaRequiredForAdmins ?? true),
      maxFailedAttempts: Number(saved.maxFailedAttempts ?? 5),
      sessionTimeoutMinutes: Number(saved.sessionTimeoutMinutes ?? 30),
      refreshRotationEnabled: Boolean(saved.refreshRotationEnabled ?? true),
      enforceBranchIsolation: Boolean(saved.enforceBranchIsolation ?? true),
    };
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
    const existing = await this.prisma.printTemplate.findFirst({ where: { code } });
    if (!existing) return null;
    const saved = await this.prisma.printTemplate.update({ where: { code }, data: patch });
    return {
      id: String(saved.id),
      code: String(saved.code) as PrintDocumentType,
      nameEn: String(saved.nameEn),
      nameAr: String(saved.nameAr),
      paperSize: String(saved.paperSize || 'A4') as PrintTemplateDef['paperSize'],
      orientation: String(saved.orientation || 'portrait') as PrintTemplateDef['orientation'],
      marginMm: Number(saved.marginMm ?? 16),
      showOrgHeader: Boolean(saved.showOrgHeader),
      showQrVerification: Boolean(saved.showQrVerification),
      showWatermark: Boolean(saved.showWatermark),
      watermarkText: String(saved.watermarkText || ''),
      footerNoteEn: String(saved.footerNoteEn || ''),
      footerNoteAr: String(saved.footerNoteAr || ''),
      accentHex: String(saved.accentHex || '#1d4ed8'),
    };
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
