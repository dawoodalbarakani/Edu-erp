'use client';

import * as React from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import {
  AlertCircle,
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  FolderOpen,
  Info,
  Layers,
  Plus,
  RotateCcw,
  Search,
  SearchX,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '../utils';
import {
  type FilterVariantRecord,
  loadStoredVariants,
  mergeBuiltInAndCustomVariants,
  persistCustomVariant,
  removeStoredVariant,
  sanitizeVariantName,
} from '../floorplan-state';
import { Button, Input } from './primitives';

export type FioriSemanticTone = 'info' | 'success' | 'warning' | 'danger';

export function MessageStrip({
  tone = 'info',
  title,
  children,
  action,
  onDismiss,
  dismissLabel = 'Dismiss',
  className,
}: {
  tone?: FioriSemanticTone;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}) {
  const toneStyles: Record<FioriSemanticTone, string> = {
    info: 'border-[var(--info)]/25 bg-[var(--info-surface)] text-foreground',
    success: 'border-[var(--success)]/25 bg-[var(--success-surface)] text-foreground',
    warning: 'border-[var(--warning)]/30 bg-[var(--warning-surface)] text-foreground',
    danger: 'border-[var(--danger)]/30 bg-[var(--danger-surface)] text-foreground',
  };

  const iconColor: Record<FioriSemanticTone, string> = {
    info: 'text-[var(--info)]',
    success: 'text-[var(--success)]',
    warning: 'text-[var(--warning)]',
    danger: 'text-[var(--danger)]',
  };

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? AlertTriangle
        : tone === 'danger'
          ? AlertCircle
          : Info;

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm',
        toneStyles[tone],
        className
      )}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
        <Icon className={cn('h-4 w-4 shrink-0 mt-0.5 sm:mt-0', iconColor[tone])} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          {title ? <span className="font-semibold me-1.5">{title}</span> : null}
          <span className="text-xs sm:text-[13px] text-foreground/90 leading-relaxed">{children}</span>
        </div>
      </div>
      {(action || onDismiss) ? (
        <div className="flex items-center gap-2 shrink-0 no-print">
          {action}
          {onDismiss ? (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={dismissLabel}
              className="rounded-md p-1 text-muted-foreground hover:bg-background/60 hover:text-foreground transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export type ObjectStatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

export function ObjectStatus({
  tone = 'neutral',
  label,
  inverted = false,
  icon,
  className,
}: {
  tone?: ObjectStatusTone;
  label: string;
  inverted?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
}) {
  const inlineClasses: Record<ObjectStatusTone, string> = {
    success: 'text-[var(--success)]',
    warning: 'text-[var(--warning)]',
    danger: 'text-[var(--danger)]',
    info: 'text-[var(--info)]',
    primary: 'text-primary',
    neutral: 'text-muted-foreground',
  };

  const surfaceClasses: Record<ObjectStatusTone, string> = {
    success: 'text-[var(--success)] bg-[var(--success-surface)] border-[var(--success)]/20',
    warning: 'text-[var(--warning)] bg-[var(--warning-surface)] border-[var(--warning)]/25',
    danger: 'text-[var(--danger)] bg-[var(--danger-surface)] border-[var(--danger)]/25',
    info: 'text-[var(--info)] bg-[var(--info-surface)] border-[var(--info)]/20',
    primary: 'text-primary bg-accent border-primary/20',
    neutral: 'text-muted-foreground bg-muted border-border',
  };

  const DefaultIcon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? Clock
        : tone === 'danger'
          ? AlertCircle
          : Info;
  const Icon = icon ?? DefaultIcon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap',
        inverted
          ? cn('rounded-md border px-2 py-0.5', surfaceClasses[tone])
          : inlineClasses[tone],
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ObjectNumber({
  value,
  unit,
  tone = 'default',
  size = 'md',
  className,
}: {
  value: string | number;
  unit?: string;
  tone?: 'default' | ObjectStatusTone;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const toneClasses: Record<string, string> = {
    default: 'text-foreground',
    success: 'text-[var(--success)]',
    warning: 'text-[var(--warning)]',
    danger: 'text-[var(--danger)]',
    info: 'text-[var(--info)]',
    primary: 'text-primary',
    neutral: 'text-muted-foreground',
  };
  const sizeClasses: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
    sm: 'text-xs font-medium',
    md: 'text-sm font-semibold',
    lg: 'text-lg font-semibold tracking-[-0.015em]',
    xl: 'text-2xl font-semibold tracking-[-0.025em]',
  };

  return (
    <span
      dir="ltr"
      className={cn(
        'inline-flex items-baseline gap-1 tabular-nums whitespace-nowrap',
        sizeClasses[size],
        toneClasses[tone] ?? toneClasses.default,
        className
      )}
    >
      <span>{value}</span>
      {unit ? <span className="text-[0.72em] font-medium text-muted-foreground">{unit}</span> : null}
    </span>
  );
}

export interface FacetItemData {
  key: string;
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: 'default' | ObjectStatusTone;
}

export function FacetGrid({
  items,
  columns = 4,
  variant = 'strip',
  className,
}: {
  items: FacetItemData[];
  columns?: 2 | 3 | 4 | 5 | 6;
  variant?: 'strip' | 'inline';
  className?: string;
}) {
  const colClass: Record<2 | 3 | 4 | 5 | 6, string> = {
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-3',
    4: 'grid-cols-2 md:grid-cols-4',
    5: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-5',
    6: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-6',
  };
  const toneClass: Record<string, string> = {
    default: 'text-foreground',
    success: 'text-[var(--success)]',
    warning: 'text-[var(--warning)]',
    danger: 'text-[var(--danger)]',
    info: 'text-[var(--info)]',
    primary: 'text-primary',
    neutral: 'text-muted-foreground',
  };

  return (
    <div
      className={cn(
        'grid divide-y sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse divide-border/80',
        variant === 'strip' && 'rounded-xl border border-border bg-card shadow-[var(--shadow-surface)] overflow-hidden',
        variant === 'inline' && 'border-t border-border/80 bg-[var(--surface-subtle)]/55',
        colClass[columns],
        className
      )}
    >
      {items.map((item) => (
        <div key={item.key} className="px-4 py-3 min-w-0 flex flex-col justify-between gap-1">
          <span className="text-[11px] font-medium text-muted-foreground truncate">{item.label}</span>
          <div className={cn('text-sm sm:text-base font-semibold tabular-nums truncate', toneClass[item.tone || 'default'])}>
            {item.value}
          </div>
          {item.hint ? <span className="text-[11px] text-muted-foreground truncate tabular-nums">{item.hint}</span> : null}
        </div>
      ))}
    </div>
  );
}

export interface VariantManagerProps<TFilters extends Record<string, string>> {
  language: 'ar' | 'en';
  scopeKey: string;
  builtInVariants: FilterVariantRecord<TFilters>[];
  activeVariantId: string;
  currentFilters: TFilters;
  onSelectVariant: (variant: FilterVariantRecord<TFilters>) => void;
  onVariantsChange?: (allVariants: FilterVariantRecord<TFilters>[]) => void;
  className?: string;
}

export function VariantManager<TFilters extends Record<string, string>>(
  props: VariantManagerProps<TFilters>
) {
  return <VariantManagerInner key={props.scopeKey} {...props} />;
}

function VariantManagerInner<TFilters extends Record<string, string>>({
  language,
  scopeKey,
  builtInVariants,
  activeVariantId,
  currentFilters,
  onSelectVariant,
  onVariantsChange,
  className,
}: VariantManagerProps<TFilters>) {
  const isAr = language === 'ar';
  const [customVariants, setCustomVariants] = React.useState<FilterVariantRecord<TFilters>[]>(() =>
    typeof window !== 'undefined' ? loadStoredVariants<TFilters>(window.localStorage, scopeKey) : []
  );
  const [newName, setNewName] = React.useState('');
  const [open, setOpen] = React.useState(false);

  const allVariants = React.useMemo(
    () => mergeBuiltInAndCustomVariants(builtInVariants, customVariants),
    [builtInVariants, customVariants]
  );

  React.useEffect(() => {
    onVariantsChange?.(allVariants);
  }, [allVariants, onVariantsChange]);

  const activeVariant =
    allVariants.find((v) => v.id === activeVariantId) ?? allVariants[0] ?? builtInVariants[0];

  const isDirty = React.useMemo(() => {
    if (!activeVariant) return false;
    const keys = new Set([...Object.keys(currentFilters), ...Object.keys(activeVariant.filters)]);
    for (const k of keys) {
      if ((currentFilters[k] ?? '') !== (activeVariant.filters[k] ?? '')) return true;
    }
    return false;
  }, [activeVariant, currentFilters]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeVariantName(newName);
    if (!clean || typeof window === 'undefined') return;
    const saved = persistCustomVariant<TFilters>(window.localStorage, scopeKey, clean, currentFilters);
    if (!saved) return;
    setCustomVariants((prev) => [...prev, saved]);
    setNewName('');
    onSelectVariant(saved);
    setOpen(false);
  };

  const handleDelete = (variantId: string) => {
    if (typeof window === 'undefined') return;
    removeStoredVariant(window.localStorage, scopeKey, variantId);
    setCustomVariants((prev) => prev.filter((v) => v.id !== variantId));
    if (activeVariantId === variantId && builtInVariants[0]) {
      onSelectVariant(builtInVariants[0]);
    }
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          data-testid={`variant-trigger-${scopeKey}`}
          className={cn(
            'inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 h-8 text-xs font-semibold text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer',
            className
          )}
        >
          <Bookmark className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="truncate max-w-[180px]">{activeVariant?.name || (isAr ? 'العرض القياسي' : 'Standard View')}</span>
          {isDirty ? (
            <span className="text-[11px] font-mono text-primary" title={isAr ? 'تم تعديل الفلاتر' : 'Modified'}>
              *
            </span>
          ) : null}
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          className="z-50 w-72 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-[var(--shadow-floating)] space-y-3"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
            <span className="text-xs font-semibold text-foreground">
              {isAr ? 'طرق العرض المحفوظة (Views)' : 'Saved Filter Views'}
            </span>
            <span className="text-[11px] text-muted-foreground tabular-nums">{allVariants.length}</span>
          </div>
          <div className="max-h-52 overflow-y-auto space-y-1">
            {allVariants.map((variant) => {
              const selected = variant.id === activeVariant?.id;
              return (
                <div
                  key={variant.id}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs transition-colors',
                    selected ? 'bg-accent text-accent-foreground font-semibold' : 'hover:bg-muted/60 text-foreground'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectVariant(variant);
                      setOpen(false);
                    }}
                    className="flex items-center gap-2 min-w-0 flex-1 text-start cursor-pointer"
                  >
                    <Check className={cn('h-3.5 w-3.5 shrink-0', selected ? 'opacity-100 text-primary' : 'opacity-0')} />
                    <span className="truncate">{variant.name}</span>
                  </button>
                  {!variant.isBuiltIn ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(variant.id)}
                      aria-label={isAr ? `حذف ${variant.name}` : `Delete ${variant.name}`}
                      className="rounded p-1 text-muted-foreground hover:text-destructive hover:bg-background/60 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
          <form onSubmit={handleSave} className="border-t border-border pt-2.5 space-y-2">
            <label className="block text-[11px] font-medium text-muted-foreground">
              {isAr ? 'حفظ التصفية الحالية كطريقة عرض' : 'Save current filters as view'}
            </label>
            <div className="flex items-center gap-1.5">
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={isAr ? 'مثال: جاهز للقيد' : 'e.g. Ready to Enroll'}
                className="h-8 text-xs flex-1"
              />
              <Button type="submit" size="sm" className="h-8 px-2.5" disabled={!sanitizeVariantName(newName)}>
                <Plus className="h-3.5 w-3.5" />
                <span>{isAr ? 'حفظ' : 'Save'}</span>
              </Button>
            </div>
          </form>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export function FilterBar({
  language,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  activeFilterCount = 0,
  onResetFilters,
  density,
  onDensityToggle,
  variantManager,
  actions,
  children,
  defaultExpanded = true,
  className,
}: {
  language: 'ar' | 'en';
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  activeFilterCount?: number;
  onResetFilters?: () => void;
  density?: 'compact' | 'comfortable';
  onDensityToggle?: () => void;
  variantManager?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  defaultExpanded?: boolean;
  className?: string;
}) {
  const isAr = language === 'ar';
  const [expanded, setExpanded] = React.useState(defaultExpanded);

  return (
    <section
      aria-label={isAr ? 'شريط التصفية وطرق العرض' : 'Filter & View Bar'}
      className={cn(
        'rounded-xl border border-border bg-card shadow-[var(--shadow-surface)] px-4 py-3 space-y-3 no-print',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {variantManager}
          {children ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 text-xs"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>{expanded ? (isAr ? 'إخفاء الفلاتر' : 'Hide Filters') : isAr ? 'إظهار الفلاتر' : 'Show Filters'}</span>
              {activeFilterCount > 0 ? (
                <span dir="ltr" className="ms-1 font-mono text-[11px] font-semibold text-primary tabular-nums">
                  ({activeFilterCount})
                </span>
              ) : null}
              {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </Button>
          ) : null}
          {activeFilterCount > 0 && onResetFilters ? (
            <Button type="button" variant="ghost" size="sm" className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground" onClick={onResetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isAr ? 'إعادة الضبط' : 'Reset'}</span>
            </Button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onDensityToggle ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs"
              onClick={onDensityToggle}
              aria-label={isAr ? 'تبديل الكثافة' : 'Toggle Density'}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>
                {density === 'compact'
                  ? isAr ? 'مضغوط' : 'Compact'
                  : isAr ? 'مريح' : 'Cozy'}
              </span>
            </Button>
          ) : null}
          {actions}
        </div>
      </div>

      {expanded && (onSearchChange || children) ? (
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-border/70">
          {onSearchChange ? (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder || (isAr ? 'ابحث...' : 'Search...')}
                aria-label={searchPlaceholder || (isAr ? 'بحث' : 'Search')}
                className="h-8 ps-8 pe-8 text-xs"
              />
              {searchValue ? (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                  className="absolute top-1/2 -translate-y-1/2 end-1.5 rounded p-1 text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              ) : null}
            </div>
          ) : null}
          {children}
        </div>
      ) : null}
    </section>
  );
}

export type IllustratedVariant = 'empty' | 'search' | 'success' | 'access' | 'error';

export function IllustratedMessage({
  variant = 'empty',
  title,
  description,
  action,
  className,
}: {
  variant?: IllustratedVariant;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  const Icon =
    variant === 'search'
      ? SearchX
      : variant === 'success'
        ? CheckCircle2
        : variant === 'access'
          ? ShieldAlert
          : variant === 'error'
            ? AlertTriangle
            : FolderOpen;

  const badgeStyles: Record<IllustratedVariant, string> = {
    empty: 'border-border bg-[var(--surface-subtle)] text-muted-foreground',
    search: 'border-border bg-[var(--info-surface)] text-[var(--info)]',
    success: 'border-[var(--success)]/25 bg-[var(--success-surface)] text-[var(--success)]',
    access: 'border-[var(--warning)]/25 bg-[var(--warning-surface)] text-[var(--warning)]',
    error: 'border-[var(--danger)]/25 bg-[var(--danger-surface)] text-[var(--danger)]',
  };

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center',
        className
      )}
    >
      <div className="relative mb-4 flex items-center justify-center">
        <div
          className={cn(
            'flex h-14 w-14 items-center justify-center rounded-xl border shadow-[var(--shadow-surface)]',
            badgeStyles[variant]
          )}
        >
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="absolute -bottom-1 -end-1 flex h-6 w-6 items-center justify-center rounded-md border border-border bg-card text-muted-foreground shadow-xs">
          <Layers className="h-3 w-3" aria-hidden="true" />
        </div>
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {description ? (
        <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground max-w-md leading-relaxed">{description}</p>
      ) : null}
      {action ? <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function FooterActionBar({
  summary,
  actions,
  className,
}: {
  summary?: React.ReactNode;
  actions: React.ReactNode;
  className?: string;
}) {
  return (
    <footer
      className={cn(
        'sticky bottom-16 md:bottom-2 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/95 backdrop-blur-md px-5 py-3 shadow-[var(--shadow-floating)] no-print',
        className
      )}
    >
      <div className="text-xs font-medium text-muted-foreground min-w-0">{summary}</div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
    </footer>
  );
}
