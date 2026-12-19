import * as React from 'react';
import { configureApiClient, erpApi, setAccessToken } from '@manara/api-client';
import type { AuthSessionUser } from '@manara/contracts';

type Credentials = { email: string; password: string };
type BootstrapCredentials = Credentials & { displayName: string };
type AuthContextValue = {
  required: boolean;
  user: AuthSessionUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  needsBootstrap: boolean;
  error: string | null;
  login: (credentials: Credentials) => Promise<void>;
  bootstrap: (credentials: BootstrapCredentials) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);
const authRequired = import.meta.env.VITE_AUTH_REQUIRED === 'true';
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  const isAr = typeof document !== 'undefined' && document.documentElement.lang === 'ar';
  return isAr ? 'تعذّر إتمام طلب المصادقة.' : 'Authentication request failed.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthSessionUser | null>(null);
  const [loading, setLoading] = React.useState(authRequired);
  const [needsBootstrap, setNeedsBootstrap] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    configureApiClient({ baseUrl: apiBaseUrl });
    if (!authRequired) return;
    let active = true;
    const restore = async () => {
      try {
        const status = await erpApi.auth.status();
        if (!active) return;
        setNeedsBootstrap(status.data.needsBootstrap);
        if (!status.data.needsBootstrap && await erpApi.auth.refresh()) {
          const response = await erpApi.auth.me();
          if (active) setUser(response.data);
        }
      } catch (cause) {
        if (active) setError(errorMessage(cause));
      } finally {
        if (active) setLoading(false);
      }
    };
    void restore();
    return () => { active = false; };
  }, []);

  const login = React.useCallback(async (credentials: Credentials) => {
    setError(null);
    try {
      const response = await erpApi.auth.login(credentials);
      setAccessToken(response.data.accessToken);
      setUser(response.data.user);
      setNeedsBootstrap(false);
    } catch (cause) {
      const message = errorMessage(cause);
      setError(message);
      throw cause;
    }
  }, []);

  const bootstrap = React.useCallback(async (credentials: BootstrapCredentials) => {
    setError(null);
    try {
      const response = await erpApi.auth.bootstrapAdmin(credentials);
      setAccessToken(response.data.accessToken);
      setUser(response.data.user);
      setNeedsBootstrap(false);
    } catch (cause) {
      const message = errorMessage(cause);
      setError(message);
      throw cause;
    }
  }, []);

  const logout = React.useCallback(async () => {
    try {
      if (authRequired) await erpApi.auth.logout();
    } catch {
      // Clear local state even if the server is unavailable.
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const value = React.useMemo<AuthContextValue>(() => ({
    required: authRequired,
    user,
    isAuthenticated: Boolean(user),
    loading,
    needsBootstrap,
    error,
    login,
    bootstrap,
    logout,
    clearError: () => setError(null),
  }), [user, loading, needsBootstrap, error, login, bootstrap, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
