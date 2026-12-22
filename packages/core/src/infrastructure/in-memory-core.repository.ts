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

export class InMemoryCoreRepository implements CoreRepository {
  private state: CoreSnapshot;

  constructor(initial?: CoreSnapshot) {
    this.state = initial ? structuredClone(initial) : createInitialCoreSnapshot();
  }

  async getSnapshot(): Promise<CoreSnapshot> {
    return structuredClone(this.state);
  }

  async toggleModule(code: string, isActive: boolean): Promise<ErpModuleDef | null> {
    const idx = this.state.modules.findIndex((m) => m.code === code);
    if (idx < 0) return null;
    this.state.modules[idx] = { ...this.state.modules[idx], isActive };
    return structuredClone(this.state.modules[idx]);
  }

  async updateNavigationItem(id: string, patch: Partial<NavigationMenuEntry>): Promise<NavigationMenuEntry | null> {
    const idx = this.state.navigation.findIndex((n) => n.id === id);
    if (idx < 0) return null;
    this.state.navigation[idx] = { ...this.state.navigation[idx], ...patch };
    return structuredClone(this.state.navigation[idx]);
  }

  async toggleAction(id: string, isActive: boolean): Promise<SystemActionDef | null> {
    const idx = this.state.actions.findIndex((a) => a.id === id);
    if (idx < 0) return null;
    this.state.actions[idx] = { ...this.state.actions[idx], isActive };
    return structuredClone(this.state.actions[idx]);
  }

  async upsertUser(user: CoreUserAccount): Promise<CoreUserAccount> {
    const idx = this.state.users.findIndex((u) => u.id === user.id);
    if (idx >= 0) this.state.users[idx] = structuredClone(user);
    else this.state.users.unshift(structuredClone(user));
    return structuredClone(user);
  }

  async upsertGroup(group: UserGroup): Promise<UserGroup> {
    const idx = this.state.groups.findIndex((g) => g.id === group.id);
    if (idx >= 0) this.state.groups[idx] = structuredClone(group);
    else this.state.groups.unshift(structuredClone(group));
    return structuredClone(group);
  }

  async updateRoleActionGrant(
    role: SystemRole,
    moduleCode: string,
    action: ActionPermissionKey,
    enabled: boolean
  ): Promise<RoleActionGrant | null> {
    const idx = this.state.roleGrants.findIndex((rg) => rg.role === role);
    if (idx < 0) return null;
    const target = structuredClone(this.state.roleGrants[idx]);
    const current = new Set(target.permissions[moduleCode] ?? []);
    if (enabled) current.add(action);
    else current.delete(action);
    target.permissions[moduleCode] = Array.from(current);
    this.state.roleGrants[idx] = target;
    return structuredClone(target);
  }

  async revokeSession(sessionId: string): Promise<ActiveSessionRecord | null> {
    const idx = this.state.sessions.findIndex((s) => s.id === sessionId);
    if (idx < 0) return null;
    this.state.sessions[idx] = { ...this.state.sessions[idx], status: 'revoked' };
    return structuredClone(this.state.sessions[idx]);
  }

  async updateSecurityPolicy(patch: Partial<SecurityPolicyConfig>): Promise<SecurityPolicyConfig> {
    this.state.securityPolicy = { ...this.state.securityPolicy, ...patch };
    return structuredClone(this.state.securityPolicy);
  }

  async upsertSequence(rule: SequenceRule): Promise<SequenceRule> {
    const idx = this.state.sequences.findIndex((s) => s.id === rule.id || s.key === rule.key);
    if (idx >= 0) this.state.sequences[idx] = structuredClone(rule);
    else this.state.sequences.push(structuredClone(rule));
    return structuredClone(rule);
  }

  async saveSequenceState(rule: SequenceRule): Promise<void> {
    await this.upsertSequence(rule);
  }

  async upsertConfig(entry: GlobalConfigEntry): Promise<GlobalConfigEntry> {
    const idx = this.state.configs.findIndex((c) => c.id === entry.id || (c.key === entry.key && c.branchId === entry.branchId));
    if (idx >= 0) this.state.configs[idx] = structuredClone(entry);
    else this.state.configs.push(structuredClone(entry));
    return structuredClone(entry);
  }

