import type {
  ApiErrorResponse,
  ApiResponse,
  AuthLoginResponse,
  AuthSessionRecord,
  AuthSessionUser,
  AuthTokenResponse,
  BootstrapSetupPayload,
  ChangePasswordPayload,
  ForgotPasswordPayload,
  LoginContextResponse,
  LoginPayload,
  MfaSetupResponse,
  NavigationCapabilityItem,
  PaginationQuery,
  ResetPasswordPayload,
  UpdateProfilePayload,
} from '@manara/contracts';

export interface NotificationDto {
  id: string;
  tenantId: string;
  userId: string;
  titleEn: string;
  titleAr: string;
  body: string;
  channel: string;
  status: string;
  readAt: string | null;
  createdAt: string;
}

let inMemoryAccessToken: string | null = null;
let apiBaseUrl = '/api/v1';

export function configureApiClient(options: { baseUrl?: string }) {
  if (options.baseUrl) apiBaseUrl = options.baseUrl.replace(/\/$/, '');
}

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly correlationId?: string
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

function buildQueryString(query?: PaginationQuery & Record<string, string | number | boolean | undefined>): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

async function refreshSession(): Promise<boolean> {
  try {
    const res = await fetch(`${apiBaseUrl}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
    if (!res.ok) return false;
    const body = (await res.json()) as ApiResponse<AuthTokenResponse>;
    if (body?.data?.accessToken) {
      inMemoryAccessToken = body.data.accessToken;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { retryOn401?: boolean } = {}
): Promise<ApiResponse<T>> {
  const { retryOn401 = true, headers, ...rest } = options;
  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has('Content-Type') && rest.body) {
    requestHeaders.set('Content-Type', 'application/json');
  }
  requestHeaders.set('X-Requested-With', 'XMLHttpRequest');
  if (inMemoryAccessToken) {
    requestHeaders.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  const res = await fetch(`${apiBaseUrl}${path}`, {
    ...rest,
    headers: requestHeaders,
    credentials: 'include',
  });

  if (res.status === 401 && retryOn401 && !path.startsWith('/auth/')) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, retryOn401: false });
    }
  }

  if (!res.ok) {
    let errorBody: ApiErrorResponse | undefined;
    try {
      errorBody = (await res.json()) as ApiErrorResponse;
    } catch {
      // non-JSON response
    }
    throw new ApiClientError(
      res.status,
      errorBody?.error?.code || 'HTTP_ERROR',
      errorBody?.error?.message || `Request failed (${res.status})`,
      errorBody?.correlationId
    );
  }

  return (await res.json()) as ApiResponse<T>;
}

export const erpApi = {
  auth: {
    status: () => apiRequest<{ needsBootstrap: boolean }>('/auth/status', { retryOn401: false }),
    loginContext: () => apiRequest<LoginContextResponse>('/auth/login-context', { retryOn401: false }),
    bootstrapAdmin: (payload: BootstrapSetupPayload) =>
      apiRequest<AuthTokenResponse>('/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify(payload),
        retryOn401: false,
      }),
    login: (payload: LoginPayload) =>
      apiRequest<AuthLoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
        retryOn401: false,
      }),
    verifyMfaLogin: (payload: { mfaChallengeToken: string; code: string }) =>
      apiRequest<AuthTokenResponse>('/auth/mfa/verify', {
        method: 'POST',
        body: JSON.stringify(payload),
        retryOn401: false,
      }),
    mfaSetup: () => apiRequest<MfaSetupResponse>('/auth/mfa/setup', { method: 'POST' }),
    mfaEnable: (code: string) =>
      apiRequest<{ mfaEnabled: true }>('/auth/mfa/enable', {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),
    mfaDisable: (payload: { password: string; code: string }) =>
      apiRequest<{ mfaEnabled: false }>('/auth/mfa/disable', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    sessions: () => apiRequest<AuthSessionRecord[]>('/auth/sessions'),
    revokeSession: (id: string) =>
      apiRequest<{ revoked: true; id: string }>(`/auth/sessions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    logoutAll: () =>
      apiRequest<{ revokedCount: number }>('/auth/logout-all', { method: 'POST', retryOn401: false }),
    changePassword: (payload: ChangePasswordPayload) =>
      apiRequest<{ changed: true }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    updateProfile: (payload: UpdateProfilePayload) =>
      apiRequest<AuthSessionUser>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    requestPasswordReset: (payload: ForgotPasswordPayload) =>
      apiRequest<{ accepted: true }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(payload),
        retryOn401: false,
      }),
    confirmPasswordReset: (payload: ResetPasswordPayload) =>
      apiRequest<{ reset: true }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(payload),
        retryOn401: false,
      }),
    refresh: () => refreshSession(),
    logout: () => apiRequest<{ loggedOut: true }>('/auth/logout', { method: 'POST', retryOn401: false }),
    me: () => apiRequest<AuthSessionUser>('/auth/me'),
    navigation: (branchId?: string) =>
      apiRequest<NavigationCapabilityItem[]>(`/access-control/navigation${buildQueryString({ branchId })}`),
  },
  resource: <T>(modulePath: string) => ({
    list: (query?: PaginationQuery & Record<string, string | number | boolean | undefined>) =>
      apiRequest<T[]>(`${modulePath}${buildQueryString(query)}`),
    get: (id: string) => apiRequest<T>(`${modulePath}/${encodeURIComponent(id)}`),
    create: (payload: Record<string, unknown>) =>
      apiRequest<T>(modulePath, { method: 'POST', body: JSON.stringify(payload) }),
    update: (id: string, payload: Record<string, unknown>) =>
      apiRequest<T>(`${modulePath}/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    remove: (id: string) =>
      apiRequest<{ deleted: true; id: string }>(`${modulePath}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  }),
  sis: {
    getOverview: () => apiRequest<Record<string, unknown>>('/sis/overview'),
    listHouseholds: () => apiRequest<Record<string, unknown>[]>('/sis/households'),
    getStudent360: (studentId: string) => apiRequest<Record<string, unknown>>(`/sis/students/${encodeURIComponent(studentId)}/360`),
    getLeavingCertificate: (studentId: string) => apiRequest<Record<string, unknown>>(`/sis/students/${encodeURIComponent(studentId)}/leaving-certificate`),
    verifyPickup: (studentId: string, payload: { identifier: string }) =>
      apiRequest<Record<string, unknown>>(`/sis/students/${encodeURIComponent(studentId)}/verify-pickup`, { method: 'POST', body: JSON.stringify(payload) }),
    listGuardians: () => apiRequest<Record<string, unknown>[]>('/sis/guardians'),
    createGuardian: (payload: Record<string, unknown>) => apiRequest<Record<string, unknown>>('/sis/guardians', { method: 'POST', body: JSON.stringify(payload) }),
    updateGuardian: (id: string, payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/sis/guardians/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    linkGuardian: (studentId: string, payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/sis/students/${encodeURIComponent(studentId)}/guardians`, { method: 'POST', body: JSON.stringify(payload) }),
    unlinkGuardian: (studentId: string, guardianId: string) =>
      apiRequest<Record<string, unknown>>(`/sis/students/${encodeURIComponent(studentId)}/guardians/${encodeURIComponent(guardianId)}`, { method: 'DELETE' }),
    listBehavior: (studentId?: string) => apiRequest<Record<string, unknown>[]>(`/sis/behavior${buildQueryString({ studentId })}`),
    createBehavior: (payload: Record<string, unknown>) => apiRequest<Record<string, unknown>>('/sis/behavior', { method: 'POST', body: JSON.stringify(payload) }),
    updateBehaviorStatus: (id: string, payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/sis/behavior/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),
    listCounselorNotes: (studentId?: string) => apiRequest<Record<string, unknown>[]>(`/sis/counselor-notes${buildQueryString({ studentId })}`),
    createCounselorNote: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/sis/counselor-notes', { method: 'POST', body: JSON.stringify(payload) }),
    deleteCounselorNote: (id: string) =>
      apiRequest<{ deleted: true; id: string }>(`/sis/counselor-notes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    listHealthProfiles: () => apiRequest<Record<string, unknown>[]>('/sis/health'),
    upsertHealthProfile: (studentId: string, payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/sis/students/${encodeURIComponent(studentId)}/health`, { method: 'PATCH', body: JSON.stringify(payload) }),
    listClinicVisits: (studentId?: string) => apiRequest<Record<string, unknown>[]>(`/sis/clinic-visits${buildQueryString({ studentId })}`),
    logClinicVisit: (payload: Record<string, unknown>) => apiRequest<Record<string, unknown>>('/sis/clinic-visits', { method: 'POST', body: JSON.stringify(payload) }),
    listVaccinations: (studentId?: string) => apiRequest<Record<string, unknown>[]>(`/sis/vaccinations${buildQueryString({ studentId })}`),
    addVaccination: (payload: Record<string, unknown>) => apiRequest<Record<string, unknown>>('/sis/vaccinations', { method: 'POST', body: JSON.stringify(payload) }),
    verifyVaccination: (id: string, verified: boolean) =>
      apiRequest<Record<string, unknown>>(`/sis/vaccinations/${encodeURIComponent(id)}/verify`, { method: 'PATCH', body: JSON.stringify({ verified }) }),
    listClearances: () => apiRequest<Record<string, unknown>[]>('/sis/clearances'),
    updateClearance: (studentId: string, payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/sis/students/${encodeURIComponent(studentId)}/clearance`, { method: 'PATCH', body: JSON.stringify(payload) }),
    listDocuments: (studentId?: string) => apiRequest<Record<string, unknown>[]>(`/sis/documents${buildQueryString({ studentId })}`),
    addDocument: (studentId: string, payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/sis/students/${encodeURIComponent(studentId)}/documents`, { method: 'POST', body: JSON.stringify(payload) }),
    verifyDocument: (docId: string, payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/sis/documents/${encodeURIComponent(docId)}/verify`, { method: 'PATCH', body: JSON.stringify(payload) }),
    deleteDocument: (docId: string) =>
      apiRequest<{ deleted: true; id: string }>(`/sis/documents/${encodeURIComponent(docId)}`, { method: 'DELETE' }),
    listTransfers: (studentId?: string) => apiRequest<Record<string, unknown>[]>(`/sis/transfers${buildQueryString({ studentId })}`),
    createTransfer: (payload: { studentId: string; toBranchId: string; toSection: string; reason: string; transferDate?: string }) =>
      apiRequest<Record<string, unknown>>('/sis/transfers', { method: 'POST', body: JSON.stringify(payload) }),
    evaluatePromotions: (payload: { gradeFilter?: string; minGpa?: number; minAttendanceRate?: number }) =>
      apiRequest<Record<string, unknown>>('/sis/promotions/evaluate', { method: 'POST', body: JSON.stringify(payload) }),
  },
  notifications: {
    list: () => apiRequest<NotificationDto[]>('/notifications'),
    dispatch: (payload: { userId: string; titleEn: string; titleAr: string; body: string; channel?: 'in_app' }) =>
      apiRequest<{ id: string; status: string; createdAt: string }>('/notifications', { method: 'POST', body: JSON.stringify(payload) }),
    markRead: (id: string) =>
      apiRequest<NotificationDto>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  },
  core: {
    getSnapshot: () => apiRequest<Record<string, unknown>>('/core/snapshot'),
    toggleModule: (code: string, isActive: boolean) =>
      apiRequest<Record<string, unknown>>(`/core/modules/${encodeURIComponent(code)}`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
    updateNavigation: (id: string, patch: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/core/navigation/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
    toggleAction: (id: string, isActive: boolean) =>
      apiRequest<Record<string, unknown>>(`/core/actions/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
    saveUser: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/users', { method: 'PUT', body: JSON.stringify(payload) }),
    saveGroup: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/groups', { method: 'PUT', body: JSON.stringify(payload) }),
    setRolePermission: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/permissions/role', { method: 'PATCH', body: JSON.stringify(payload) }),
    revokeSession: (sessionId: string) =>
      apiRequest<Record<string, unknown>>(`/core/sessions/${encodeURIComponent(sessionId)}/revoke`, { method: 'POST' }),
    updateSecurityPolicy: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/security-policy', { method: 'PATCH', body: JSON.stringify(payload) }),
    saveSequence: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/sequences', { method: 'PUT', body: JSON.stringify(payload) }),
    allocateSequence: (key: string, branchCode?: string) =>
      apiRequest<Record<string, unknown>>(`/core/sequences/${encodeURIComponent(key)}/allocate`, { method: 'POST', body: JSON.stringify({ branchCode }) }),
    listConfigs: (params?: { category?: string; branchId?: string }) => {
      const qs = new URLSearchParams();
      if (params?.category) qs.set('category', params.category);
      if (params?.branchId) qs.set('branchId', params.branchId);
      const q = qs.toString();
      return apiRequest<Array<Record<string, unknown>>>(`/core/configs${q ? `?${q}` : ''}`);
    },
    saveConfig: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/configs', { method: 'PUT', body: JSON.stringify(payload) }),
    deleteConfig: (key: string) =>
      apiRequest<{ key: string; deleted: boolean }>(`/core/configs/${encodeURIComponent(key)}`, { method: 'DELETE' }),
    listVariables: (category?: string) => {
      const qs = category ? `?category=${encodeURIComponent(category)}` : '';
      return apiRequest<Array<Record<string, unknown>>>(`/core/variables${qs}`);
    },
    getResolvedVariables: (branchId?: string) => {
      const qs = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
      return apiRequest<Record<string, string>>(`/core/variables/resolved${qs}`);
    },
    interpolateTemplate: (payload: { template: string; branchId?: string }) =>
      apiRequest<{ output: string; usedKeys: string[]; resolvedKeys: string[]; unresolvedKeys: string[] }>(
        '/core/variables/interpolate',
        { method: 'POST', body: JSON.stringify(payload) }
      ),
    saveVariable: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/variables', { method: 'PUT', body: JSON.stringify(payload) }),
    deleteVariable: (key: string) =>
      apiRequest<{ key: string; deleted: boolean }>(`/core/variables/${encodeURIComponent(key)}`, { method: 'DELETE' }),
    saveLocalization: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/localization', { method: 'PUT', body: JSON.stringify(payload) }),
    deleteLocalization: (key: string) =>
      apiRequest<{ key: string; deleted: boolean }>(`/core/localization/${encodeURIComponent(key)}`, { method: 'DELETE' }),
    saveMessage: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/messages', { method: 'PUT', body: JSON.stringify(payload) }),
    deleteMessage: (code: string) =>
      apiRequest<{ code: string; deleted: boolean }>(`/core/messages/${encodeURIComponent(code)}`, { method: 'DELETE' }),
    exportSettings: () =>
      apiRequest<Record<string, unknown>>('/core/settings/export'),
    importSettings: (bundle: Record<string, unknown>) =>
      apiRequest<{ importedConfigs: number; importedVariables: number; importedOverrides: number; importedMessages: number }>(
        '/core/settings/import',
        { method: 'POST', body: JSON.stringify(bundle) }
      ),
    saveWorkflow: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/workflows', { method: 'PUT', body: JSON.stringify(payload) }),
    decideApproval: (id: string, payload: { decision: 'approved' | 'rejected'; comment: string }) =>
      apiRequest<Record<string, unknown>>(`/core/approvals/${encodeURIComponent(id)}/decide`, { method: 'POST', body: JSON.stringify(payload) }),
    updatePrintTemplate: (code: string, payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/core/print-templates/${encodeURIComponent(code)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    saveNotificationRule: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/notification-rules', { method: 'PUT', body: JSON.stringify(payload) }),
    batchDryRun: (payload: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>('/core/batch-io/dry-run', { method: 'POST', body: JSON.stringify(payload) }),
  },
  corePlatform: {
    listKernelModules: () =>
      apiRequest<{ manifests: Array<Record<string, unknown>>; installations: Array<Record<string, unknown>> }>('/core/kernel/modules'),
    installModule: (code: string) =>
      apiRequest<Record<string, unknown>>(`/core/kernel/modules/${encodeURIComponent(code)}/install`, { method: 'POST' }),
    disableModule: (code: string) =>
      apiRequest<Record<string, unknown>>(`/core/kernel/modules/${encodeURIComponent(code)}/disable`, { method: 'POST' }),
    listModels: () => apiRequest<Array<Record<string, unknown>>>('/core/metadata/models'),
    addCustomField: (modelCode: string, field: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/core/metadata/models/${encodeURIComponent(modelCode)}/fields`, {
        method: 'POST',
        body: JSON.stringify(field),
      }),
    updateCustomField: (modelCode: string, fieldName: string, patch: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(
        `/core/metadata/models/${encodeURIComponent(modelCode)}/fields/${encodeURIComponent(fieldName)}`,
        { method: 'PATCH', body: JSON.stringify(patch) }
      ),
    listRecords: (modelCode: string) =>
      apiRequest<Array<{ id: string; tenantId: string; modelCode: string; branchId?: string; state: string; data: Record<string, unknown> }>>(
        `/core/records/${encodeURIComponent(modelCode)}`
      ),
    createRecord: (modelCode: string, data: Record<string, unknown>, branchId?: string) =>
      apiRequest<{ id: string; tenantId: string; modelCode: string; branchId?: string; state: string; data: Record<string, unknown> }>(
        `/core/records/${encodeURIComponent(modelCode)}`,
        { method: 'POST', body: JSON.stringify({ data, branchId }) }
      ),
    listUiDocuments: () =>
      apiRequest<Array<{ code: string; active: Record<string, unknown> | null; versions: Array<Record<string, unknown>> }>>(
        '/core/ui-documents'
      ),
    saveUiDocumentDraft: (code: string, doc: Record<string, unknown>) =>
      apiRequest<Record<string, unknown>>(`/core/ui-documents/${encodeURIComponent(code)}/draft`, {
        method: 'PUT',
        body: JSON.stringify(doc),
      }),
    publishUiDocument: (code: string, version?: number, changelog?: string) =>
      apiRequest<Record<string, unknown>>(`/core/ui-documents/${encodeURIComponent(code)}/publish`, {
        method: 'POST',
        body: JSON.stringify({ version, changelog }),
      }),
    rollbackUiDocument: (code: string, version: number) =>
      apiRequest<Record<string, unknown>>(`/core/ui-documents/${encodeURIComponent(code)}/rollback`, {
        method: 'POST',
        body: JSON.stringify({ version }),
      }),
  },
};
