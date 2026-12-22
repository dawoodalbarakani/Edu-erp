'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileJson,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { cn } from '../utils';
import { Button, Input, Label, NativeSelect, Switch, Textarea } from './primitives';
import { LovField, type LovOption } from './lov-field';
import { resolveLovSource, type LovRegistry } from '../lov-registry';

export interface DynamicFormFieldOption {
  value: string;
  labelEn: string;
  labelAr: string;
}

export interface DynamicFormField {
  name: string;
  labelEn: string;
  labelAr: string;
  type: 'text' | 'number' | 'email' | 'date' | 'select' | 'switch' | 'textarea' | 'lov';
  required?: boolean;
  /** UI-level item state; the API must independently enforce write permissions. */
  disabled?: boolean;
  readOnly?: boolean;
  /** Optional positional mask, where 9 accepts a digit and A accepts a letter. */
  formatMask?: string;
  placeholderEn?: string;
  placeholderAr?: string;
  dir?: 'ltr' | 'rtl';
  colSpan?: 1 | 2;
  options?: DynamicFormFieldOption[];
  lovOptions?: LovOption[];
  /** Canonical key in the shared Manara LOV registry. */
  lovSource?: string;
}

export function SlideOverDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  widthClass = 'max-w-xl',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  widthClass?: string;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[1px]" />
        <DialogPrimitive.Content
          className={cn(
            'fixed inset-y-0 end-0 z-50 flex h-full w-full flex-col border-s border-border bg-card text-card-foreground shadow-xl focus:outline-none',
            widthClass
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 shrink-0">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-base font-semibold text-foreground truncate">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground truncate">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
          {footer ? (
            <div className="border-t border-border px-5 py-3.5 flex items-center justify-end gap-2 shrink-0 bg-muted/20">
              {footer}
            </div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function MetricStrip({
  items,
  className,
}: {
  items: Array<{ label: string; value: string | number; hint?: string; tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger' }>;
  className?: string;
}) {
  const toneClass: Record<string, string> = {
    default: 'text-foreground',
    primary: 'text-primary',
    success: 'text-[var(--success)]',
    warning: 'text-[var(--warning)]',
    danger: 'text-[var(--danger)]',
  };
  return (
    <div
      className={cn(
        'grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse divide-border/80 rounded-xl border border-border bg-card shadow-[var(--shadow-surface)]',
        className
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="px-5 py-4 min-w-0">
          <div className="text-xs font-medium text-muted-foreground truncate">{item.label}</div>
          <div className={cn('mt-1.5 text-[22px] leading-tight font-semibold tracking-[-0.02em] tabular-nums truncate', toneClass[item.tone || 'default'])}>
            {item.value}
          </div>
          {item.hint ? <div className="mt-1 text-[11px] text-muted-foreground truncate tabular-nums">{item.hint}</div> : null}
        </div>
      ))}
    </div>
  );
}

function applyDynamicFormMask(value: string, mask: string): string {\n  let result = '';\n  let valueIndex = 0;\n  for (const token of mask) {\n    if (valueIndex >= value.length) break;\n    if (token === '9') {\n      const match = value.slice(valueIndex).match(/\\d/);\n      if (!match || match.index === undefined) break;\n      result += match[0];\n      valueIndex += match.index + 1;\n    } else if (token === 'A') {\n      const match = value.slice(valueIndex).match(/[a-z]/i);\n      if (!match || match.index === undefined) break;\n      result += match[0];\n      valueIndex += match.index + 1;\n    } else {\n      result += token;\n      if (value[valueIndex] === token) valueIndex += 1;\n    }\n  }\n  return result;\n}\n\nexport function DynamicForm({
  schema,
  values,
  onChange,
  onSubmit,
  onCancel,
  language,
  submitLabel,
  cancelLabel,
  columns = 2,
  lovRegistry,
}: {
  schema: DynamicFormField[];
  values: Record<string, string | number | boolean>;
  onChange: (name: string, nextValue: string | number | boolean) => void;
  onSubmit: (values: Record<string, string | number | boolean>) => void;
  onCancel?: () => void;
  language: 'ar' | 'en';
  submitLabel?: string;
  cancelLabel?: string;
  columns?: 1 | 2;
  lovRegistry?: LovRegistry;
}) {
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    for (const field of schema) {
      if (field.required && field.type !== 'switch') {
        const val = values[field.name];
        if (val === undefined || val === null || String(val).trim() === '') {
          nextErrors[field.name] = language === 'ar' ? 'هذا الحقل مطلوب' : 'This field is required';
        }
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    onSubmit(values);
  };

  return (
    <form onSubmit={handleFormSubmit} className="space-y-4">
      <div className={cn('grid gap-4', columns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1')}>
        {schema.map((field) => {
          const label = language === 'ar' ? field.labelAr : field.labelEn;
          const placeholder = language === 'ar' ? field.placeholderAr : field.placeholderEn;
          const fieldVal = values[field.name];
          const err = errors[field.name];
          const lovSource = resolveLovSource(lovRegistry, field.lovSource);

          if (field.type === 'switch') {
            return (
              <div
                key={field.name}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-md border border-border px-3.5 py-2.5 bg-muted/20',
                  field.colSpan === 2 && columns === 2 && 'sm:col-span-2'
                )}
              >
                <span className="text-xs font-medium text-foreground">{label}</span>
                <Switch
                  checked={Boolean(fieldVal)}
                  onCheckedChange={(checked) => onChange(field.name, checked)}
                  disabled={field.disabled || field.readOnly}
                  aria-label={label}
                />
              </div>
            );
          }

          return (
            <div key={field.name} className={cn(field.colSpan === 2 && columns === 2 && 'sm:col-span-2')}>
              {field.type === 'lov' ? null : (
                <Label>
                  {label}
                  {field.required ? <span className="text-destructive ms-1">*</span> : null}
                </Label>
              )}
              {field.type === 'lov' ? (
                <LovField
                  value={String(fieldVal ?? '')}
                  options={field.lovOptions || lovSource?.options || []}
                  loadOptions={lovSource?.loadOptions}
                  minQueryLength={lovSource?.minQueryLength}
                  language={language}
                  label={label}
                  placeholder={placeholder}
                  required={field.required}
                  disabled={field.disabled || field.readOnly}
                  dir={field.dir}
                  onChange={(nextValue, option) => {
                    onChange(field.name, nextValue);
                    if (option?.returnValues) {
                      Object.entries(option.returnValues).forEach(([target, returnValue]) => onChange(target, returnValue));
                    }
                  }}
                />
              ) : field.type === 'select' ? (
                <NativeSelect
                  value={String(fieldVal ?? '')}
                  onChange={(e) => onChange(field.name, e.target.value)}
                  disabled={field.disabled || field.readOnly}
                  aria-label={label}
                >
                  {(field.options || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {language === 'ar' ? opt.labelAr : opt.labelEn}
                    </option>
                  ))}
                </NativeSelect>
              ) : field.type === 'textarea' ? (
                <Textarea
                  dir={field.dir}
                  value={String(fieldVal ?? '')}
                  placeholder={placeholder}
                  onChange={(e) => onChange(field.name, e.target.value)}
                  disabled={field.disabled || field.readOnly}
                  readOnly={field.readOnly}
                />
              ) : (
                <Input
                  type={field.type}
                  dir={field.dir}
                  value={String(fieldVal ?? '')}
                  placeholder={placeholder}
                  disabled={field.disabled || field.readOnly}
                  readOnly={field.readOnly}
                  onChange={(e) => {
                    const rawValue = e.target.value;
                    const maskedValue = field.formatMask ? applyDynamicFormMask(rawValue, field.formatMask) : rawValue;
                    onChange(field.name, field.type === 'number' ? Number(maskedValue || 0) : maskedValue);
                  }}
                />
              )}
              {err ? <p className="mt-1 text-[11px] text-destructive">{err}</p> : null}
            </div>
          );
        })}
      </div>
      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            {cancelLabel || (language === 'ar' ? 'إلغاء' : 'Cancel')}
          </Button>
        ) : null}
        <Button type="submit">{submitLabel || (language === 'ar' ? 'حفظ' : 'Save')}</Button>
      </div>
    </form>
  );
}

export interface DynamicTableColumn<T> {
  id: string;
  header: string;
  accessor?: (row: T) => string | number;
  cell: (row: T) => React.ReactNode;
  sortable?: boolean;
  align?: 'start' | 'center' | 'end';
  defaultHidden?: boolean;
}

function escapeSafeCsv(value: unknown): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) return `"${neutralized.replaceAll('"', '""')}"`;
  return neutralized;
}

