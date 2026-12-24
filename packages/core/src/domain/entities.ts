import type { Language } from '@momken/shared';

export type CoreRoleCode = string;
export type CoreNavigationCode = string;

export type ActionPermissionKey = 'view' | 'create' | 'update' | 'delete' | 'approve' | 'export' | 'print';

export type ShellLayoutStyle = 'classic-sidebar' | 'compact-rail' | 'top-menubar';
export type PageFrameStyle = 'fluid' | 'editorial' | 'dense-grid';
export type FontScalePreset = 'sm' | 'md' | 'lg';

export interface ErpModuleDef {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  category: 'core' | 'sis' | 'academics' | 'finance' | 'operations' | 'governance';
  version: string;
  owner: string;
  dependencies: string[];
  isCoreLocked: boolean;
  isActive: boolean;
  descriptionEn: string;
  descriptionAr: string;
}

export interface NavigationMenuEntry {
  id: string;
  code: CoreNavigationCode;
  moduleCode: string;
  groupKey: 'overview' | 'sis' | 'academics' | 'finance' | 'operations' | 'enterprise' | 'core' | 'portals';
  labelEn: string;
  labelAr: string;
  iconName: string;
  route: string;
  requiredPermission: string;
  sortOrder: number;
  isActive: boolean;
}

export interface SystemActionDef {
  id: string;
  code: string;
  moduleCode: string;
  actionType: ActionPermissionKey;
  labelEn: string;
  labelAr: string;
  scope: 'toolbar' | 'row' | 'bulk';
  requiresConfirmation: boolean;
  auditable: boolean;
  isActive: boolean;
}

export interface CoreUserAccount {
  id: string;
  email: string;
  displayNameEn: string;
  displayNameAr: string;
  primaryRole: CoreRoleCode;
  groupIds: string[];
  branchIds: string[];
  defaultBranchId: string;
  preferredLanguage: Language;
  mfaEnabled: boolean;
  status: 'active' | 'locked' | 'invited';
  lastLoginAt: string;
}

export interface UserGroup {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  branchScope: string[];
  permissions: Record<string, ActionPermissionKey[]>;
}

export interface RoleActionGrant {
  role: CoreRoleCode;
  labelEn: string;
  labelAr: string;
  permissions: Record<string, ActionPermissionKey[]>;
}

export interface ActiveSessionRecord {
  id: string;
  userId: string;
  userEmail: string;
  userNameEn: string;
  deviceLabel: string;
  ipAddress: string;
  branchCode: string;
  issuedAt: string;
  expiresAt: string;
  status: 'active' | 'revoked';
}

export interface SecurityPolicyConfig {
  minPasswordLength: number;
  requireUppercaseAndSymbol: boolean;
  mfaRequiredForAdmins: boolean;
  maxFailedAttempts: number;
  sessionTimeoutMinutes: number;
  refreshRotationEnabled: boolean;
  enforceBranchIsolation: boolean;
}

export type SequenceResetCycle = 'never' | 'yearly' | 'monthly';

export interface SequenceRule {
  id: string;
  key: string;
  labelEn: string;
  labelAr: string;
  prefix: string;
  pattern: string;
  padding: number;
  currentValue: number;
  resetCycle: SequenceResetCycle;
  lastResetKey: string;
}

export type GlobalConfigValueType = 'string' | 'number' | 'boolean' | 'json';

export interface GlobalConfigEntry {
  id: string;
  key: string;
  category: 'general' | 'academic' | 'finance' | 'security' | 'ui';
  labelEn: string;
  labelAr: string;
  valueType: GlobalConfigValueType;
  value: string;
  branchId: string | 'all';
  descriptionEn?: string;
  descriptionAr?: string;
  isSystem?: boolean;
  updatedAt: string;
}

export type GlobalVariableCategory = 'org' | 'academic' | 'finance' | 'comms' | 'security' | 'custom';

export interface GlobalVariableEntry {
  id: string;
  key: string;
  category?: GlobalVariableCategory;
  labelEn: string;
  labelAr: string;
  value: string;
  branchOverride: Record<string, string>;
  isSecret?: boolean;
  descriptionEn: string;
  descriptionAr: string;
  updatedAt?: string;
}

export interface ConfigValidationResult {
  valid: boolean;
  errorsEn: string[];
  errorsAr: string[];
}

export interface TemplateInterpolationReport {
  output: string;
  usedKeys: string[];
  resolvedKeys: string[];
  unresolvedKeys: string[];
}

export interface SettingsBundlePayload {
  schemaVersion: 1;
  exportedAt: string;
  configs: GlobalConfigEntry[];
  variables: GlobalVariableEntry[];
  localizationOverrides: LocalizationOverrideEntry[];
  systemMessages: SystemMessageEntry[];
  securityPolicy?: SecurityPolicyConfig;
}

