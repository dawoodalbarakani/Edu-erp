import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  Eye,
  EyeOff,
  GitBranch,
  Globe,
  KeyRound,
  Lock,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { LoginContextResponse } from '@manara/contracts';
import {
  evaluatePasswordStrength,
  isSafeRedirectPath,
  resolveDefaultLoginContext,
  validateEmailAddress,
  validateUsernameOrEmail,
} from '@manara/domain';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DirectionProvider,
  Input,
  Label,
  NativeSelect,
  StatusText,
} from '@/components/ui/primitives';
import { useAuth } from './auth-provider';
import { PasswordStrengthMeter } from './password-strength-meter';
import { SetupWizard } from './setup-wizard';
import { buildPreviewLoginContext, getLastUsedFiscalYear } from './login-context-storage';

const BRAND_TITLE_AR = 'نظام منارة المدرسي ERP — مدعوم بمنصة ممكن';
const BRAND_TITLE_EN = 'Manara School ERP powered by Momken Platform';

function useAuthLanguage() {
  const { i18n } = useTranslation();
  const ar = i18n.language === 'ar';
  const dir: 'rtl' | 'ltr' = ar ? 'rtl' : 'ltr';

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('manara_erp_lang');
      if ((saved === 'ar' || saved === 'en') && saved !== i18n.language) {
        void i18n.changeLanguage(saved);
        return;
      }
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = ar ? 'ar' : 'en';
      document.documentElement.dir = dir;
    }
  }, [ar, dir, i18n]);

  const toggleLanguage = React.useCallback(() => {
    const next = ar ? 'en' : 'ar';
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('manara_erp_lang', next);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
      document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
    }
    void i18n.changeLanguage(next);
  }, [ar, i18n]);

  return { ar, dir, toggleLanguage };
}

