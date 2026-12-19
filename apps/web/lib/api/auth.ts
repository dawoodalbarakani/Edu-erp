export interface AuthenticatedUser {
  id: string;
  username: string;
  displayName: string;
  roles: string[];
  branchIds: string[];
  mustChangePassword: boolean;
}

export interface AuthResponse {
  user: AuthenticatedUser;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export async function loginWithPassword(username: string, password: string): Promise<AuthenticatedUser> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    cache: 'no-store',
    body: JSON.stringify({ username: username.trim(), password }),
  });

  if (!response.ok) {
    if (response.status === 401) throw new Error('INVALID_CREDENTIALS');
    if (response.status === 429) throw new Error('TOO_MANY_ATTEMPTS');
    throw new Error('AUTH_SERVICE_UNAVAILABLE');
  }

  const payload = (await response.json()) as AuthResponse;
  if (!payload.user?.id || !payload.user.username) throw new Error('INVALID_AUTH_RESPONSE');
  return payload.user;
}

export async function getCurrentSession(): Promise<AuthenticatedUser | null> {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('AUTH_SERVICE_UNAVAILABLE');
  const payload = (await response.json()) as AuthResponse;
  return payload.user ?? null;
}

export async function logoutSession(): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('LOGOUT_FAILED');
}