export function DynamicDataTable<T extends { id: string }>({
  data,
  columns,
  language,
  searchPlaceholder,
  searchAccessor,
  filterOptions,
  filterValue,
  onFilterChange,
  onRowClick,
  toolbarRight,
  exportFilename,
  defaultDensity = 'comfortable',
  pageSize = 8,
  selectable = false,
  onSelectionChange,
  bulkActions,
}: {
  data: T[];
  columns: DynamicTableColumn<T>[];
  language: 'ar' | 'en';
  searchPlaceholder?: string;
  searchAccessor?: (row: T) => string;
  filterOptions?: Array<{ value: string; label: string }>;
  filterValue?: string;
  onFilterChange?: (val: string) => void;
  onRowClick?: (row: T) => void;
  toolbarRight?: React.ReactNode;
  exportFilename?: string;
  defaultDensity?: 'compact' | 'comfortable';
  pageSize?: number;
  selectable?: boolean;
  onSelectionChange?: (selectedIds: string[]) => void;
  bulkActions?: (selectedRows: T[]) => React.ReactNode;
}) {
  const [query, setQuery] = React.useState('');
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const selectedRows = React.useMemo(
    () => data.filter((row) => selectedIds.includes(row.id)),
    [data, selectedIds]
  );
  const [sortCol, setSortCol] = React.useState<string | null>(null);
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('asc');
  const [page, setPage] = React.useState(0);
  const [density, setDensity] = React.useState<'compact' | 'comfortable'>(defaultDensity);
  const [hiddenCols, setHiddenCols] = React.useState<string[]>(() =>
    columns.filter((c) => c.defaultHidden).map((c) => c.id)
  );

  const visibleColumns = React.useMemo(
    () => columns.filter((c) => !hiddenCols.includes(c.id)),
    [columns, hiddenCols]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !searchAccessor) return data;
    return data.filter((row) => searchAccessor(row).toLowerCase().includes(q));
  }, [data, query, searchAccessor]);

  const sorted = React.useMemo(() => {
    if (!sortCol) return filtered;
    const col = columns.find((c) => c.id === sortCol);
    if (!col || !col.accessor) return filtered;
    const accessor = col.accessor;
    return [...filtered].sort((a, b) => {
      const av = accessor(a);
      const bv = accessor(b);
      if (typeof av === 'number' && typeof bv === 'number') return sortDir === 'asc' ? av - bv : bv - av;
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv), language)
        : String(bv).localeCompare(String(av), language);
    });
  }, [columns, filtered, language, sortCol, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const pageIds = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize).map((row) => row.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
  const somePageSelected = pageIds.some((id) => selectedIds.includes(id));
  const updateSelection = (next: string[]) => {
    setSelectedIds(next);
    onSelectionChange?.(next);
  };
  const togglePageSelection = () => {
    const next = allPageSelected
      ? selectedIds.filter((id) => !pageIds.includes(id))
      : Array.from(new Set([...selectedIds, ...pageIds]));
    updateSelection(next);
  };
  const toggleRowSelection = (id: string) => {
    updateSelection(selectedIds.includes(id)
      ? selectedIds.filter((selectedId) => selectedId !== id)
      : [...selectedIds, id]);
  };

  const toggleCol = (id: string) => {
    setHiddenCols((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (visibleColumns.length <= 1) return prev;
      return [...prev, id];
    });
  };

  const handleExportCsv = () => {
    const exportCols = visibleColumns.filter((c) => c.accessor);
    const headerLine = exportCols.map((c) => escapeSafeCsv(c.header)).join(',');
    const rows = sorted.map((r) => exportCols.map((c) => escapeSafeCsv(c.accessor!(r))).join(','));
    const csv = `\uFEFF${[headerLine, ...rows].join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFilename || 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const exportCols = visibleColumns.filter((c) => c.accessor);
    const payload = sorted.map((r) => {
      const obj: Record<string, string | number> = {};
      for (const c of exportCols) obj[c.id] = c.accessor!(r);
      return obj;
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFilename || 'export'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const padY = density === 'compact' ? 'py-2' : 'py-3';

  return (
    <div className="rounded-xl border border-border bg-card shadow-[var(--shadow-surface)] overflow-hidden">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between border-b border-border/80 px-5 py-3.5 no-print bg-muted/15">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          {searchAccessor ? (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder={searchPlaceholder}
                className="ps-8 h-8 text-xs"
              />
            </div>
          ) : null}
          {filterOptions && filterOptions.length > 0 && onFilterChange ? (
            <div className="inline-flex items-center gap-1 rounded-md bg-muted p-0.5">
              {filterOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onFilterChange(opt.value);
                    setPage(0);
                  }}
                  className={cn(
                    'rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                    filterValue === opt.value
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {selectable && selectedRows.length > 0 ? (
            <span className="text-xs font-medium text-primary tabular-nums" aria-live="polite">
              {language === 'ar' ? `تم تحديد ${selectedRows.length}` : `${selectedRows.length} selected`}
            </span>
          ) : null}
          {toolbarRight}
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2.5 text-xs"
            onClick={() => setDensity((d) => (d === 'compact' ? 'comfortable' : 'compact'))}
            title={language === 'ar' ? 'تبديل كثافة الجدول' : 'Toggle row density'}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{density === 'compact' ? (language === 'ar' ? 'مضغوط' : 'Compact') : language === 'ar' ? 'مريح' : 'Comfort'}</span>
          </Button>
          <PopoverPrimitive.Root>
            <PopoverPrimitive.Trigger asChild>
              <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs">
                <Columns3 className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? 'الأعمدة' : 'Columns'}</span>
              </Button>
            </PopoverPrimitive.Trigger>
            <PopoverPrimitive.Portal>
              <PopoverPrimitive.Content align="end" sideOffset={6} className="z-50 w-52 rounded-lg border border-border bg-popover p-2.5 text-popover-foreground shadow-lg space-y-1.5">
                <div className="text-[11px] font-medium text-muted-foreground px-1">
                  {language === 'ar' ? 'إظهار / إخفاء الأعمدة' : 'Toggle visible columns'}
                </div>
                {columns.map((col) => {
                  const checked = !hiddenCols.includes(col.id);
                  return (
                    <label key={col.id} className="flex items-center justify-between gap-2 rounded px-1.5 py-1 text-xs hover:bg-muted cursor-pointer">
                      <span className="truncate">{col.header}</span>
                      <input type="checkbox" checked={checked} onChange={() => toggleCol(col.id)} className="accent-primary" />
                    </label>
                  );
                })}
              </PopoverPrimitive.Content>
            </PopoverPrimitive.Portal>
          </PopoverPrimitive.Root>
          {exportFilename ? (
            <>
              <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={handleExportCsv}>
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </Button>
              <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={handleExportJson}>
                <FileJson className="h-3.5 w-3.5" />
                <span>JSON</span>
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-border/80 bg-muted/30">
              {selectable ? (
                <th scope="col" className="w-10 px-3 py-2.5 text-center">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    ref={(node) => { if (node) node.indeterminate = !allPageSelected && somePageSelected; }}
                    onChange={togglePageSelection}
                    aria-label={language === 'ar' ? 'تحديد كل سجلات الصفحة' : 'Select all rows on this page'}
                    className="accent-primary"
                  />
                </th>
              ) : null}
              {visibleColumns.map((col) => {
                const isSorted = sortCol === col.id;
                const SortIcon = !isSorted ? ArrowUpDown : sortDir === 'asc' ? ArrowUp : ArrowDown;
                return (
                  <th
                    key={col.id}
                    aria-sort={col.sortable ? sortCol === col.id ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none' : undefined}
                    className={cn(
                      'px-4 py-2.5 text-xs font-medium text-muted-foreground whitespace-nowrap',
                      col.align === 'end' ? 'text-end' : col.align === 'center' ? 'text-center' : 'text-start'
                    )}
                  >
                    {col.sortable && col.accessor ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (sortCol !== col.id) {
                            setSortCol(col.id);
                            setSortDir('asc');
                          } else if (sortDir === 'asc') {
                            setSortDir('desc');
                          } else {
                            setSortCol(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors cursor-pointer"
                      >
                        <span>{col.header}</span>
                        <SortIcon className="h-3 w-3 opacity-70" />
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length + (selectable ? 1 : 0)} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  {language === 'ar' ? 'لا توجد سجلات مطابقة لمعايير البحث الحالية.' : 'No records match the current filters.'}
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn('border-b border-border last:border-b-0 transition-colors', onRowClick && 'cursor-pointer hover:bg-muted/45', selectable && selectedIds.includes(row.id) && 'bg-primary/5')}
                >
                  {selectable ? (
                    <td className="w-10 px-3 text-center" onClick={(event) => event.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.id)}
                        onChange={() => toggleRowSelection(row.id)}
                        aria-label={language === 'ar' ? `تحديد السجل ${row.id}` : `Select row ${row.id}`}
                        className="accent-primary"
                      />
                    </td>
                  ) : null}
                  {visibleColumns.map((col) => (
                    <td
                      key={col.id}
                      className={cn(
                        'px-4 whitespace-nowrap',
                        padY,
                        col.align === 'end' ? 'text-end' : col.align === 'center' ? 'text-center' : 'text-start'
                      )}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectable && selectedRows.length > 0 && bulkActions ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3 no-print" aria-label={language === 'ar' ? 'إجراءات السجلات المحددة' : 'Selected row actions'}>
          <span className="text-xs text-muted-foreground tabular-nums">
            {language === 'ar' ? `الإجراءات على ${selectedRows.length} سجل` : `Actions for ${selectedRows.length} records`}
          </span>
          <div className="flex flex-wrap items-center gap-2">{bulkActions(selectedRows)}</div>
        </div>
      ) : null}

      {sorted.length > pageSize ? (
        <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground no-print">
          <span className="tabular-nums">
            {safePage * pageSize + 1}–{Math.min(sorted.length, (safePage + 1) * pageSize)} / {sorted.length}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" disabled={safePage === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
              {language === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </Button>
            <Button variant="outline" size="sm" disabled={safePage >= totalPages - 1} onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}>
              {language === 'ar' ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
