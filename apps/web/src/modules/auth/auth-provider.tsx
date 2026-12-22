import * as React from 'react';
import { configureApiClient, erpApi, setAccessToken } from '@manara/api-client';
import type {
  AuthSessionRecord,
  AuthSessionUser,
  BootstrapSetupPayload,
  ChangePasswordPayload,
  LoginContextResponse,
  LoginPayload,
  MfaSetupResponse,
  ResetPasswordPayload,
  UpdateProfilePayload,
} from '@manara/contracts';
import { hasRequiredPermissions } from '@manara/domain';
import {
  buildPreviewLoginContext,
  saveLastUsedFiscalYear,
  saveSetupContextSnapshot,
} from './login-context-storage';

export type Credentials = LoginPayload;
export type BootstrapCredentials = BootstrapSetupPayload;
export type MfaChallengeState = { mfaChallengeToken: string; expiresInSeconds: number };
export type LoginResult = { mfaRequired: boolean };
export type ActiveSessionContext = {
  organizationId?: string;
  branchId?: string;
  fiscalYearId?: string;
  fiscalYearCode?: string;
};

type AuthContextValue = {
  required: boolean;
  user: AuthSessionUser | null;
  activeSessionContext: ActiveSessionContext | null;
  isAuthenticated: boolean;
  loading: boolean;
  needsBootstrap: boolean;
  mfaChallenge: MfaChallengeState | null;
  error: string | null;
  getLoginContext: () => Promise<LoginContextResponse>;
  login: (credentials: Credentials) => Promise<LoginResult>;
  verifyMfa: (code: string) => Promise<void>;
  cancelMfa: () => void;
  bootstrap: (credentials: BootstrapCredentials) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  listSessions: () => Promise<AuthSessionRecord[]>;
  revokeSession: (sessionId: string) => Promise<void>;
  setupMfa: () => Promise<MfaSetupResponse>;
  enableMfa: (code: string) => Promise<void>;
  disableMfa: (payload: { password: string; code: string }) => Promise<void>;
  changePassword: (payload: ChangePasswordPayload) => Promise<void>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<AuthSessionUser>;
  requestPasswordReset: (email: string) => Promise<void>;
  confirmPasswordReset: (payload: ResetPasswordPayload) => Promise<void>;
  hasPermission: (requiredPermissions: string | ReadonlyArray<string>) => boolean;
  canAccessBranch: (branchId: string) => boolean;
  clearError: () => void;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);
