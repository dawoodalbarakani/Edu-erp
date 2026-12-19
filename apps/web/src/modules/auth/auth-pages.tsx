import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, DirectionProvider, Input, Label } from '@/components/ui/primitives';
import { useAuth } from './auth-provider';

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

function AuthFrame({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle: string }) {
  const { ar, dir, toggleLanguage } = useAuthLanguage();
  return (
    <DirectionProvider dir={dir}>
      <main dir={dir} data-direction={dir} className="min-h-screen grid place-items-center bg-background p-4">
        <div className="w-full max-w-md space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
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
              className="h-8 px-2.5 text-xs shrink-0"
              onClick={toggleLanguage}
              data-testid="auth-lang-switch"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{ar ? 'English' : 'العربية'}</span>
            </Button>
          </div>
          <Card className="w-full">
            <CardHeader>
              <CardTitle>{title}</CardTitle>
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            </CardHeader>
            <CardContent>{children}</CardContent>
          </Card>
        </div>
      </main>
    </DirectionProvider>
  );
}

export function LoginPage() {
  const { login, error, clearError } = useAuth();
  const navigate = useNavigate();
  const { ar } = useAuthLanguage();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    clearError();
    try {
      await login({ email: email.trim(), password });
      navigate('/', { replace: true });
    } catch {
      // The provider exposes a localized-safe error message for this form.
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      title={ar ? 'تسجيل الدخول' : 'Sign in'}
      subtitle={ar ? BRAND_TITLE_AR : BRAND_TITLE_EN}
    >
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">{ar ? 'البريد الإلكتروني' : 'Email address'}</Label>
          <Input
            id="login-email"
            type="email"
            dir="ltr"
            className="text-start font-mono text-xs"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="login-password">{ar ? 'كلمة المرور' : 'Password'}</Label>
          <Input
            id="login-password"
            type="password"
            dir="ltr"
            className="text-start"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? (ar ? 'جارٍ الدخول…' : 'Signing in…') : (ar ? 'دخول' : 'Sign in')}
        </Button>
      </form>
    </AuthFrame>
  );
}

export function BootstrapPage() {
  const { bootstrap, error, clearError } = useAuth();
  const navigate = useNavigate();
  const { ar } = useAuthLanguage();
  const [displayName, setDisplayName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    clearError();
    try {
      await bootstrap({ displayName: displayName.trim(), email: email.trim(), password });
      navigate('/', { replace: true });
    } catch {
      // The provider exposes a localized-safe error message for this form.
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      title={ar ? 'إعداد المسؤول الأول' : 'Set up the first administrator'}
      subtitle={ar ? BRAND_TITLE_AR : BRAND_TITLE_EN}
    >
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="bootstrap-name">{ar ? 'الاسم الكامل' : 'Full name'}</Label>
          <Input
            id="bootstrap-name"
            autoComplete="name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            minLength={2}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bootstrap-email">{ar ? 'البريد الإلكتروني' : 'Email address'}</Label>
          <Input
            id="bootstrap-email"
            type="email"
            dir="ltr"
            className="text-start font-mono text-xs"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bootstrap-password">
            {ar ? 'كلمة مرور قوية (12 حرفاً على الأقل)' : 'Strong password (at least 12 characters)'}
          </Label>
          <Input
            id="bootstrap-password"
            type="password"
            dir="ltr"
            className="text-start"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={12}
            required
          />
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? (ar ? 'جارٍ الإعداد…' : 'Setting up…') : (ar ? 'إنشاء المسؤول' : 'Create administrator')}
        </Button>
      </form>
    </AuthFrame>
  );
}