export interface LocalizationOverrideEntry {
  id: string;
  key: string;
  moduleCode: string;
  en: string;
  ar: string;
  updatedAt: string;
}

export interface SystemMessageEntry {
  id: string;
  code: string;
  severity: 'info' | 'success' | 'warning' | 'error';
  moduleCode: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
}

export interface ApprovalStageDef {
  order: number;
  nameEn: string;
  nameAr: string;
  approverRole: CoreRoleCode;
  approverGroupCode?: string;
  slaHours: number;
}

export interface ApprovalWorkflowDef {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  moduleCode: string;
  entityType: 'admission' | 'student_transfer' | 'fee_waiver' | 'purchase_order' | 'leave_request';
  conditionLabel: string;
  isActive: boolean;
  stages: ApprovalStageDef[];
}

export interface ApprovalStepDecision {
  stageOrder: number;
  stageNameEn: string;
  stageNameAr: string;
  actorName: string;
  actorRole: CoreRoleCode;
  decision: 'approved' | 'rejected';
  comment: string;
  decidedAt: string;
}

export interface ApprovalRequestItem {
  id: string;
  requestNo: string;
  workflowId: string;
  workflowCode: string;
  moduleCode: string;
  entityType: ApprovalWorkflowDef['entityType'];
  entityId: string;
  titleEn: string;
  titleAr: string;
  requesterName: string;
  branchId: string;
  currentStage: number;
  totalStages: number;
  status: 'pending' | 'approved' | 'rejected';
  amount?: number;
  createdAt: string;
  history: ApprovalStepDecision[];
}

export type PrintDocumentType = 'transcript' | 'id_card' | 'invoice' | 'payslip' | 'report';

export interface PrintTemplateDef {
  id: string;
  code: PrintDocumentType;
  nameEn: string;
  nameAr: string;
  paperSize: 'A4' | 'Letter' | 'CR80';
  orientation: 'portrait' | 'landscape';
  marginMm: number;
  showOrgHeader: boolean;
  showQrVerification: boolean;
  showWatermark: boolean;
  watermarkText: string;
  footerNoteEn: string;
  footerNoteAr: string;
  accentHex: string;
}

export interface NotificationRuleDef {
  id: string;
  code: string;
  eventKey: string;
  nameEn: string;
  nameAr: string;
  channels: Array<'in_app' | 'email' | 'sms'>;
  subjectEn: string;
  subjectAr: string;
  bodyEn: string;
  bodyAr: string;
  isActive: boolean;
}

export interface BatchIoJobRecord {
  id: string;
  jobNo: string;
  direction: 'import' | 'export';
  entityType: 'students' | 'guardians' | 'invoices' | 'staff';
  format: 'csv' | 'json';
  fileName: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  status: 'dry_run' | 'completed' | 'failed';
  actorName: string;
  branchId: string;
  createdAt: string;
  errors: Array<{ row: number; field: string; message: string }>;
}

export interface SystemLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  moduleCode: string;
  correlationId: string;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  branchId: string;
  message: string;
}

export interface AuditFieldDiff {
  field: string;
  before: string;
  after: string;
  kind: 'added' | 'changed' | 'removed';
}

export interface AuditDiffEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: CoreRoleCode;
  action: string;
  moduleCode: string;
  entityType: string;
  entityId: string;
  branchId: string;
  correlationId: string;
  summaryEn: string;
  summaryAr: string;
  beforeJson: Record<string, unknown>;
  afterJson: Record<string, unknown>;
}

export interface DynamicFieldOption {
  value: string;
  labelEn: string;
  labelAr: string;
}

export interface DynamicFieldSchema {
  name: string;
  labelEn: string;
  labelAr: string;
  type: 'text' | 'number' | 'email' | 'date' | 'select' | 'switch' | 'textarea';
  required?: boolean;
  placeholderEn?: string;
  placeholderAr?: string;
  dir?: 'ltr' | 'rtl';
  colSpan?: 1 | 2;
  options?: DynamicFieldOption[];
}

export interface CoreSnapshot {
  modules: ErpModuleDef[];
  navigation: NavigationMenuEntry[];
  actions: SystemActionDef[];
  users: CoreUserAccount[];
  groups: UserGroup[];
  roleGrants: RoleActionGrant[];
  sessions: ActiveSessionRecord[];
  securityPolicy: SecurityPolicyConfig;
  sequences: SequenceRule[];
  configs: GlobalConfigEntry[];
  variables: GlobalVariableEntry[];
  localizationOverrides: LocalizationOverrideEntry[];
  systemMessages: SystemMessageEntry[];
  workflows: ApprovalWorkflowDef[];
  approvalRequests: ApprovalRequestItem[];
  printTemplates: PrintTemplateDef[];
  notificationRules: NotificationRuleDef[];
  batchJobs: BatchIoJobRecord[];
  systemLogs: SystemLogEntry[];
  auditDiffs: AuditDiffEntry[];
}
