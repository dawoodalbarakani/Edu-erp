'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { GraduationCap, Loader2, LockKeyhole, UserRound } from 'lucide-react';
import { loginWithPassword } from '@/lib/api/auth';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const user = await loginWithPassword(username, password);
      if (user.mustChangePassword) {
        router.replace('/change-password');
        return;
      }
      router.replace('/');
      router.refresh();
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : 'AUTH_SERVICE_UNAVAILABLE';
      setError(code === 'INVALID_CREDENTIALS'
        ? 'اسم المستخدم أو كلمة المرور غير صحيحة.'
        : code === 'TOO_MANY_ATTEMPTS'
          ? 'محاولات كثيرة. يرجى الانتظار ثم المحاولة مجدداً.'
          : 'تعذر الاتصال بخدمة تسجيل الدخول. تحقق من اتصال الخادم.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-background text-foreground flex items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-7 shadow-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold">منارة لإدارة المدارس</h1>
          <p className="mt-2 text-sm text-muted-foreground">سجّل الدخول إلى حساب مؤسستك</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="username" className="text-sm font-medium">اسم المستخدم</label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input id="username" name="username" autoComplete="username" required value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background pe-10 ps-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                placeholder="أدخل اسم المستخدم" />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium">كلمة المرور</label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input id="password" name="password" type="password" autoComplete="current-password" required value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background pe-10 ps-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                placeholder="أدخل كلمة المرور" />
            </div>
          </div>

          {error ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}

          <button type="submit" disabled={pending || !username.trim() || !password}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
            {pending ? <><Loader2 className="h-4 w-4 animate-spin" /> جارٍ تسجيل الدخول...</> : 'تسجيل الدخول'}
          </button>
        </form>
        <p className="mt-6 text-center text-xs text-muted-foreground">نظام إدارة تعليمي آمن للمؤسسات والفروع</p>
      </section>
    </main>
  );
}
