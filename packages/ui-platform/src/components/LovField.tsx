'use client';

import * as React from 'react';
import { Button, Dialog, DialogContent, Input } from '@manara/ui';

export interface LovColumn<T> {
  key: keyof T;
  label: string;
}

export interface LovFieldProps<T extends Record<string, unknown>> {
  options: T[];
  value: string | null;
  onChange: (value: string | null, option: T | null) => void;
  getOptionValue: (option: T) => string;
  getOptionLabel: (option: T) => string;
  columns: LovColumn<T>[];
  label: string;
  language: 'ar' | 'en';
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  clearLabel?: string;
  disabled?: boolean;
  clearable?: boolean;
}

export function LovField<T extends Record<string, unknown>>({
  options,
  value,
  onChange,
  getOptionValue,
  getOptionLabel,
  columns,
  label,
  language,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  clearLabel,
  disabled = false,
  clearable = true,
}: LovFieldProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const searchId = React.useId();
  const selected = options.find((option) => getOptionValue(option) === value) ?? null;
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filtered = React.useMemo(
    () =>
      options.filter((option) =>
        [getOptionLabel(option), ...columns.map((column) => String(option[column.key] ?? ''))]
          .some((part) => part.toLocaleLowerCase().includes(normalizedQuery))
      ),
    [columns, getOptionLabel, normalizedQuery, options]
  );

  const choose = (option: T) => {
    onChange(getOptionValue(option), option);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Button
        type="button"
        variant="outline"
        className="min-w-0 flex-1 justify-start font-normal"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => setOpen(true)}
      >
        <span className="truncate text-start">{selected ? getOptionLabel(selected) : placeholder ?? (language === 'ar' ? 'اختر قيمة...' : 'Select a value...')}</span>
      </Button>
      {clearable && value !== null ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={() => onChange(null, null)}
        >
          {clearLabel ?? (language === 'ar' ? 'مسح' : 'Clear')}
        </Button>
      ) : null}
      <Dialog open={open} onOpenChange={(nextOpen) => { setOpen(nextOpen); if (!nextOpen) setQuery(''); }}>
        <DialogContent
          title={label}
          description={language === 'ar' ? 'ابحث واختر سجلًا من قائمة القيم.' : 'Search and select a record from the list of values.'}
          className="max-w-3xl"
        >
          <div className="space-y-3">
            <label htmlFor={searchId} className="sr-only">{searchPlaceholder ?? (language === 'ar' ? 'بحث في القيم' : 'Search values')}</label>
            <Input
              id={searchId}
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder ?? (language === 'ar' ? 'بحث...' : 'Search...')}
            />
            <div className="max-h-[50vh] overflow-auto rounded-md border border-border">
              <table className="w-full border-collapse text-sm">
                <thead className="sticky top-0 bg-muted/80">
                  <tr>
                    {columns.map((column) => (
                      <th key={String(column.key)} scope="col" className="px-3 py-2 text-start text-xs font-semibold text-muted-foreground">{column.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((option) => {
                    const optionValue = getOptionValue(option);
                    const isSelected = optionValue === value;
                    return (
                      <tr key={optionValue}>
                        <td colSpan={columns.length} className="p-0">
                          <button
                            type="button"
                            className="grid w-full grid-cols-1 border-t border-border px-3 py-2.5 text-start hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
                            style={{ gridTemplateColumns: `repeat(${Math.max(columns.length, 1)}, minmax(0, 1fr))` }}
                            aria-pressed={isSelected}
                            onClick={() => choose(option)}
                          >
                            {columns.map((column) => (
                              <span key={String(column.key)} className="truncate">{String(option[column.key] ?? '—')}</span>
                            ))}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filtered.length === 0 ? (
                    <tr><td colSpan={Math.max(columns.length, 1)} className="px-3 py-8 text-center text-sm text-muted-foreground">{emptyLabel ?? (language === 'ar' ? 'لا توجد نتائج مطابقة.' : 'No matching values.')}</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span aria-live="polite">{language === 'ar' ? `عدد النتائج: ${filtered.length}` : `${filtered.length} results`}</span>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>{language === 'ar' ? 'إغلاق' : 'Close'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
