import * as React from 'react';
import { ArrowUpRight, Link2 } from 'lucide-react';
import { cn } from '../utils';

export type RelatedRecordTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface RelatedRecordItem {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  reference?: string;
  status?: { label: string; tone?: RelatedRecordTone };
  metadata?: Array<{ label: string; value: React.ReactNode; dir?: 'ltr' | 'rtl' }>;
}

const STATUS_TONES: Record<RelatedRecordTone, string> = {
  neutral: 'border-border bg-[var(--surface-subtle)] text-muted-foreground',
  success: 'border-[var(--success)]/30 bg-[var(--success-surface)] text-[var(--success)]',
  warning: 'border-[var(--warning)]/30 bg-[var(--warning-surface)] text-[var(--warning)]',
  danger: 'border-[var(--danger)]/30 bg-[var(--danger-surface)] text-[var(--danger)]',
  info: 'border-[var(--info)]/30 bg-[var(--info-surface)] text-[var(--info)]',
};

export function ObjectPageRelatedRecords({
  records,
  language = 'en',
  title,
  emptyLabel,
  onOpen,
  className,
}: {
  records: RelatedRecordItem[];
  language?: 'ar' | 'en';
  title?: string;
  emptyLabel?: string;
  onOpen?: (record: RelatedRecordItem) => void;
  className?: string;
}) {
  const isAr = language === 'ar';

  return (
    <section
      aria-label={title || (isAr ? 'السجلات المرتبطة' : 'Related records')}
      className={cn('overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-surface)]', className)}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border/80 px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground">{title || (isAr ? 'السجلات المرتبطة' : 'Related records')}</h3>
        <span className="text-xs tabular-nums text-muted-foreground">{records.length.toLocaleString(isAr ? 'ar' : 'en')}</span>
      </div>

      {records.length === 0 ? (
        <p className="px-4 py-6 text-center text-xs text-muted-foreground">
          {emptyLabel || (isAr ? 'لا توجد سجلات مرتبطة بهذا الملف.' : 'No records are linked to this record yet.')}
        </p>
      ) : (
        <ul className="divide-y divide-border/70">
          {records.map((record) => {
            const content = (
              <>
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-[var(--surface-subtle)] text-muted-foreground">
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">{record.title}</span>
                    {record.status ? (
                      <span className={cn('inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-medium', STATUS_TONES[record.status.tone || 'neutral'])}>
                        {record.status.label}
                      </span>
                    ) : null}
                  </span>
                  {record.subtitle ? <span className="mt-0.5 block truncate text-xs text-muted-foreground">{record.subtitle}</span> : null}
                  {record.description ? <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{record.description}</span> : null}
                  {record.metadata?.length ? (
                    <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                      {record.metadata.map((item) => (
                        <span key={item.label} className="inline-flex min-w-0 items-baseline gap-1 text-[11px]">
                          <span className="text-muted-foreground">{item.label}</span>
                          <span dir={item.dir} className="font-medium text-foreground tabular-nums">{item.value}</span>
                        </span>
                      ))}
                    </span>
                  ) : null}
                  {record.reference ? <span dir="ltr" className="mt-1 block text-[10px] font-mono text-muted-foreground">{record.reference}</span> : null}
                </span>
                {onOpen ? <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground rtl:rotate-[-90deg]" aria-hidden="true" /> : null}
              </>
            );

            return (
              <li key={record.id}>
                {onOpen ? (
                  <button
                    type="button"
                    onClick={() => onOpen(record)}
                    className="flex w-full items-start gap-3 px-4 py-3 text-start transition-colors hover:bg-[var(--surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    aria-label={isAr ? `فتح السجل المرتبط: ${record.title}` : `Open related record: ${record.title}`}
                  >
                    {content}
                  </button>
                ) : (
                  <div className="flex items-start gap-3 px-4 py-3">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
