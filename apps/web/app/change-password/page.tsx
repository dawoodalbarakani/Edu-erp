'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { LockKeyhole, Loader2 } from 'lucide-react';

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [error, setError] = React.useState('');
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (newPassword.length < 14) return setError('يجب ألا تقل كلمة المرور الجديدة عن 14 حرفاً.');
    if (newPassword !== confirmPassword) return setError('تأكيد كلمة المرور غير مطابق.');
    setPending(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || '/api/v1'}/auth/change-password`, {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!response.ok) throw new Error(response.status === 401 ? 'كلمة المرور الحالية غير صحيحة أو انتهت الجلسة.' : 'تعذر تغيير كلمة المرور.');
      router.replace('/login');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'حدث خطأ غير متوقع.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-background text-foreground flex items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-7 shadow-sm">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><LockKeyhole className="h-6 w-6" /></div>
        <h1 className="text-xl font-bold">تغيير كلمة المرور</h1>
        <p className="mt-2 text-sm text-muted-foreground">يجب تعيين كلمة مرور جديدة قبل متابعة استخدام النظام. الحد الأدنى 14 حرفاً.</p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block space-y-2 text-sm font-medium">كلمة المرور الحالية
            <input type="password" autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} className="h-11 w-full rounded-lg border border-input bg-background px-3 font-normal outline-none focus:ring-2 focus:ring-ring" />
          </label>
          <label className="block space-y-2 text-sm font-medium">كلمة المرور الجديدة
            <input type="password" autoComplete="new-password" minLength={14} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} className="h-11 w-full rounded-lg border border-input bg-background px-3 font-normal outline-none focus:ring-2 focus:ring-ring" />
          </label>
          <label className="block space-y-2 text-sm font-medium">تأكيد كلمة المرور
            <input type="password" autoComplete="new-password" minLength={14} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="h-11 w-full rounded-lg border border-input bg-background px-3 font-normal outline-none focus:ring-2 focus:ring-ring" />
          </label>
          {error ? <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
          <button type="submit" disabled={pending || !currentPassword || !newPassword || !confirmPassword} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {pending ? <><Loader2 className="h-4 w-4 animate-spin" /> جارٍ الحفظ...</> : 'حفظ كلمة المرور'}
          </button>
        </form>
      </section>
    </main>
  );
}