const authRequired = import.meta.env.VITE_AUTH_REQUIRED === 'true';
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  const isAr = typeof document !== 'undefined' && document.documentElement.lang === 'ar';
  return isAr ? 'تعذّر إتمام طلب المصادقة.' : 'Authentication request failed.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthSessionUser | null>(null);
  const [activeSessionContext, setActiveSessionContext] = React.useState<ActiveSessionContext | null>(null);
  const [loading, setLoading] = React.useState(authRequired);
  const [needsBootstrap, setNeedsBootstrap] = React.useState(false);
  const [mfaChallenge, setMfaChallenge] = React.useState<MfaChallengeState | null>(null);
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
        if (!status.data.needsBootstrap && (await erpApi.auth.refresh())) {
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
    return () => {
      active = false;
    };
  }, []);

  const getLoginContext = React.useCallback(async (): Promise<LoginContextResponse> => {
    if (!authRequired) {
      return buildPreviewLoginContext();
    }
    try {
      const response = await erpApi.auth.loginContext();
      return response.data;
    } catch {
      return buildPreviewLoginContext();
    }
  }, []);

  const login = React.useCallback(async (credentials: Credentials): Promise<LoginResult> => {
    setError(null);
    setMfaChallenge(null);
    const chosenFy = credentials.fiscalYearCode || credentials.fiscalYearId;
    if (chosenFy) saveLastUsedFiscalYear(chosenFy);

    if (!authRequired) {
      setActiveSessionContext({
        organizationId: credentials.organizationId,
        branchId: credentials.branchId,
        fiscalYearId: credentials.fiscalYearId,
        fiscalYearCode: credentials.fiscalYearCode,
      });
      return { mfaRequired: false };
    }

    try {
      const response = await erpApi.auth.login(credentials);
      if ('mfaRequired' in response.data && response.data.mfaRequired) {
        setMfaChallenge({
          mfaChallengeToken: response.data.mfaChallengeToken,
          expiresInSeconds: response.data.expiresInSeconds,
        });
        return { mfaRequired: true };
      }
      if ('accessToken' in response.data) {
        setAccessToken(response.data.accessToken);
        setUser(response.data.user);
        setActiveSessionContext({
          organizationId: response.data.user.organizationId || credentials.organizationId,
          branchId: response.data.user.defaultBranchId || credentials.branchId,
          fiscalYearId: response.data.user.fiscalYearId || credentials.fiscalYearId,
          fiscalYearCode: response.data.user.fiscalYearCode || credentials.fiscalYearCode,
        });
        setNeedsBootstrap(false);
      }
      return { mfaRequired: false };
    } catch (cause) {
      const message = errorMessage(cause);
      setError(message);
      throw cause;
    }
  }, []);

  const verifyMfa = React.useCallback(async (code: string) => {
    if (!mfaChallenge) {
      const isAr = typeof document !== 'undefined' && document.documentElement.lang === 'ar';
      const err = new Error(isAr ? 'انتهت جلسة التحقق الثنائي. يرجى تسجيل الدخول مجدداً.' : 'Two-factor session expired. Please sign in again.');
      setError(err.message);
      throw err;
    }
    setError(null);
    try {
      const response = await erpApi.auth.verifyMfaLogin({
        mfaChallengeToken: mfaChallenge.mfaChallengeToken,
        code: code.trim(),
      });
      setAccessToken(response.data.accessToken);
      setUser(response.data.user);
      setMfaChallenge(null);
      setNeedsBootstrap(false);
    } catch (cause) {
      const message = errorMessage(cause);
      setError(message);
      throw cause;
    }
  }, [mfaChallenge]);

  const cancelMfa = React.useCallback(() => {
    setMfaChallenge(null);
    setError(null);
  }, []);

  const bootstrap = React.useCallback(async (credentials: BootstrapCredentials) => {
    setError(null);
    if (!authRequired) {
      const snapshot = saveSetupContextSnapshot(credentials);
      setActiveSessionContext({
        organizationId: snapshot.organizations[0]?.id,
        branchId: snapshot.branches[0]?.id,
        fiscalYearId: snapshot.fiscalYears[0]?.id,
        fiscalYearCode: snapshot.fiscalYears[0]?.code,
      });
      setNeedsBootstrap(false);
      return;
    }
    try {
      const response = await erpApi.auth.bootstrapAdmin(credentials);
      saveSetupContextSnapshot(credentials);
      setAccessToken(response.data.accessToken);
      setUser(response.data.user);
      setActiveSessionContext({
        organizationId: response.data.user.organizationId,
        branchId: response.data.user.defaultBranchId || undefined,
        fiscalYearId: response.data.user.fiscalYearId,
        fiscalYearCode: response.data.user.fiscalYearCode || credentials.fiscalYear?.code,
      });
      setMfaChallenge(null);
      setNeedsBootstrap(false);
    } catch (cause) {
      const message = errorMessage(cause);
      setError(message);
      throw cause;
    }
  }, []);

  const logout = React.useCallback(async () => {
    try {
      if (authRequired || user) await erpApi.auth.logout();
    } catch {
      // Clear local state even if the server is unavailable.
    } finally {
      setAccessToken(null);
      setUser(null);
      setMfaChallenge(null);
    }
  }, [user]);

  const logoutAll = React.useCallback(async () => {
    try {
      if (authRequired || user) await erpApi.auth.logoutAll();
    } catch {
      // Always clear local session credentials.
    } finally {
      setAccessToken(null);
      setUser(null);
      setMfaChallenge(null);
    }
  }, [user]);

  const listSessions = React.useCallback(async () => {
    const response = await erpApi.auth.sessions();
    return response.data;
  }, []);

  const revokeSession = React.useCallback(async (sessionId: string) => {
    await erpApi.auth.revokeSession(sessionId);
  }, []);

  const setupMfa = React.useCallback(async () => {
    const response = await erpApi.auth.mfaSetup();
    return response.data;
  }, []);

  const enableMfa = React.useCallback(async (code: string) => {
    await erpApi.auth.mfaEnable(code.trim());
    setUser((prev) => (prev ? { ...prev, mfaEnabled: true } : prev));
  }, []);

  const disableMfa = React.useCallback(async (payload: { password: string; code: string }) => {
    await erpApi.auth.mfaDisable({ password: payload.password, code: payload.code.trim() });
    setUser((prev) => (prev ? { ...prev, mfaEnabled: false } : prev));
  }, []);

  const changePassword = React.useCallback(async (payload: ChangePasswordPayload) => {
    await erpApi.auth.changePassword(payload);
  }, []);

  const updateProfile = React.useCallback(async (payload: UpdateProfilePayload) => {
    const response = await erpApi.auth.updateProfile(payload);
    setUser(response.data);
    return response.data;
  }, []);

  const requestPasswordReset = React.useCallback(async (email: string) => {
    setError(null);
    try {
      await erpApi.auth.requestPasswordReset({ email: email.trim() });
    } catch (cause) {
      const message = errorMessage(cause);
      setError(message);
      throw cause;
    }
  }, []);

  const confirmPasswordReset = React.useCallback(async (payload: ResetPasswordPayload) => {
    setError(null);
    try {
      await erpApi.auth.confirmPasswordReset({ token: payload.token.trim(), newPassword: payload.newPassword });
    } catch (cause) {
      const message = errorMessage(cause);
      setError(message);
      throw cause;
    }
  }, []);

  const hasPermission = React.useCallback(
    (requiredPermissions: string | ReadonlyArray<string>) => {
      if (!user) return !authRequired;
      const list = Array.isArray(requiredPermissions) ? requiredPermissions : [requiredPermissions];
      return hasRequiredPermissions(user.permissions, list, user.role);
    },
    [user]
  );

  const canAccessBranch = React.useCallback(
    (branchId: string) => {
      if (!user) return !authRequired;
      if (user.role === 'super_admin' && user.branchIds.length === 0) return true;
      return user.branchIds.includes(branchId);
    },
    [user]
  );

  const clearError = React.useCallback(() => setError(null), []);

  const value = React.useMemo<AuthContextValue>(() => ({
    required: authRequired,
    user,
    activeSessionContext,
    isAuthenticated: Boolean(user),
    loading,
    needsBootstrap,
    mfaChallenge,
    error,
    getLoginContext,
    login,
    verifyMfa,
    cancelMfa,
    bootstrap,
    logout,
    logoutAll,
    listSessions,
    revokeSession,
    setupMfa,
    enableMfa,
    disableMfa,
    changePassword,
    updateProfile,
    requestPasswordReset,
    confirmPasswordReset,
    hasPermission,
    canAccessBranch,
    clearError,
  }), [
    user,
    activeSessionContext,
    loading,
    needsBootstrap,
    mfaChallenge,
    error,
    getLoginContext,
    login,
    verifyMfa,
    cancelMfa,
    bootstrap,
    logout,
    logoutAll,
    listSessions,
    revokeSession,
    setupMfa,
    enableMfa,
    disableMfa,
    changePassword,
    updateProfile,
    requestPasswordReset,
    confirmPasswordReset,
    hasPermission,
    canAccessBranch,
    clearError,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
