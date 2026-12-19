import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from '@/components/ui/primitives';
import { useAuth } from './auth-provider';

function AuthFrame({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <main className="min-h-screen grid place-items-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  );
}

export function LoginPage() {
  const { login, error, clearError } = useAuth();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const ar = i18n.language === 'ar';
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
    <AuthFrame title={ar ? 'تسجيل الدخول إلى نظام منارة' : 'Sign in to Momken ERP'}>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div className="space-y-1.5"><Label htmlFor="login-email">{ar ? 'البريد الإلكتروني' : 'Email address'}</Label><Input id="login-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
        <div className="space-y-1.5"><Label htmlFor="login-password">{ar ? 'كلمة المرور' : 'Password'}</Label><Input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? (ar ? 'جارٍ الدخول…' : 'Signing in…') : (ar ? 'دخول' : 'Sign in')}</Button>
      </form>
    </AuthFrame>
  );
}

export function BootstrapPage() {
  const { bootstrap, error, clearError } = useAuth();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const ar = i18n.language === 'ar';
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
    <AuthFrame title={ar ? 'إعداد المسؤول الأول' : 'Set up the first administrator'}>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div className="space-y-1.5"><Label htmlFor="bootstrap-name">{ar ? 'الاسم الكامل' : 'Full name'}</Label><Input id="bootstrap-name" autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength={2} required /></div>
        <div className="space-y-1.5"><Label htmlFor="bootstrap-email">{ar ? 'البريد الإلكتروني' : 'Email address'}</Label><Input id="bootstrap-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
        <div className="space-y-1.5"><Label htmlFor="bootstrap-password">{ar ? 'كلمة مرور قوية (12 حرفاً على الأقل)' : 'Strong password (at least 12 characters)'}</Label><Input id="bootstrap-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} required /></div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? (ar ? 'جارٍ الإعداد…' : 'Setting up…') : (ar ? 'إنشاء المسؤول' : 'Create administrator')}</Button>
      </form>
    </AuthFrame>
  );
}
