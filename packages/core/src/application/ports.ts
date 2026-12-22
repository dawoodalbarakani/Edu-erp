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
import type { SystemRole } from '@manara/domain';

export interface CoreRepository {
  getSnapshot(): Promise<CoreSnapshot>;
  toggleModule(code: string, isActive: boolean): Promise<ErpModuleDef | null>;
  updateNavigationItem(id: string, patch: Partial<NavigationMenuEntry>): Promise<NavigationMenuEntry | null>;
  toggleAction(id: string, isActive: boolean): Promise<SystemActionDef | null>;
  upsertUser(user: CoreUserAccount): Promise<CoreUserAccount>;
  upsertGroup(group: UserGroup): Promise<UserGroup>;
  updateRoleActionGrant(role: SystemRole, moduleCode: string, action: ActionPermissionKey, enabled: boolean): Promise<RoleActionGrant | null>;
  revokeSession(sessionId: string): Promise<ActiveSessionRecord | null>;
  updateSecurityPolicy(patch: Partial<SecurityPolicyConfig>): Promise<SecurityPolicyConfig>;
  upsertSequence(rule: SequenceRule): Promise<SequenceRule>;
  saveSequenceState(rule: SequenceRule): Promise<void>;
  upsertConfig(entry: GlobalConfigEntry): Promise<GlobalConfigEntry>;
  deleteConfig(key: string): Promise<boolean>;
  upsertVariable(entry: GlobalVariableEntry): Promise<GlobalVariableEntry>;
  deleteVariable(key: string): Promise<boolean>;
  upsertLocalizationOverride(entry: LocalizationOverrideEntry): Promise<LocalizationOverrideEntry>;
  deleteLocalizationOverride(key: string): Promise<boolean>;
  upsertSystemMessage(entry: SystemMessageEntry): Promise<SystemMessageEntry>;
  deleteSystemMessage(code: string): Promise<boolean>;
  upsertWorkflow(wf: ApprovalWorkflowDef): Promise<ApprovalWorkflowDef>;
  saveApprovalRequest(req: ApprovalRequestItem): Promise<ApprovalRequestItem>;
  updatePrintTemplate(code: PrintDocumentType, patch: Partial<PrintTemplateDef>): Promise<PrintTemplateDef | null>;
  upsertNotificationRule(rule: NotificationRuleDef): Promise<NotificationRuleDef>;
  recordBatchJob(job: BatchIoJobRecord): Promise<BatchIoJobRecord>;
  appendAuditDiff(entry: AuditDiffEntry): Promise<void>;
}