function AuthFrame({
  children,
  title,
  subtitle,
  footer,
  maxWidthClass = 'max-w-md',
}: {
  children: React.ReactNode;
  title: string;
  subtitle: string;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}) {
  const { ar, dir, toggleLanguage } = useAuthLanguage();

  const pillars = [
    {
      icon: ShieldCheck,
      title: ar ? 'تحكم دقيق بالصلاحيات' : 'Role-Based Access Control',
      desc: ar
        ? 'سياسات أمان مفروضة لكل وحدة وإجراء عبر الأدوار الإدارية والأكاديمية.'
        : 'Granular policies enforced per module and action across school roles.',
    },
    {
      icon: Building2,
      title: ar ? 'عزل كامل للفروع والمؤسسات' : 'Multi-Branch Isolation',
      desc: ar
        ? 'وصول مقيّد تلقائياً ببيانات الفروع المصرح بها لكل مستخدم.'
        : 'Automatic scoping keeps each user strictly within authorized branches.',
    },
    {
      icon: Smartphone,
      title: ar ? 'تحقق ثنائي وإدارة الأجهزة' : 'Two-Factor & Device Control',
      desc: ar
        ? 'حماية الحساب عبر تطبيقات المصادقة وإنهاء الجلسات من أي جهاز فوراً.'
        : 'Authenticator app protection with instant per-device session revocation.',
    },
  ];

  return (
    <DirectionProvider dir={dir}>
      <div
        dir={dir}
        data-direction={dir}
        className="min-h-[100dvh] bg-background text-foreground flex flex-col lg:grid lg:grid-cols-[1.05fr_1fr]"
      >
        {/* Architectural Desktop Brand Panel */}
        <aside className="hidden lg:flex flex-col justify-between border-e border-border bg-card p-10 xl:p-14">
          <div className="flex items-center gap-3">
            <img
              src="/images/manara-emblem.jpg"
              alt="Manara School ERP"
              className="h-9 w-9 rounded-md object-cover border border-border shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-foreground truncate">
                {ar ? 'منارة ERP' : 'Manara ERP'}
              </div>
              <div className="text-xs text-muted-foreground truncate">
                {ar ? 'منصة ممكن للمؤسسات التعليمية' : 'Momken Enterprise Platform'}
              </div>
            </div>
          </div>

          <div className="space-y-8 max-w-md my-auto py-12">
            <div className="space-y-3">
              <h2 className="text-2xl xl:text-[28px] font-semibold tracking-[-0.02em] leading-snug text-foreground [text-wrap:balance]">
                {ar
                  ? 'بوابة دخول موحّدة وآمنة لإدارة المؤسسة التعليمية.'
                  : 'Secure unified access for enterprise school operations.'}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {ar
                  ? 'تشفير كامل للجلسات، تحقق ثنائي، وحماية ضد محاولات الدخول المتكررة عبر الويب والجوال.'
                  : 'Encrypted sessions, two-factor authentication, and lockout protection built for desktop and mobile teams.'}
              </p>
            </div>

            <div className="divide-y divide-border border-y border-border">
              {pillars.map(({ icon: Icon, title: itemTitle, desc }) => (
                <div key={itemTitle} className="flex items-start gap-3.5 py-4">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40 text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-sm font-medium text-foreground">{itemTitle}</div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
            <span>{ar ? 'منصة ممكن · إصدار المؤسسات' : 'Momken Platform · Enterprise Edition'}</span>
            <span dir="ltr" className="font-mono tabular-nums">v1.0</span>
          </div>
        </aside>

        {/* Mobile-First Form Column */}
        <main className="flex-1 flex flex-col justify-between p-4 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className={`flex items-center justify-between gap-2 w-full ${maxWidthClass} mx-auto`}>
            <div className="flex items-center gap-2 min-w-0 lg:invisible">
              <img
                src="/images/manara-emblem.jpg"
                alt="Manara School ERP"
                className="h-7 w-7 rounded-md object-cover border border-border shrink-0"
              />
              <span className="text-xs font-semibold text-foreground truncate">
                {ar ? 'منارة ERP' : 'Manara ERP'}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[44px] sm:min-h-[34px] px-3 text-xs shrink-0"
              onClick={toggleLanguage}
              data-testid="auth-lang-switch"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{ar ? 'English' : 'العربية'}</span>
            </Button>
          </div>

          <div className={`w-full ${maxWidthClass} mx-auto my-6 sm:my-auto space-y-4`}>
            <Card className="w-full">
              <CardHeader className="px-5 sm:px-6 py-4 sm:py-5">
                <CardTitle className="text-lg">{title}</CardTitle>
                <p className="text-xs text-muted-foreground leading-relaxed">{subtitle}</p>
              </CardHeader>
              <CardContent className="px-5 sm:px-6 py-5">{children}</CardContent>
            </Card>
            {footer ? <div className="text-center text-xs text-muted-foreground">{footer}</div> : null}
          </div>

          <div className={`w-full ${maxWidthClass} mx-auto flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground lg:invisible`}>
            <Lock className="h-3 w-3 shrink-0" />
            <span>{ar ? 'اتصال مشفّر وآمن' : 'Encrypted secure connection'}</span>
          </div>
        </main>
      </div>
    </DirectionProvider>
  );
}

export function LoginPage() {
  const { required, needsBootstrap, getLoginContext, login, verifyMfa, cancelMfa, mfaChallenge, error, clearError } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { ar } = useAuthLanguage();

  const initialPreview = React.useMemo(
    () => (!required ? buildPreviewLoginContext() : null),
    [required]
  );
  const initialDefaults = React.useMemo(
    () =>
      initialPreview
        ? resolveDefaultLoginContext({
            organizations: initialPreview.organizations,
            branches: initialPreview.branches,
            fiscalYears: initialPreview.fiscalYears,
            lastUsedFiscalYear: getLastUsedFiscalYear(),
          })
        : { organizationId: '', branchId: '', fiscalYearId: '' },
    [initialPreview]
  );

  const [loginContext, setLoginContext] = React.useState<LoginContextResponse | null>(initialPreview);
  const [organizationId, setOrganizationId] = React.useState(initialDefaults.organizationId);
  const [branchId, setBranchId] = React.useState(initialDefaults.branchId);
  const [fiscalYearId, setFiscalYearId] = React.useState(initialDefaults.fiscalYearId);
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [mfaCode, setMfaCode] = React.useState('');
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!required) return;
    let active = true;
    void getLoginContext().then((ctx) => {
      if (!active) return;
      setLoginContext(ctx);
      const defaults = resolveDefaultLoginContext({
        organizations: ctx.organizations,
        branches: ctx.branches,
        fiscalYears: ctx.fiscalYears,
        lastUsedFiscalYear: getLastUsedFiscalYear(),
      });
      setOrganizationId(defaults.organizationId);
      setBranchId(defaults.branchId);
      setFiscalYearId(defaults.fiscalYearId);
    });
    return () => {
      active = false;
    };
  }, [required, getLoginContext]);

  const organizations = React.useMemo(() => loginContext?.organizations ?? [], [loginContext]);
  const orgBranches = React.useMemo(
    () => (loginContext?.branches ?? []).filter((b) => !organizationId || b.organizationId === organizationId),
    [loginContext, organizationId]
  );
  const orgFiscalYears = React.useMemo(() => {
    const all = loginContext?.fiscalYears ?? [];
    const scoped = all.filter((fy) => !organizationId || fy.organizationId === organizationId);
    return scoped.length > 0 ? scoped : all;
  }, [loginContext, organizationId]);

  const handleOrganizationChange = (nextOrgId: string) => {
    setOrganizationId(nextOrgId);
    const nextBranches = (loginContext?.branches ?? []).filter((b) => b.organizationId === nextOrgId);
    setBranchId(nextBranches[0]?.id ?? '');
    const scopedYears = (loginContext?.fiscalYears ?? []).filter((fy) => fy.organizationId === nextOrgId);
    const defaults = resolveDefaultLoginContext({
      organizations: nextOrgId ? [{ id: nextOrgId }] : [],
      branches: nextBranches,
      fiscalYears: scopedYears.length > 0 ? scopedYears : loginContext?.fiscalYears ?? [],
      lastUsedFiscalYear: getLastUsedFiscalYear(),
    });
    if (defaults.fiscalYearId) setFiscalYearId(defaults.fiscalYearId);
  };

  const safeNext = isSafeRedirectPath(searchParams.get('next'), '/');
  const BackIcon = ar ? ArrowRight : ArrowLeft;

  const submitCredentials = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    clearError();

    if (!validateUsernameOrEmail(username)) {
      setLocalError(
        ar
          ? 'يرجى إدخال اسم مستخدم أو بريد إلكتروني صحيح.'
          : 'Please enter a valid username or email address.'
      );
      return;
    }

    const selectedFy = orgFiscalYears.find((fy) => fy.id === fiscalYearId);
    setBusy(true);
    try {
      const result = await login({
        email: username.trim(),
        password,
        organizationId: organizationId || undefined,
        branchId: branchId || undefined,
        fiscalYearId: fiscalYearId || undefined,
        fiscalYearCode: selectedFy?.code || undefined,
      });
      if (!result.mfaRequired) {
        navigate(safeNext, { replace: true });
      }
    } catch {
      // Provider exposes a safe localized error message.
    } finally {
      setBusy(false);
    }
  };

  const submitMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    clearError();
    const cleaned = mfaCode.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setLocalError(ar ? 'أدخل رمز التحقق المكون من 6 أرقام.' : 'Enter the 6-digit verification code.');
      return;
    }
    setBusy(true);
    try {
      await verifyMfa(cleaned);
      navigate(safeNext, { replace: true });
    } catch {
      // Provider exposes a safe localized error message.
    } finally {
      setBusy(false);
    }
  };

  const displayedError = localError || error;

  if (mfaChallenge) {
    return (
      <AuthFrame
        title={ar ? 'التحقق الثنائي' : 'Two-factor verification'}
        subtitle={
          ar
            ? 'أدخل الرمز المكون من 6 أرقام الظاهر في تطبيق المصادقة الخاص بك.'
            : 'Enter the 6-digit code from your authenticator app to finish signing in.'
        }
      >
        <form onSubmit={(event) => void submitMfa(event)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-mfa-code">{ar ? 'رمز التحقق (6 أرقام)' : 'Verification code (6 digits)'}</Label>
            <Input
              id="login-mfa-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              dir="ltr"
              placeholder="000000"
              className="min-h-[48px] text-center font-mono text-lg tracking-[0.35em] tabular-nums"
              value={mfaCode}
              onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              autoFocus
              required
            />
          </div>
          {displayedError ? (
            <p role="alert" className="text-xs text-destructive">
              {displayedError}
            </p>
          ) : null}
          <Button type="submit" className="w-full min-h-[44px]" disabled={busy}>
            <ShieldCheck className="h-4 w-4" />
            <span>{busy ? (ar ? 'جارٍ التحقق…' : 'Verifying…') : ar ? 'تأكيد الدخول' : 'Verify & sign in'}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full min-h-[44px]"
            onClick={() => {
              setMfaCode('');
              setLocalError(null);
              cancelMfa();
            }}
          >
            <BackIcon className="h-4 w-4" />
            <span>{ar ? 'العودة إلى تسجيل الدخول' : 'Back to sign in'}</span>
          </Button>
        </form>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title={ar ? 'تسجيل الدخول' : 'Sign in'}
      subtitle={ar ? BRAND_TITLE_AR : BRAND_TITLE_EN}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <Link to="/forgot-password" className="hover:text-foreground underline-offset-4 hover:underline">
            {ar ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
          </Link>
          {!required || needsBootstrap ? (
            <Link to="/setup" className="hover:text-foreground underline-offset-4 hover:underline">
              {ar ? 'الإعداد الأول للنظام' : 'First-time setup'}
            </Link>
          ) : null}
          {!required ? (
            <Link to="/" className="hover:text-foreground underline-offset-4 hover:underline">
              {ar ? 'العودة إلى النظام' : 'Back to workspace'}
            </Link>
          ) : null}
        </div>
      }
    >
      <form onSubmit={(event) => void submitCredentials(event)} className="space-y-4">
        {organizations.length > 0 || orgFiscalYears.length > 0 ? (
          <div className="space-y-3 pb-3 border-b border-border" data-testid="login-workspace-context">
            <div className="space-y-1.5">
              <Label htmlFor="login-fiscal-year" className="flex items-center gap-1.5">
                <CalendarRange className="h-3.5 w-3.5 text-muted-foreground" />
                <span>{ar ? 'السنة المالية' : 'Financial year'}</span>
              </Label>
              <NativeSelect
                id="login-fiscal-year"
                className="min-h-[44px] font-mono text-xs tabular-nums"
                value={fiscalYearId}
                onChange={(event) => setFiscalYearId(event.target.value)}
                aria-label={ar ? 'السنة المالية' : 'Financial year'}
              >
                {orgFiscalYears.map((fy) => (
                  <option key={fy.id} value={fy.id}>
                    {fy.code} ({fy.startDate.slice(0, 4)}){fy.isClosed ? (ar ? ' — مغلقة' : ' — Closed') : ''}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="login-organization" className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{ar ? 'المؤسسة' : 'Organization'}</span>
                </Label>
                <NativeSelect
                  id="login-organization"
                  className="min-h-[44px] text-xs"
                  value={organizationId}
                  onChange={(event) => handleOrganizationChange(event.target.value)}
                  aria-label={ar ? 'المؤسسة' : 'Organization'}
                >
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {ar ? org.nameAr : org.nameEn}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="login-branch" className="flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{ar ? 'الفرع' : 'Branch'}</span>
                </Label>
                <NativeSelect
                  id="login-branch"
                  className="min-h-[44px] text-xs"
                  value={branchId}
                  onChange={(event) => setBranchId(event.target.value)}
                  aria-label={ar ? 'الفرع' : 'Branch'}
                >
                  {orgBranches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {ar ? br.nameAr : br.nameEn}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="login-email">{ar ? 'اسم المستخدم أو البريد الإلكتروني' : 'Username or email'}</Label>
          <Input
            id="login-email"
            type="text"
            dir="ltr"
            placeholder="admin@manara.edu.sa"
            className="min-h-[44px] text-start font-mono text-xs"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="login-password" className="mb-0">
              {ar ? 'كلمة المرور' : 'Password'}
            </Label>
            <Link
              to="/forgot-password"
              className="text-xs text-primary hover:underline underline-offset-4"
            >
              {ar ? 'استعادة؟' : 'Reset?'}
            </Link>
          </div>
          <div dir="ltr" className="relative">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              className="min-h-[44px] pr-11 text-left"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={ar ? 'إظهار أو إخفاء كلمة المرور' : 'Toggle password visibility'}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
              data-testid="login-password-toggle"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {displayedError ? (
          <p role="alert" className="text-xs text-destructive">
            {displayedError}
          </p>
        ) : null}
        <Button type="submit" className="w-full min-h-[44px]" disabled={busy}>
          <Lock className="h-4 w-4" />
          <span>{busy ? (ar ? 'جارٍ الدخول…' : 'Signing in…') : ar ? 'دخول' : 'Sign in'}</span>
        </Button>
      </form>
    </AuthFrame>
  );
}

export function BootstrapPage() {
  const { required, bootstrap, error, clearError } = useAuth();
  const navigate = useNavigate();
  const { ar } = useAuthLanguage();
  const [busy, setBusy] = React.useState(false);

  const handleComplete = async (payload: Parameters<typeof bootstrap>[0]) => {
    setBusy(true);
    try {
      await bootstrap(payload);
      navigate(required ? '/' : '/login', { replace: true });
    } catch {
      // Provider exposes a safe localized error message.
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      maxWidthClass="max-w-2xl"
      title={ar ? 'معالج الإعداد الأول للنظام' : 'First-time ERP setup wizard'}
      subtitle={
        ar
          ? 'تهيئة حساب المسؤول، المؤسسة، الفرع الرئيسي، العملات، اللغات، والسنة المالية.'
          : 'Configure your administrator, organization, main branch, currencies, languages, and financial year.'
      }
      footer={
        <div className="flex items-center justify-center gap-4">
          <Link to="/login" className="hover:text-foreground underline-offset-4 hover:underline">
            {ar ? 'تسجيل الدخول' : 'Sign in'}
          </Link>
          {!required ? (
            <Link to="/" className="hover:text-foreground underline-offset-4 hover:underline">
              {ar ? 'العودة إلى النظام' : 'Back to workspace'}
            </Link>
          ) : null}
        </div>
      }
    >
      <SetupWizard
        ar={ar}
        busy={busy}
        serverError={error}
        onClearError={clearError}
        onComplete={handleComplete}
      />
    </AuthFrame>
  );
}

export function ForgotPasswordPage() {
  const { required, requestPasswordReset, confirmPasswordReset, error, clearError } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { ar } = useAuthLanguage();

  const token = searchParams.get('token')?.trim() || '';
  const isResetMode = token.length > 0;

  const [email, setEmail] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const handleRequestReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    clearError();
    if (!validateEmailAddress(email)) {
      setLocalError(ar ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      await requestPasswordReset(email.trim());
      setSubmitted(true);
    } catch {
      // Provider surfaces localized safe error message.
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    clearError();
    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.meetsEnterprisePolicy) {
      setLocalError(
        ar
          ? 'يجب أن تتكون كلمة المرور من 12 حرفاً على الأقل وتشمل أحرفاً كبيرة وصغيرة وأرقاماً.'
          : 'Password must be at least 12 characters and include uppercase, lowercase, and numbers.'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError(ar ? 'تأكيد كلمة المرور غير مطابق.' : 'Password confirmation does not match.');
      return;
    }
    setBusy(true);
    try {
      await confirmPasswordReset({ token, newPassword });
      setSubmitted(true);
    } catch {
      // Provider surfaces localized safe error message.
    } finally {
      setBusy(false);
    }
  };

  const displayedError = localError || error;
  const BackIcon = ar ? ArrowRight : ArrowLeft;

  return (
    <AuthFrame
      title={
        isResetMode
          ? ar ? 'تعيين كلمة مرور جديدة' : 'Set a new password'
          : ar ? 'استعادة كلمة المرور' : 'Reset your password'
      }
      subtitle={
        isResetMode
          ? ar
            ? 'اختر كلمة مرور قوية جديدة لحماية حسابك. سيتم تسجيل خروج الأجهزة الأخرى.'
            : 'Choose a strong new password. Other active devices will be signed out.'
          : ar
            ? 'أدخل بريدك الإلكتروني وسنرسل رابطاً آمناً لإعادة التعيين إذا كان الحساب موجوداً.'
            : 'Enter your email address and we will send a secure reset link if an account exists.'
      }
      footer={
        <div className="flex items-center justify-center gap-4">
          <Link to="/login" className="inline-flex items-center gap-1 hover:text-foreground underline-offset-4 hover:underline">
            <BackIcon className="h-3.5 w-3.5" />
            <span>{ar ? 'العودة إلى تسجيل الدخول' : 'Back to sign in'}</span>
          </Link>
          {!required ? (
            <Link to="/" className="hover:text-foreground underline-offset-4 hover:underline">
              {ar ? 'النظام' : 'Workspace'}
            </Link>
          ) : null}
        </div>
      }
    >
      {submitted ? (
        <div className="space-y-4 text-center py-2" data-testid="forgot-password-success">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-muted/40 text-[var(--success)]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">
              {isResetMode
                ? ar ? 'تم تحديث كلمة المرور بنجاح' : 'Password updated successfully'
                : ar ? 'تم استلام طلب الاستعادة' : 'Reset request received'}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isResetMode
                ? ar
                  ? 'يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.'
                  : 'You can now sign in with your new password.'
                : ar
                  ? 'إذا كان البريد الإلكتروني مسجلاً، ستصلك تعليمات إعادة التعيين خلال دقائق.'
                  : 'If the email is registered, you will receive reset instructions shortly.'}
            </p>
          </div>
          <Button type="button" className="w-full min-h-[44px]" onClick={() => navigate('/login', { replace: true })}>
            {ar ? 'الانتقال إلى تسجيل الدخول' : 'Go to sign in'}
          </Button>
        </div>
      ) : isResetMode ? (
        <form onSubmit={(event) => void handleConfirmReset(event)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-new-password">{ar ? 'كلمة المرور الجديدة' : 'New password'}</Label>
            <div dir="ltr" className="relative">
              <Input
                id="reset-new-password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                className="min-h-[44px] pr-11 text-left"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={12}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={ar ? 'إظهار أو إخفاء كلمة المرور' : 'Toggle password visibility'}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <PasswordStrengthMeter password={newPassword} language={ar ? 'ar' : 'en'} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm-password">{ar ? 'تأكيد كلمة المرور' : 'Confirm new password'}</Label>
            <Input
              id="reset-confirm-password"
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              className="min-h-[44px] text-start"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </div>
          {displayedError ? (
            <p role="alert" className="text-xs text-destructive">
              {displayedError}
            </p>
          ) : null}
          <Button type="submit" className="w-full min-h-[44px]" disabled={busy}>
            <KeyRound className="h-4 w-4" />
            <span>{busy ? (ar ? 'جارٍ التحديث…' : 'Updating…') : ar ? 'حفظ كلمة المرور' : 'Save new password'}</span>
          </Button>
        </form>
      ) : (
        <form onSubmit={(event) => void handleRequestReset(event)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="forgot-email">{ar ? 'البريد الإلكتروني' : 'Email address'}</Label>
            <Input
              id="forgot-email"
              type="email"
              dir="ltr"
              placeholder="name@manara.edu.sa"
              className="min-h-[44px] text-start font-mono text-xs"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <StatusText
            tone="neutral"
            label={ar ? 'تُحمى روابط الاستعادة بانتهاء صلاحية تلقائي خلال 30 دقيقة.' : 'Reset links automatically expire after 30 minutes.'}
          />
          {displayedError ? (
            <p role="alert" className="text-xs text-destructive">
              {displayedError}
            </p>
          ) : null}
          <Button type="submit" className="w-full min-h-[44px]" disabled={busy}>
            <KeyRound className="h-4 w-4" />
            <span>{busy ? (ar ? 'جارٍ الإرسال…' : 'Sending…') : ar ? 'إرسال رابط الاستعادة' : 'Send reset link'}</span>
          </Button>
        </form>
      )}
    </AuthFrame>
  );
}