  async deleteConfig(key: string): Promise<boolean> {
    const idx = this.state.configs.findIndex((c) => c.key === key);
    if (idx < 0) return false;
    this.state.configs.splice(idx, 1);
    return true;
  }

  async upsertVariable(entry: GlobalVariableEntry): Promise<GlobalVariableEntry> {
    const idx = this.state.variables.findIndex((v) => v.id === entry.id || v.key === entry.key);
    if (idx >= 0) this.state.variables[idx] = structuredClone(entry);
    else this.state.variables.push(structuredClone(entry));
    return structuredClone(entry);
  }

  async deleteVariable(key: string): Promise<boolean> {
    const idx = this.state.variables.findIndex((v) => v.key === key);
    if (idx < 0) return false;
    this.state.variables.splice(idx, 1);
    return true;
  }

  async upsertLocalizationOverride(entry: LocalizationOverrideEntry): Promise<LocalizationOverrideEntry> {
    const idx = this.state.localizationOverrides.findIndex((l) => l.id === entry.id || l.key === entry.key);
    if (idx >= 0) this.state.localizationOverrides[idx] = structuredClone(entry);
    else this.state.localizationOverrides.unshift(structuredClone(entry));
    return structuredClone(entry);
  }

  async deleteLocalizationOverride(key: string): Promise<boolean> {
    const idx = this.state.localizationOverrides.findIndex((l) => l.key === key);
    if (idx < 0) return false;
    this.state.localizationOverrides.splice(idx, 1);
    return true;
  }

  async upsertSystemMessage(entry: SystemMessageEntry): Promise<SystemMessageEntry> {
    const idx = this.state.systemMessages.findIndex((m) => m.id === entry.id || m.code === entry.code);
    if (idx >= 0) this.state.systemMessages[idx] = structuredClone(entry);
    else this.state.systemMessages.unshift(structuredClone(entry));
    return structuredClone(entry);
  }

  async deleteSystemMessage(code: string): Promise<boolean> {
    const idx = this.state.systemMessages.findIndex((m) => m.code === code);
    if (idx < 0) return false;
    this.state.systemMessages.splice(idx, 1);
    return true;
  }

  async upsertWorkflow(wf: ApprovalWorkflowDef): Promise<ApprovalWorkflowDef> {
    const idx = this.state.workflows.findIndex((w) => w.id === wf.id || w.code === wf.code);
    if (idx >= 0) this.state.workflows[idx] = structuredClone(wf);
    else this.state.workflows.unshift(structuredClone(wf));
    return structuredClone(wf);
  }

  async saveApprovalRequest(req: ApprovalRequestItem): Promise<ApprovalRequestItem> {
    const idx = this.state.approvalRequests.findIndex((r) => r.id === req.id);
    if (idx >= 0) this.state.approvalRequests[idx] = structuredClone(req);
    else this.state.approvalRequests.unshift(structuredClone(req));
    return structuredClone(req);
  }

  async updatePrintTemplate(code: PrintDocumentType, patch: Partial<PrintTemplateDef>): Promise<PrintTemplateDef | null> {
    const idx = this.state.printTemplates.findIndex((p) => p.code === code);
    if (idx < 0) return null;
    this.state.printTemplates[idx] = { ...this.state.printTemplates[idx], ...patch };
    return structuredClone(this.state.printTemplates[idx]);
  }

  async upsertNotificationRule(rule: NotificationRuleDef): Promise<NotificationRuleDef> {
    const idx = this.state.notificationRules.findIndex((n) => n.id === rule.id || n.code === rule.code);
    if (idx >= 0) this.state.notificationRules[idx] = structuredClone(rule);
    else this.state.notificationRules.unshift(structuredClone(rule));
    return structuredClone(rule);
  }

  async recordBatchJob(job: BatchIoJobRecord): Promise<BatchIoJobRecord> {
    this.state.batchJobs.unshift(structuredClone(job));
    return structuredClone(job);
  }

  async appendAuditDiff(entry: AuditDiffEntry): Promise<void> {
    this.state.auditDiffs.unshift(structuredClone(entry));
  }
}
