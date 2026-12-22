export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
  correlationId: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  correlationId: string;
  timestamp: string;
}

export interface PaginationQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  branchId?: string;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface AuthSessionUser {
  id: string;
  tenantId: string;
  tenantCode: string;
  organizationId?: string;
  organizationCode?: string;
  fiscalYearId?: string;
  fiscalYearCode?: string;
  email: string;
  displayName: string;
  role: string;
  branchIds: string[];
  defaultBranchId: string | null;
  preferredLanguage: 'ar' | 'en';
  mfaEnabled?: boolean;
  permissions: string[];
}

export interface SetupCurrencyInput {
  code: string;
  nameEn: string;
  nameAr: string;
  symbol: string;
  subUnit: string;
  rate: number;
  isLocal: boolean;
}

export interface SetupOrganizationInput {
  code: string;
  nameEn: string;
  nameAr: string;
  taxNumber?: string;
  email?: string;
  phone?: string;
  website?: string;
  calendarType?: 'gregorian' | 'hijri';
  workWeek?: string[];
}

export interface SetupBranchInput {
  code: string;
  nameEn: string;
  nameAr: string;
  cityEn: string;
  cityAr: string;
  address?: string;
  phone?: string;
  capacity?: number;
}

export interface SetupFiscalYearInput {
  code: string;
  startDate: string;
  endDate: string;
}

export interface BootstrapSetupPayload {
  email: string;
  displayName: string;
  password: string;
  organization?: SetupOrganizationInput;
  mainBranch?: SetupBranchInput;
  currencies?: SetupCurrencyInput[];
  defaultCurrency?: string;
  languages?: Array<'ar' | 'en'>;
  defaultLanguage?: 'ar' | 'en';
  fiscalYear?: SetupFiscalYearInput;
  timezone?: string;
}

export interface LoginContextOrganization {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  defaultLanguage: 'ar' | 'en';
  defaultCurrency: string;
}

export interface LoginContextBranch {
  id: string;
  organizationId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  cityEn?: string;
  cityAr?: string;
}

export interface LoginContextFiscalYear {
  id: string;
  organizationId: string;
  code: string;
  startDate: string;
  endDate: string;
  isClosed: boolean;
}

export interface LoginContextResponse {
  needsBootstrap: boolean;
  organizations: LoginContextOrganization[];
  branches: LoginContextBranch[];
  fiscalYears: LoginContextFiscalYear[];
  defaultCurrency: string;
  defaultLanguage: 'ar' | 'en';
  enabledLanguages: Array<'ar' | 'en'>;
}

export interface LoginPayload {
  email: string;
  password: string;
  organizationId?: string;
  branchId?: string;
  fiscalYearId?: string;
  fiscalYearCode?: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  expiresInSeconds: number;
  user: AuthSessionUser;
}

export interface AuthMfaChallengeResponse {
  mfaRequired: true;
  mfaChallengeToken: string;
  expiresInSeconds: number;
}

export type AuthLoginResponse = AuthTokenResponse | AuthMfaChallengeResponse;

export interface AuthSessionRecord {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface MfaSetupResponse {
  secret: string;
  otpAuthUri: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateProfilePayload {
  displayName?: string;
  preferredLanguage?: 'ar' | 'en';
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

export interface NavigationCapabilityItem {
  id: string;
  groupKey: string;
  labelEn: string;
  labelAr: string;
  icon: string;
  route: string;
  requiredPermission: string | null;
  sortOrder: number;
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestamp: string;
  checks: {
    database: 'up' | 'down' | 'unconfigured';
    redis: 'up' | 'down' | 'unconfigured';
  };
}

export const MODULE_CODES = [
  'organization',
  'branches',
  'auth',
  'users',
  'access-control',
  'students',
  'admissions',
  'guardians',
  'academics',
  'classes',
  'subjects',
  'timetables',
  'attendance',
  'examinations',
  'grading',
  'teachers',
  'fees',
  'accounting',
  'hr',
  'payroll',
  'library',
  'transportation',
  'inventory',
  'procurement',
  'facilities',
  'communication',
  'documents',
  'reports',
] as const;

export type ModuleCode = (typeof MODULE_CODES)[number];
