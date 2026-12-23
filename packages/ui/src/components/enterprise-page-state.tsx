import * as React from 'react';
import { AlertCircle, Inbox, LoaderCircle, WifiOff } from 'lucide-react';
import { cn } from '../utils';
import { Button } from './primitives';

export type EnterprisePageStateKind = 'loading' | 'empty' | 'error' | 'offline';

const STATE_CONTENT: Record<EnterprisePageStateKind, {
  icon: React.ComponentType<{ className?: string }>;
  title: { ar: string; en: string };
  description: { ar: string; en: string };
}> = {
  loading: {
    icon: LoaderCircle,
    title: { ar: 'جارٍ تحميل البيانات', en: 'Loading data' },
    description: { ar: 'يرجى الانتظار بينما يتم تحديث مساحة العمل.', en: 'Please wait while your workspace is being updated.' },
  },
  empty: {
    icon: Inbox,
    title: { ar: 'لا توجد بيانات لعرضها', en: 'Nothing to display' },
    description: { ar: 'لا توجد سجلات تطابق هذا العرض حالياً.', en: 'There are no records matching this view yet.' },
  },
  error: {
    icon: AlertCircle,
    title: { ar: 'تعذر تحميل البيانات', en: 'Unable to load data' },
    description: { ar: 'حدثت مشكلة أثناء جلب البيانات. حاول مرة أخرى.', en: 'There was a problem retrieving the data. Try again.' },
  },
  offline: {
    icon: WifiOff,
    title: { ar: 'الاتصال غير متاح', en: 'Connection unavailable' },
    description: { ar: 'تحقق من اتصال الشبكة ثم أعد المحاولة.', en: 'Check your network connection and try again.' },
  },
};

export function EnterprisePageState({
  kind,
  language,
  title,
  description,
  action,
  actionLabel,
  onAction,
  className,
}: {
  kind: EnterprisePageStateKind;
  language: 'ar' | 'en';
  title?: string;
  description?: string;
  action?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}) {
  const copy = STATE_CONTENT[kind];
  const Icon = copy.icon;
  const isLoading = kind === 'loading';
  return (
    <section
      role={kind === 'error' || kind === 'offline' ? 'alert' : 'status'}
      aria-live={kind === 'loading' ? 'polite' : 'assertive'}
      aria-busy={isLoading}
      className={cn(
        'flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center',
        className
      )}
    >
      <span className="grid h-11 w-11 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icon className={cn('h-5 w-5', isLoading && 'animate-spin')} aria-hidden="true" />
      </span>
      <div className="max-w-lg space-y-1">
        <h2 className="text-sm font-semibold text-foreground">
          {title || copy.title[language]}
        </h2>
        <p className="text-xs leading-6 text-muted-foreground">
          {description || copy.description[language]}
        </p>
      </div>
      {action || (onAction && actionLabel) ? (
        <div className="pt-1">
          {action || <Button size="sm" variant="outline" onClick={onAction}>{actionLabel}</Button>}
        </div>
      ) : null}
    </section>
  );
}

export function EnterprisePageSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('space-y-4', className)} aria-label="Loading" aria-busy="true" role="status">
      <div className="space-y-2">
        <div className="h-6 w-52 animate-pulse rounded-md bg-muted" />
        <div className="h-3 w-80 max-w-full animate-pulse rounded-md bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-4 border-b border-border/70 px-4 py-4 last:border-0">
            <div className="h-8 w-8 animate-pulse rounded-md bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-2/5 animate-pulse rounded bg-muted" />
              <div className="h-2.5 w-1/4 animate-pulse rounded bg-muted" />
            </div>
            <div className="h-6 w-16 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
