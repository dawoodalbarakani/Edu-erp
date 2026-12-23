'use client';

import * as React from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Command } from 'cmdk';
import { AlertCircle, Check, ChevronsUpDown, LoaderCircle, Search, X } from 'lucide-react';
import { cn } from '../utils';

export interface LovOption {
  id: string;
  label: string;
  description?: string;
  keywords?: string[];
  disabled?: boolean;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface LovFieldProps {
  value: string | null;
  selectedLabel?: string;
  options?: LovOption[];
  onValueChange: (option: LovOption | null) => void;
  onSearch?: (query: string, signal: AbortSignal) => Promise<LovOption[]>;
  label: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  loadingMessage?: string;
  errorMessage?: string;
  clearable?: boolean;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  description?: string;
  dir?: 'ltr' | 'rtl';
  className?: string;
  name?: string;
}

/** Reusable ERP reference field. IDs are values; labels are presentation only. */
export function LovField({
  value, selectedLabel, options = [], onValueChange, onSearch, label,
  placeholder = 'Select a value…', searchPlaceholder = 'Search…',
  emptyMessage = 'No results found.', loadingMessage = 'Searching…',
  errorMessage = 'Unable to load values.', clearable = false, disabled = false,
  required = false, invalid = false, description, dir, className, name,
}: LovFieldProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [remoteOptions, setRemoteOptions] = React.useState<LovOption[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const requestId = React.useRef(0);
  const generatedId = React.useId();
  const triggerId = 'lov-trigger-' + generatedId;
  const descriptionId = description ? 'lov-description-' + generatedId : undefined;

  React.useEffect(() => {
    if (!open || !onSearch) return;
    const controller = new AbortController();
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      void onSearch(query.trim(), controller.signal)
        .then((results) => {
          if (!controller.signal.aborted && requestId.current === currentRequest) setRemoteOptions(results);
        })
        .catch((cause: unknown) => {
          if (!controller.signal.aborted && requestId.current === currentRequest) {
            setError(cause instanceof Error ? cause.message : errorMessage);
            setRemoteOptions([]);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted && requestId.current === currentRequest) setLoading(false);
        });
    }, 160);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, onSearch, errorMessage]);

  const visibleOptions = React.useMemo(() => {
    if (onSearch) return remoteOptions;
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return options;
    return options.filter((option) =>
      [option.label, option.id, ...(option.keywords ?? [])].join(' ').toLocaleLowerCase().includes(normalizedQuery)
    );
  }, [onSearch, options, query, remoteOptions]);

  const currentOption = options.find((option) => option.id === value)
    ?? remoteOptions.find((option) => option.id === value);
  const displayValue = selectedLabel ?? currentOption?.label;

  const selectOption = (option: LovOption) => {
    if (option.disabled) return;
    onValueChange(option);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className={cn('w-full min-w-0', className)} dir={dir}>
      <label htmlFor={triggerId} className="mb-1.5 block text-xs font-medium text-foreground">
        {label}
        {required ? <span aria-hidden="true" className="ms-1 text-destructive">*</span> : null}
      </label>
      <Popover.Root open={open} onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setQuery('');
      }}>
        <Popover.Trigger asChild>
          <button
            id={triggerId}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-controls={triggerId + '-listbox'}
            aria-required={required}
            aria-invalid={invalid || undefined}
            aria-describedby={descriptionId}
            disabled={disabled}
            className={cn(
              'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 text-start text-sm text-foreground shadow-[var(--shadow-surface)] transition-colors',
              'hover:border-ring/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
              'disabled:cursor-not-allowed disabled:opacity-50',
              invalid && 'border-destructive focus-visible:ring-destructive'
            )}
          >
            <span className={cn('min-w-0 flex-1 truncate', !displayValue && 'text-muted-foreground')}>
              {displayValue || placeholder}
            </span>
            <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
              {clearable && value ? (
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label="Clear selection"
                  className="rounded p-0.5 hover:bg-muted hover:text-foreground"
                  onClick={(event) => {
                    event.stopPropagation();
                    onValueChange(null);
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </span>
              ) : null}
              <ChevronsUpDown aria-hidden="true" className="h-4 w-4" />
            </span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            dir={dir}
            className="z-[80] w-[var(--radix-popover-trigger-width)] min-w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-border bg-popover p-0 text-popover-foreground shadow-lg"
            onOpenAutoFocus={(event) => event.preventDefault()}
          >
            <Command shouldFilter={!onSearch} loop>
              <div className="flex items-center border-b border-border px-3">
                <Search aria-hidden="true" className="me-2 h-4 w-4 shrink-0 text-muted-foreground" />
                <Command.Input
                  autoFocus
                  value={query}
                  onValueChange={setQuery}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                {loading ? <LoaderCircle aria-label={loadingMessage} className="ms-2 h-4 w-4 animate-spin text-muted-foreground" /> : null}
              </div>
              <Command.List id={triggerId + '-listbox'} className="max-h-64 overflow-y-auto p-1">
                {error ? (
                  <div role="alert" className="flex items-center gap-2 px-3 py-4 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                ) : loading && visibleOptions.length === 0 ? (
                  <div role="status" className="px-3 py-4 text-center text-sm text-muted-foreground">{loadingMessage}</div>
                ) : (
                  <>
                    <Command.Empty className="px-3 py-4 text-center text-sm text-muted-foreground">{emptyMessage}</Command.Empty>
                    <Command.Group>
                      {visibleOptions.map((option) => (
                        <Command.Item
                          key={option.id}
                          value={option.id}
                          keywords={[option.label, ...(option.keywords ?? [])]}
                          disabled={option.disabled}
                          onSelect={() => selectOption(option)}
                          className={cn(
                            'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none',
                            'aria-selected:bg-accent aria-selected:text-accent-foreground',
                            'data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-40'
                          )}
                        >
                          <Check className={cn('h-4 w-4 shrink-0', value === option.id ? 'opacity-100 text-primary' : 'opacity-0')} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate">{option.label}</span>
                            {option.description ? <span className="block truncate text-xs text-muted-foreground">{option.description}</span> : null}
                          </span>
                          {value === option.id ? <span className="sr-only">Selected</span> : null}
                        </Command.Item>
                      ))}
                    </Command.Group>
                  </>
                )}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {description ? <p id={descriptionId} className="mt-1 text-xs text-muted-foreground">{description}</p> : null}
      {name ? <input type="hidden" name={name} value={value ?? ''} /> : null}
    </div>
  );
}
