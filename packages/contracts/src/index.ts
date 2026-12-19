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
  email: string;
  displayName: string;
  role: string;
  branchIds: string[];
  defaultBranchId: string | null;
  preferredLanguage: 'ar' | 'en';
  permissions: string[];
}

export interface AuthTokenResponse {
  accessToken: string;
  expiresInSeconds: number;
  user: AuthSessionUser;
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
