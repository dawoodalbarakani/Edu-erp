'use client';

import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronsUpDown, Search, X } from 'lucide-react';
import { cn } from '../utils';
import { Button, Input } from './primitives';

export interface LovOption {
  value: string;
  labelEn: string;
  labelAr: string;
  descriptionEn?: string;
  descriptionAr?: string;
  metadata?: string;
  /** Additional form items populated when this LOV row is selected. */
  returnValues?: Record<string, string | number | boolean>;
}

export interface LovFieldProps {
  value?: string;
  options?: LovOption[];
  loadOptions?: (query: string, signal: AbortSignal) => Promise<LovOption[]>;
  onChange: (value: string, option: LovOption | null) => void;
  language: 'ar' | 'en';
  label: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  required?: boolean;
  dir?: 'rtl' | 'ltr';
  pageSize?: number;
  minQueryLength?: number;
}

/** Oracle Forms-inspired List of Values: searchable record group with explicit return value. */
export function LovField({
  value,
  options = [],
  loadOptions,
  onChange,
  language,
  label,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  disabled = false,
  required = false,
  dir,
  pageSize = 50,
  minQueryLength = 0,
}: LovFieldProps) {
  const isAr = language === 'ar';
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [remoteOptions, setRemoteOptions] = React.useState<LovOption[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [visibleCount, setVisibleCount] = React.useState(pageSize);
  const [sortKey, setSortKey] = React.useState<'value' | 'label' | 'description'>('label');
  const [sortDirection, setSortDirection] = React.useState<'asc' | 'desc'>('asc');
  const inputRef = React.useRef<HTMLInputElement>(null);
  const selected = options.concat(remoteOptions).find((item) => item.value === value);
  const visibleOptions = React.useMemo(() => {
    if (loadOptions) return query.trim().length < minQueryLength ? [] : remoteOptions;
    const normalized = query.trim().toLocaleLowerCase(isAr ? 'ar' : 'en');
    return options.filter((item) =>
      [item.value, item.labelAr, item.labelEn, item.descriptionAr, item.descriptionEn]
        .filter(Boolean)
        .some((part) => String(part).toLocaleLowerCase(isAr ? 'ar' : 'en').includes(normalized))
    );
  }, [isAr, loadOptions, minQueryLength, options, query, remoteOptions]);

  const sortedOptions = React.useMemo(() => {
    const getSortValue = (option: LovOption) => {
      if (sortKey === 'value') return option.value;
      if (sortKey === 'description') return (isAr ? option.descriptionAr : option.descriptionEn) || option.metadata || '';
      return isAr ? option.labelAr : option.labelEn;
    };
    return [...visibleOptions].sort((left, right) => {
      const comparison = getSortValue(left).localeCompare(getSortValue(right), isAr ? 'ar' : 'en', { numeric: true, sensitivity: 'base' });
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [isAr, sortDirection, sortKey, visibleOptions]);

  const toggleSort = (key: 'value' | 'label' | 'description') => {
    if (sortKey === key) setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDirection('asc'); }
  };

  React.useEffect(() => {
    if (!open || !loadOptions) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      if (query.trim().length < minQueryLength) {
        setRemoteOptions([]);
        setLoading(false);
        setLoadError(null);
        return;
      }
      setLoading(true);
      setLoadError(null);
      try {
        setRemoteOptions(await loadOptions(query, controller.signal));
      } catch {
        if (!controller.signal.aborted) setLoadError(isAr ? 'تعذر تحميل القيم. حاول مرة أخرى.' : 'Values could not be loaded. Try again.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isAr, loadOptions, minQueryLength, open, query]);

  const choose = (option: LovOption) => {
    onChange(option.value, option);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="space-y-1.5" dir={dir} onKeyDown={(event) => { if (event.key === 'F9' && !disabled) { event.preventDefault(); setOpen(true); } }}>
      <span className="block text-xs font-medium text-foreground">
        {label}{required ? <span className="ms-1 text-destructive" aria-hidden="true">*</span> : null}
      </span>
      <div className="flex gap-1.5">
        <div className="flex min-h-9 min-w-0 flex-1 items-center rounded-md border border-input bg-background px-3 text-sm">
          <span className={cn('min-w-0 flex-1 truncate', selected ? 'text-foreground' : 'text-muted-foreground')}>
            {selected ? (isAr ? selected.labelAr : selected.labelEn) : placeholder || (isAr ? 'اختر قيمة...' : 'Select a value...')}
          </span>
          {selected ? <span className="ms-2 shrink-0 font-mono text-[11px] text-muted-foreground" dir="ltr">{selected.value}</span> : null}
        </div>
        <Button type="button" variant="outline" size="icon" disabled={disabled} onClick={() => setOpen(true)} aria-label={isAr ? `بحث عن ${label}` : `Search ${label}`} title={isAr ? 'قائمة القيم (F9)' : 'List of Values (F9)'}>
          <ChevronsUpDown className="h-4 w-4" />
        </Button>
        {selected ? <Button type="button" variant="ghost" size="icon" disabled={disabled} onClick={() => onChange('', null)} aria-label={isAr ? 'مسح القيمة' : 'Clear value'}><X className="h-4 w-4" /></Button> : null}
      </div>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[70] bg-slate-950/45" />
          <Dialog.Content
            className="fixed left-1/2 top-1/2 z-[71] flex max-h-[82vh] w-[min(94vw,760px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-2xl focus:outline-none"
            onOpenAutoFocus={(event) => { event.preventDefault(); inputRef.current?.focus(); }}
          >
            <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
              <div>
                <Dialog.Title className="text-sm font-semibold">{isAr ? `قائمة القيم — ${label}` : `List of Values — ${label}`}</Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs text-muted-foreground">{isAr ? 'ابحث واختر سجلاً لإرجاع المفتاح إلى الحقل.' : 'Search and select a record to return its key to the field.'}</Dialog.Description>
              </div>
              <Dialog.Close asChild><Button type="button" size="icon" variant="ghost" aria-label={isAr ? 'إغلاق' : 'Close'}><X className="h-4 w-4" /></Button></Dialog.Close>
            </div>
            <div className="border-b border-border p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input ref={inputRef} value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(pageSize); }} placeholder={searchPlaceholder || (isAr ? 'ابحث بالرمز أو الاسم أو الوصف...' : 'Search by code, name, or description...')} className="ps-9" />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{isAr ? 'مجموعة السجلات' : 'Record group'}</span>
                <span className="tabular-nums">{visibleOptions.length} / {options.length || visibleOptions.length}</span>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              {loading ? <div role="status" className="p-8 text-center text-sm text-muted-foreground">{isAr ? 'جارٍ تحميل القيم...' : 'Loading values...'}</div> : loadError ? <div role="alert" className="p-8 text-center text-sm text-destructive">{loadError}</div> : loadOptions && query.trim().length < minQueryLength ? <div className="p-8 text-center text-sm text-muted-foreground">{isAr ? `أدخل ${minQueryLength} أحرف على الأقل للبحث.` : `Enter at least ${minQueryLength} characters to search.`}</div> : visibleOptions.length === 0 ? <div className="p-8 text-center text-sm text-muted-foreground">{emptyMessage || (isAr ? 'لا توجد قيم مطابقة.' : 'No matching values.')}</div> : (
                <table className="w-full border-collapse text-start text-sm">
                  <thead className="sticky top-0 bg-muted/90 text-[11px] text-muted-foreground backdrop-blur">
                    <tr>
                      {(['value', 'label', 'description'] as const).map((key) => {
                        const title = key === 'value' ? (isAr ? 'الرمز' : 'Code') : key === 'label' ? (isAr ? 'الاسم' : 'Name') : (isAr ? 'الوصف' : 'Description');
                        const active = sortKey === key;
                        return <th key={key} scope="col" aria-sort={active ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-4 py-2 text-start font-medium">
                          <button type="button" className="inline-flex items-center gap-1.5 hover:text-foreground focus-visible:underline" onClick={() => toggleSort(key)}>
                            {title}
                            {active ? (sortDirection === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-50" />}
                          </button>
                        </th>;
                      })}
                      <th scope="col" className="w-10 px-3 py-2"><span className="sr-only">{isAr ? 'الحالة' : 'Selection'}</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {sortedOptions.slice(0, visibleCount).map((option) => {
                      const active = option.value === value;
                      return <tr key={option.value} className={cn('cursor-pointer hover:bg-muted/60 focus-within:bg-muted/60', active && 'bg-accent/60')}>
                        <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground" dir="ltr">{option.value}</td>
                        <td className="px-4 py-2.5"><button type="button" className="w-full text-start font-medium text-foreground outline-none focus-visible:underline" onClick={() => choose(option)}>{isAr ? option.labelAr : option.labelEn}</button></td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{isAr ? option.descriptionAr || option.metadata : option.descriptionEn || option.metadata || '—'}</td>
                        <td className="px-3 py-2.5">{active ? <Check className="h-4 w-4 text-primary" aria-label={isAr ? 'محدد' : 'Selected'} /> : null}</td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              )}
              {visibleOptions.length > visibleCount ? (
                <div className="border-t border-border p-3 text-center">
                  <Button type="button" size="sm" variant="outline" onClick={() => setVisibleCount((count) => count + pageSize)}>{isAr ? 'تحميل المزيد' : 'Load more'}</Button>
                </div>
              ) : null}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
              <span>{isAr ? 'Enter للاختيار · Esc للإغلاق' : 'Enter to select · Esc to close'}</span>
              <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>{isAr ? 'إلغاء' : 'Cancel'}</Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
