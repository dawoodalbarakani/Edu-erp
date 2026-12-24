import * as React from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  LogOut,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AuthSessionRecord, MfaSetupResponse } from '@manara/contracts';
import { evaluatePasswordStrength, parseSessionDeviceLabel } from '@manara/domain';
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  StatusText,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/primitives';
import { useErp } from '@/components/erp/store';
import { useCore } from '@/modules/core/hooks/use-core-store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useAuth } from './auth-provider';
import { PasswordStrengthMeter } from './password-strength-meter';

const PERMISSION_ACTIONS = ['view', 'create', 'update', 'delete', 'approve', 'export', 'print'] as const;

export function AccountSecurityDialog({
  open,
  onOpenChange,
  defaultTab = 'profile',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: 'profile' | 'password' | 'mfa' | 'sessions' | 'permissions';
}) {
  const { language, setLanguage, branches, activeRole, roleMatrix } = useErp();
  const { sessions: coreSessions, revokeUserSession } = useCore();
  const { confirmOperation } = useOperationConfirm();
  const {
    user,
    isAuthenticated,
    updateProfile,
    changePassword,
    setupMfa,
    enableMfa,
    disableMfa,
    listSessions,
    revokeSession,
    logoutAll,
  } = useAuth();

  const ar = language === 'ar';
  const [activeTab, setActiveTab] = React.useState<string>(defaultTab);

  // Profile state
  const [displayName, setDisplayName] = React.useState(
    user?.displayName ?? (ar ? 'د. طارق المنصور' : 'Dr. Tariq Al-Mansoor')
  );
  const [preferredLanguage, setPreferredLanguage] = React.useState<'ar' | 'en'>(
    user?.preferredLanguage ?? language
  );
  const [profileBusy, setProfileBusy] = React.useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showCurrentPw, setShowCurrentPw] = React.useState(false);
  const [showNewPw, setShowNewPw] = React.useState(false);
  const [pwError, setPwError] = React.useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = React.useState<string | null>(null);
  const [pwBusy, setPwBusy] = React.useState(false);

  // MFA state
  const [mfaSetupData, setMfaSetupData] = React.useState<MfaSetupResponse | null>(null);
  const [mfaVerifyCode, setMfaVerifyCode] = React.useState('');
  const [mfaDisablePassword, setMfaDisablePassword] = React.useState('');
  const [mfaDisableCode, setMfaDisableCode] = React.useState('');
  const [mfaError, setMfaError] = React.useState<string | null>(null);
  const [mfaBusy, setMfaBusy] = React.useState(false);
  const [secretCopied, setSecretCopied] = React.useState(false);

  // Sessions state
  const [liveSessions, setLiveSessions] = React.useState<AuthSessionRecord[]>([]);
  const [sessionsLoading, setSessionsLoading] = React.useState(false);
  const [sessionsError, setSessionsError] = React.useState<string | null>(null);

  const fetchLiveSessions = React.useCallback(async () => {
    if (!isAuthenticated) return;
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      const records = await listSessions();
      setLiveSessions(records);
    } catch (cause) {
      setSessionsError(cause instanceof Error ? cause.message : ar ? 'تعذّر تحميل الجلسات.' : 'Failed to load sessions.');
    } finally {
      setSessionsLoading(false);
    }
  }, [ar, isAuthenticated, listSessions]);

  React.useEffect(() => {
    if (open && activeTab === 'sessions' && isAuthenticated) {
      const timer = window.setTimeout(() => {
        void fetchLiveSessions();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [activeTab, fetchLiveSessions, isAuthenticated, open]);

  const roleMeta = roleMatrix.find((r) => r.role === (user?.role || activeRole));
  const authorizedModuleCodes = Object.entries(roleMeta?.permissions ?? {})
    .filter(([, allowed]) => Boolean(allowed))
    .map(([code]) => code);
  const authorizedBranches = user?.branchIds?.length
    ? branches.filter((b) => user.branchIds.includes(b.id))
    : branches;

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileBusy(true);
    try {
      if (isAuthenticated) {
        await updateProfile({ displayName: displayName.trim(), preferredLanguage });
      }
      if (preferredLanguage !== language) setLanguage(preferredLanguage);
      toast.success(ar ? 'تم تحديث بيانات الحساب.' : 'Account profile updated.');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : ar ? 'تعذّر تحديث الحساب.' : 'Unable to update profile.');
    } finally {
      setProfileBusy(false);
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.meetsEnterprisePolicy) {
      setPwError(
        ar
          ? 'كلمة المرور الجديدة لا تستوفي متطلبات السياسة الأمنية (12 حرفاً، أحرف كبيرة وصغيرة، وأرقام).'
          : 'New password must meet policy requirements (12+ chars, upper, lower, and numbers).'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError(ar ? 'تأكيد كلمة المرور غير مطابق.' : 'Password confirmation does not match.');
      return;
    }
    if (!isAuthenticated) {
      setPwError(
        ar
          ? 'تغيير كلمة المرور متاح بعد تسجيل الدخول الفعلي إلى الخادم.'
          : 'Password changes require an active authenticated session.'
      );
      return;
    }

    setPwBusy(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess(
        ar
          ? 'تم تغيير كلمة المرور وإلغاء الجلسات الأخرى بنجاح.'
          : 'Password updated and other active sessions were signed out.'
      );
    } catch (cause) {
      setPwError(cause instanceof Error ? cause.message : ar ? 'تعذّر تغيير كلمة المرور.' : 'Password update failed.');
    } finally {
      setPwBusy(false);
    }
  };

  const handleStartMfaSetup = async () => {
    setMfaError(null);
    if (!isAuthenticated) {
      setMfaError(
        ar
          ? 'إعداد التحقق الثنائي متاح بعد تسجيل الدخول الفعلي إلى الخادم.'
          : 'Two-factor setup requires an active authenticated session.'
      );
      return;
    }
    setMfaBusy(true);
    try {
      const data = await setupMfa();
      setMfaSetupData(data);
    } catch (cause) {
      setMfaError(cause instanceof Error ? cause.message : ar ? 'تعذّر بدء إعداد التحقق الثنائي.' : 'Failed to start 2FA setup.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleEnableMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    setMfaError(null);
    if (!/^\d{6}$/.test(mfaVerifyCode.trim())) {
      setMfaError(ar ? 'أدخل رمزاً مكوناً من 6 أرقام.' : 'Enter a 6-digit verification code.');
      return;
    }
    setMfaBusy(true);
    try {
      await enableMfa(mfaVerifyCode.trim());
      setMfaSetupData(null);
      setMfaVerifyCode('');
      toast.success(ar ? 'تم تفعيل التحقق الثنائي بنجاح.' : 'Two-factor authentication enabled.');
    } catch (cause) {
      setMfaError(cause instanceof Error ? cause.message : ar ? 'رمز التحقق غير صحيح.' : 'Invalid verification code.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleDisableMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    setMfaError(null);
    if (!mfaDisablePassword || !/^\d{6}$/.test(mfaDisableCode.trim())) {
      setMfaError(ar ? 'أدخل كلمة المرور ورمز التحقق المكون من 6 أرقام.' : 'Enter your password and a 6-digit verification code.');
      return;
    }
    setMfaBusy(true);
    try {
      await disableMfa({ password: mfaDisablePassword, code: mfaDisableCode.trim() });
      setMfaDisablePassword('');
      setMfaDisableCode('');
      toast.warning(ar ? 'تم تعطيل التحقق الثنائي.' : 'Two-factor authentication disabled.');
    } catch (cause) {
      setMfaError(cause instanceof Error ? cause.message : ar ? 'تعذّر تعطيل التحقق الثنائي.' : 'Unable to disable 2FA.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleCopySecret = async () => {
    if (!mfaSetupData?.secret || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(mfaSetupData.secret);
      setSecretCopied(true);
      window.setTimeout(() => setSecretCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted frames.
    }
  };

  const handleRevokeSession = (sessionId: string, deviceLabel: string) => {
    confirmOperation({
      title: ar ? 'إنهاء الجلسة' : 'Revoke Device Session',
      description: ar
        ? `هل تريد إنهاء جلسة الجهاز (${deviceLabel})؟`
        : `Sign out and revoke the session on ${deviceLabel}?`,
      confirmLabel: ar ? 'إنهاء الجلسة' : 'Revoke',
      cancelLabel: ar ? 'إلغاء' : 'Cancel',
      onConfirm: async () => {
        if (isAuthenticated) {
          await revokeSession(sessionId);
          await fetchLiveSessions();
          toast.success(ar ? 'تم إنهاء الجلسة بنجاح.' : 'Session revoked.');
        } else {
          revokeUserSession(sessionId);
        }
      },
    });
  };

  const handleLogoutAllDevices = () => {
    confirmOperation({
      title: ar ? 'تسجيل الخروج من جميع الأجهزة' : 'Sign Out From All Devices',
      description: ar
        ? 'سيتم إنهاء جميع الجلسات النشطة فوراً بما في ذلك هذا الجهاز.'
        : 'All active sessions including this device will be signed out immediately.',
      confirmLabel: ar ? 'إنهاء جميع الجلسات' : 'Sign out all',
      cancelLabel: ar ? 'إلغاء' : 'Cancel',
      onConfirm: async () => {
        await logoutAll();
        onOpenChange(false);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={ar ? 'الحساب والأمان' : 'Account & Security'}
        description={
          ar
            ? 'إدارة الملف الشخصي، كلمة المرور، التحقق الثنائي، الأجهزة المتصلة، والصلاحيات الفعّالة.'
            : 'Manage your profile, password, two-factor authentication, connected devices, and effective permissions.'
        }
        className="max-w-2xl"
        closeLabel={ar ? 'إغلاق' : 'Close'}
        data-testid="account-security-dialog"
      >
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList aria-label={ar ? 'أقسام أمان الحساب' : 'Account security sections'}>
            <TabsTrigger value="profile">{ar ? 'الملف' : 'Profile'}</TabsTrigger>
            <TabsTrigger value="password">{ar ? 'كلمة المرور' : 'Password'}</TabsTrigger>
            <TabsTrigger value="mfa">{ar ? 'التحقق الثنائي' : '2FA'}</TabsTrigger>
            <TabsTrigger value="sessions">{ar ? 'الأجهزة' : 'Devices'}</TabsTrigger>
            <TabsTrigger value="permissions">{ar ? 'الصلاحيات' : 'Permissions'}</TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="acct-display-name">{ar ? 'الاسم المعروض' : 'Display name'}</Label>
                  <Input
                    id="acct-display-name"
                    className="min-h-[44px] sm:min-h-[36px]"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    minLength={2}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="acct-lang">{ar ? 'اللغة المفضلة' : 'Preferred language'}</Label>
                  <NativeSelect
                    id="acct-lang"
                    className="min-h-[44px] sm:min-h-[36px]"
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value as 'ar' | 'en')}
                  >
                    <option value="ar">العربية (RTL)</option>
                    <option value="en">English (LTR)</option>
                  </NativeSelect>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-border bg-muted/30 p-4 text-xs">
                <div>
                  <div className="text-muted-foreground mb-0.5">{ar ? 'البريد الإلكتروني' : 'Email address'}</div>
                  <div className="font-mono text-foreground text-start truncate">
                    <span dir="ltr">{user?.email || 'director@manara.edu.sa'}</span>
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-0.5">{ar ? 'رمز المؤسسة' : 'Tenant code'}</div>
                  <div className="font-mono text-foreground text-start">
                    <span dir="ltr">{user?.tenantCode || 'MANARA-HQ'}</span>
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-0.5">{ar ? 'الدور الوظيفي' : 'Assigned role'}</div>
                  <div className="font-medium text-foreground">
                    {roleMeta ? (ar ? roleMeta.labelAr : roleMeta.labelEn) : activeRole}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-0.5">{ar ? 'الفروع المصرح بها' : 'Authorized branches'}</div>
                  <div className="font-medium text-foreground tabular-nums">
                    {authorizedBranches.length} {ar ? 'فروع' : 'branches'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <StatusText
                  tone={isAuthenticated ? 'success' : 'neutral'}
                  label={
                    isAuthenticated
                      ? ar ? 'متصل بخدمة المصادقة الآمنة' : 'Connected to live authentication'
                      : ar ? 'وضع المعاينة المحلية' : 'Local preview mode'
                  }
                />
                <Button type="submit" disabled={profileBusy} className="min-h-[44px] sm:min-h-[36px]">
                  <UserCheck className="h-4 w-4" />
                  <span>{profileBusy ? (ar ? 'جارٍ الحفظ…' : 'Saving…') : ar ? 'حفظ التغييرات' : 'Save changes'}</span>
                </Button>
              </div>
            </form>
          </TabsContent>

          <TabsContent value="password">
            <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-4">
              <div>
                <Label htmlFor="acct-current-pw">{ar ? 'كلمة المرور الحالية' : 'Current password'}</Label>
                <div dir="ltr" className="relative">
                  <Input
                    id="acct-current-pw"
                    type={showCurrentPw ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="current-password"
                    className="min-h-[44px] sm:min-h-[36px] pe-10 text-start"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    aria-label={ar ? 'إظهار أو إخفاء كلمة المرور الحالية' : 'Toggle current password visibility'}
                    className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="acct-new-pw">{ar ? 'كلمة المرور الجديدة' : 'New password'}</Label>
                <div dir="ltr" className="relative">
                  <Input
                    id="acct-new-pw"
                    type={showNewPw ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    className="min-h-[44px] sm:min-h-[36px] pe-10 text-start"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={12}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    aria-label={ar ? 'إظهار أو إخفاء كلمة المرور الجديدة' : 'Toggle new password visibility'}
                    className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <PasswordStrengthMeter password={newPassword} language={language} />
              </div>

              <div>
                <Label htmlFor="acct-confirm-pw">{ar ? 'تأكيد كلمة المرور الجديدة' : 'Confirm new password'}</Label>
                <Input
                  id="acct-confirm-pw"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  className="min-h-[44px] sm:min-h-[36px] text-start"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              {pwError ? <p role="alert" className="text-xs text-destructive">{pwError}</p> : null}
              {pwSuccess ? <StatusText tone="success" label={pwSuccess} /> : null}

              <div className="flex justify-end pt-1">
                <Button type="submit" disabled={pwBusy} className="min-h-[44px] sm:min-h-[36px]">
                  <KeyRound className="h-4 w-4" />
                  <span>{pwBusy ? (ar ? 'جارٍ التحديث…' : 'Updating…') : ar ? 'تحديث كلمة المرور' : 'Update password'}</span>
                </Button>
              </div>
            </form>
          </TabsContent>

          <TabsContent value="mfa">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-4">
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-foreground">
                    {ar ? 'التحقق الثنائي (TOTP)' : 'Two-Factor Authentication (TOTP)'}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {ar
                      ? 'احمِ حسابك برمز متجدد كل 30 ثانية عبر تطبيق المصادقة.'
                      : 'Protect your account with a 30-second rotating code from an authenticator app.'}
                  </p>
                </div>
                <StatusText
                  tone={user?.mfaEnabled ? 'success' : 'warning'}
                  label={
                    user?.mfaEnabled
                      ? ar ? 'مفعّل' : 'Enabled'
                      : ar ? 'غير مفعّل' : 'Disabled'
                  }
                />
              </div>

              {user?.mfaEnabled ? (
                <form onSubmit={(e) => void handleDisableMfa(e)} className="space-y-3 rounded-lg border border-border p-4">
                  <div className="text-xs font-medium text-foreground">
                    {ar ? 'تعطيل التحقق الثنائي' : 'Disable two-factor authentication'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="mfa-disable-pw">{ar ? 'كلمة المرور الحالية' : 'Current password'}</Label>
                      <Input
                        id="mfa-disable-pw"
                        type="password"
                        dir="ltr"
                        className="min-h-[44px] sm:min-h-[36px] text-start"
                        value={mfaDisablePassword}
                        onChange={(e) => setMfaDisablePassword(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="mfa-disable-code">{ar ? 'رمز التحقق (6 أرقام)' : '6-digit code'}</Label>
                      <Input
                        id="mfa-disable-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        dir="ltr"
                        placeholder="000000"
                        className="min-h-[44px] sm:min-h-[36px] font-mono tracking-[0.2em] text-start tabular-nums"
                        value={mfaDisableCode}
                        onChange={(e) => setMfaDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        required
                      />
                    </div>
                  </div>
                  {mfaError ? <p role="alert" className="text-xs text-destructive">{mfaError}</p> : null}
                  <div className="flex justify-end">
                    <Button type="submit" variant="destructive" disabled={mfaBusy} className="min-h-[44px] sm:min-h-[36px]">
                      {mfaBusy ? (ar ? 'جارٍ التعطيل…' : 'Disabling…') : ar ? 'تعطيل التحقق الثنائي' : 'Disable 2FA'}
                    </Button>
                  </div>
                </form>
              ) : mfaSetupData ? (
                <form onSubmit={(e) => void handleEnableMfa(e)} className="space-y-4 rounded-lg border border-border p-4">
                  <div className="space-y-1.5">
                    <Label>{ar ? 'المفتاح السري لتطبيق المصادقة' : 'Authenticator setup key'}</Label>
                    <div className="flex items-center gap-2">
                      <code
                        dir="ltr"
                        className="flex-1 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs font-mono text-foreground break-all select-all"
                      >
                        {mfaSetupData.secret}
                      </code>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-10 w-10 shrink-0"
                        onClick={() => void handleCopySecret()}
                        aria-label={ar ? 'نسخ المفتاح' : 'Copy setup key'}
                      >
                        {secretCopied ? <Check className="h-4 w-4 text-[var(--success)]" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                    <p className="text-[11px] text-muted-foreground break-all">
                      {ar
                        ? 'أضف هذا المفتاح يدوياً في Google Authenticator أو Microsoft Authenticator ثم أدخل الرمز المكون من 6 أرقام.'
                        : 'Add this key manually in your authenticator app, then enter the 6-digit code below.'}
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="mfa-enable-code">{ar ? 'رمز التحقق (6 أرقام)' : 'Verification code (6 digits)'}</Label>
                    <Input
                      id="mfa-enable-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      dir="ltr"
                      placeholder="123456"
                      className="min-h-[44px] sm:min-h-[36px] font-mono tracking-[0.25em] text-start tabular-nums"
                      value={mfaVerifyCode}
                      onChange={(e) => setMfaVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      required
                    />
                  </div>
                  {mfaError ? <p role="alert" className="text-xs text-destructive">{mfaError}</p> : null}
                  <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setMfaSetupData(null)}>
                      {ar ? 'إلغاء' : 'Cancel'}
                    </Button>
                    <Button type="submit" disabled={mfaBusy} className="min-h-[44px] sm:min-h-[36px]">
                      <ShieldCheck className="h-4 w-4" />
                      <span>{mfaBusy ? (ar ? 'جارٍ التفعيل…' : 'Verifying…') : ar ? 'تفعيل التحقق الثنائي' : 'Verify & Enable'}</span>
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3">
                  {mfaError ? <p role="alert" className="text-xs text-destructive">{mfaError}</p> : null}
                  <Button type="button" onClick={() => void handleStartMfaSetup()} disabled={mfaBusy} className="min-h-[44px] sm:min-h-[36px]">
                    <Smartphone className="h-4 w-4" />
                    <span>{mfaBusy ? (ar ? 'جارٍ الإعداد…' : 'Preparing…') : ar ? 'إعداد التحقق الثنائي' : 'Set up 2FA'}</span>
                  </Button>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="sessions">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {isAuthenticated
                    ? ar ? 'الأجهزة والجلسات المرتبطة بحسابك حالياً.' : 'Devices currently signed into your account.'
                    : ar ? 'عرض الجلسات النشطة من سجل النظام الأساسي (وضع المعاينة).' : 'Showing active sessions from the Core directory (preview mode).'}
                </p>
                {isAuthenticated ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[40px] sm:min-h-[32px] text-destructive"
                    onClick={handleLogoutAllDevices}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{ar ? 'تسجيل الخروج من جميع الأجهزة' : 'Sign out all devices'}</span>
                  </Button>
                ) : null}
              </div>

              {sessionsError ? <p role="alert" className="text-xs text-destructive">{sessionsError}</p> : null}

              <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                {isAuthenticated ? (
                  sessionsLoading ? (
                    <div className="p-6 text-center text-xs text-muted-foreground">
                      {ar ? 'جارٍ تحميل الجلسات…' : 'Loading sessions…'}
                    </div>
                  ) : liveSessions.length === 0 ? (
                    <div className="p-6 text-center text-xs text-muted-foreground">
                      {ar ? 'لا توجد جلسات نشطة حالياً.' : 'No active sessions found.'}
                    </div>
                  ) : (
                    liveSessions.map((session) => {
                      const deviceLabel = parseSessionDeviceLabel(session.userAgent);
                      return (
                        <div key={session.id} className="flex items-center justify-between gap-3 p-3.5 bg-card">
                          <div className="flex items-start gap-3 min-w-0">
                            <Laptop className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-foreground">
                                <span dir="ltr">{deviceLabel}</span>
                                {session.isCurrent ? (
                                  <StatusText tone="success" label={ar ? 'الجهاز الحالي' : 'Current'} />
                                ) : null}
                              </div>
                              <div className="text-[11px] font-mono text-muted-foreground tabular-nums text-start">
                                <span dir="ltr">{session.ipAddress || '—'} · {new Date(session.createdAt).toLocaleString(ar ? 'ar-SA' : 'en-US')}</span>
                              </div>
                            </div>
                          </div>
                          {!session.isCurrent ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive min-h-[38px] sm:min-h-[32px]"
                              onClick={() => handleRevokeSession(session.id, deviceLabel)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>{ar ? 'إنهاء' : 'Revoke'}</span>
                            </Button>
                          ) : null}
                        </div>
                      );
                    })
                  )
                ) : (
                  coreSessions.slice(0, 5).map((session) => (
                    <div key={session.id} className="flex items-center justify-between gap-3 p-3.5 bg-card">
                      <div className="flex items-start gap-3 min-w-0">
                        <Laptop className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-foreground">
                            <span>{session.userNameEn}</span>
                            <StatusText
                              tone={session.status === 'active' ? 'success' : 'neutral'}
                              label={
                                session.status === 'active'
                                  ? ar ? 'نشط' : 'Active'
                                  : ar ? 'منتهٍ' : 'Revoked'
                              }
                            />
                          </div>
                          <div className="text-[11px] font-mono text-muted-foreground tabular-nums text-start">
                            <span dir="ltr">{session.ipAddress} · {session.deviceLabel}</span>
                          </div>
                        </div>
                      </div>
                      {session.status === 'active' ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive min-h-[38px] sm:min-h-[32px]"
                          onClick={() => handleRevokeSession(session.id, session.deviceLabel)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{ar ? 'إنهاء' : 'Revoke'}</span>
                        </Button>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="permissions">
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/30 p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-muted-foreground">{ar ? 'الدور الفعّال: ' : 'Active role: '}</span>
                  <span className="font-semibold text-foreground">
                    {roleMeta ? (ar ? roleMeta.labelAr : roleMeta.labelEn) : activeRole}
                  </span>
                </div>
                <div className="text-muted-foreground tabular-nums">
                  {ar
                    ? `${user?.permissions?.length ?? authorizedModuleCodes.length} وحدة مصرح بها`
                    : `${user?.permissions?.length ?? authorizedModuleCodes.length} authorized modules`}
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-xs">
                  <thead className="bg-muted/40 border-b border-border">
                    <tr>
                      <th className="px-3 py-2 text-start font-medium text-muted-foreground">
                        {ar ? 'الوحدة / الإجراء' : 'Module / Action'}
                      </th>
                      {PERMISSION_ACTIONS.map((action) => (
                        <th key={action} className="px-2 py-2 text-center font-medium text-muted-foreground capitalize">
                          {action}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {user?.permissions?.length ? (
                      <tr>
                        <td colSpan={PERMISSION_ACTIONS.length + 1} className="px-3 py-3 text-muted-foreground">
                          <div className="flex flex-wrap gap-1.5" dir="ltr">
                            {user.permissions.map((perm) => (
                              <span
                                key={perm}
                                className="inline-block rounded border border-border bg-muted/40 px-2 py-0.5 font-mono text-[11px] text-foreground"
                              >
                                {perm}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      authorizedModuleCodes.slice(0, 12).map((sectionCode) => (
                        <tr key={sectionCode}>
                          <td className="px-3 py-2 font-mono text-[11px] text-foreground" dir="ltr">
                            {sectionCode}
                          </td>
                          {PERMISSION_ACTIONS.map((action) => {
                            const allowed =
                              activeRole === 'super_admin' ||
                              action === 'view' ||
                              ((activeRole === 'branch_admin' || activeRole === 'academic_director') && action !== 'delete');
                            return (
                              <td key={action} className="px-2 py-2 text-center">
                                {allowed ? (
                                  <Check className="h-3.5 w-3.5 mx-auto text-[var(--success)]" />
                                ) : (
                                  <span className="text-muted-foreground/40">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
