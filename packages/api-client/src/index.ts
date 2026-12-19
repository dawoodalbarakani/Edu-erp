import type {
  ApiErrorResponse,
  ApiResponse,
  AuthSessionUser,
  AuthTokenResponse,
  NavigationCapabilityItem,
  PaginationQuery,
} from '@manara/contracts';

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
    bootstrapAdmin: (payload: { email: string; displayName: string; password: string }) =>
      apiRequest<AuthTokenResponse>('/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify(payload),
        retryOn401: false,
      }),
    login: (payload: { email: string; password: string }) =>
      apiRequest<AuthTokenResponse>('/auth/login', {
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
};
