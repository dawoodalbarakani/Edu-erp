'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as SeparatorPrimitive from '@radix-ui/react-separator';
import * as DirectionPrimitive from '@radix-ui/react-direction';
import { cva, type VariantProps } from 'class-variance-authority';
import { CheckCircle2, AlertCircle, Clock, Info, X } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { cn } from '../utils';
import { resolveTabTransitionByValues, type TabSlideOffset } from '../tab-motion';

export const DirectionProvider = DirectionPrimitive.DirectionProvider;

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[background-color,border-color,color,opacity,transform] duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 cursor-pointer shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(15,23,42,0.12)] hover:opacity-92',
        secondary: 'bg-secondary text-secondary-foreground border border-border hover:bg-muted/80',
        outline: 'border border-border bg-card text-foreground shadow-[var(--shadow-surface)] hover:bg-muted/70 hover:border-input',
        ghost: 'text-foreground/80 hover:text-foreground hover:bg-muted/80',
        destructive: 'bg-destructive text-destructive-foreground shadow-[0_1px_2px_rgba(15,23,42,0.12)] hover:opacity-92',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 px-3 text-xs',
        lg: 'h-10 px-5',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
);
Button.displayName = 'Button';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'flex h-9 w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[84px] w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'flex h-9 w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
NativeSelect.displayName = 'NativeSelect';

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('block text-start text-xs font-medium text-foreground mb-1.5', className)} {...props} />;
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-xl border border-border bg-card text-card-foreground shadow-[var(--shadow-surface)]', className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col gap-1 px-6 py-4 border-b border-border/80', className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('text-sm font-semibold text-foreground tracking-[-0.01em]', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-6', className)} {...props} />;
}

export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral' | 'primary';

export function StatusText({ tone = 'neutral', label, className }: { tone?: StatusTone; label: string; className?: string }) {
  const toneClass: Record<StatusTone, string> = {
    success: 'text-[var(--success)]',
    warning: 'text-[var(--warning)]',
    danger: 'text-[var(--danger)]',
    primary: 'text-primary',
    neutral: 'text-muted-foreground',
  };
  const Icon =
    tone === 'success' ? CheckCircle2 : tone === 'warning' ? Clock : tone === 'danger' ? AlertCircle : Info;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-start text-xs font-medium', toneClass[tone], className)}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  children,
  title,
  description,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { title: string; description?: string }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[1px]" />
      <DialogPrimitive.Content
        className={cn(
          'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-xl max-h-[88vh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-card text-card-foreground shadow-xl focus:outline-none',
          className
        )}
        {...props}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border/80 px-6 py-4">
          <div className="min-w-0">
            <DialogPrimitive.Title className="text-base font-semibold tracking-[-0.01em] text-foreground">{title}</DialogPrimitive.Title>
            {description ? <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">{description}</DialogPrimitive.Description> : null}
          </div>
          <DialogPrimitive.Close className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer" aria-label="Close">
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>
        </div>
        <div className="p-6">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  destructive = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void | Promise<void> | null | undefined;
  destructive?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description} className="max-w-md">
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>{cancelLabel}</Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={() => {
              void onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  side = 'end',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  side?: 'start' | 'end';
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/45" />
        <DialogPrimitive.Content
          className={cn(
            'fixed inset-y-0 z-50 flex w-full max-w-2xl flex-col bg-card text-card-foreground border-border shadow-xl focus:outline-none',
            side === 'end' ? 'end-0 border-s' : 'start-0 border-e'
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-base font-semibold text-foreground truncate">{title}</DialogPrimitive.Title>
              {description ? <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">{description}</DialogPrimitive.Description> : null}
            </div>
            <DialogPrimitive.Close className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer" aria-label="Close">
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto p-6">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

interface TabsMotionContextValue {
  activeValue: string;
  indicatorGroupId: string;
  slideOffset: TabSlideOffset;
  switchCount: number;
  setTabOrder: (values: string[]) => void;
}

const DEFAULT_TAB_OFFSET: TabSlideOffset = {
  initialX: 0,
  initialY: 6,
  direction: 'neutral',
};

const TabsMotionContext = React.createContext<TabsMotionContextValue>({
  activeValue: '',
  indicatorGroupId: 'tabs-indicator-default',
  slideOffset: DEFAULT_TAB_OFFSET,
  switchCount: 0,
  setTabOrder: () => {},
});

export function Tabs({
  value,
  defaultValue,
  onValueChange,
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Root>) {
  const dir = DirectionPrimitive.useDirection(props.dir);
  const indicatorGroupId = `tabs-indicator-${React.useId()}`;
  const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue ?? '');
  const activeValue = value !== undefined ? value : uncontrolledValue;
  const tabOrderRef = React.useRef<string[]>([]);
  const [motionState, setMotionState] = React.useState<{
    slideOffset: TabSlideOffset;
    switchCount: number;
  }>({
    slideOffset: DEFAULT_TAB_OFFSET,
    switchCount: 0,
  });

  const setTabOrder = React.useCallback((values: string[]) => {
    tabOrderRef.current = values;
  }, []);

  const handleValueChange = React.useCallback(
    (nextValue: string) => {
      const nextOffset = resolveTabTransitionByValues(
        tabOrderRef.current,
        activeValue,
        nextValue,
        dir === 'rtl',
        16
      );
      setMotionState((prev) => ({
        slideOffset: nextOffset,
        switchCount: prev.switchCount + 1,
      }));
      if (value === undefined) {
        setUncontrolledValue(nextValue);
      }
      onValueChange?.(nextValue);
    },
    [activeValue, dir, onValueChange, value]
  );

  const ctx = React.useMemo<TabsMotionContextValue>(
    () => ({
      activeValue,
      indicatorGroupId,
      slideOffset: motionState.slideOffset,
      switchCount: motionState.switchCount,
      setTabOrder,
    }),
    [activeValue, indicatorGroupId, motionState.slideOffset, motionState.switchCount, setTabOrder]
  );

  return (
    <MotionConfig reducedMotion="user">
      <TabsMotionContext.Provider value={ctx}>
        <TabsPrimitive.Root
          value={value}
          defaultValue={defaultValue}
          onValueChange={handleValueChange}
          {...props}
        >
          {children}
        </TabsPrimitive.Root>
      </TabsMotionContext.Provider>
    </MotionConfig>
  );
}

export function TabsList({ className, children, ...props }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  const { setTabOrder } = React.useContext(TabsMotionContext);

  const tabValues = React.useMemo(() => {
    const ordered: string[] = [];
    React.Children.forEach(children, (child) => {
      if (React.isValidElement<{ value?: unknown }>(child) && typeof child.props?.value === 'string') {
        ordered.push(child.props.value);
      }
    });
    return ordered;
  }, [children]);

  React.useEffect(() => {
    setTabOrder(tabValues);
  }, [setTabOrder, tabValues]);

  return (
    <TabsPrimitive.List
      className={cn(
        'flex flex-nowrap items-center gap-4 sm:gap-5 overflow-x-auto border-b border-border w-full',
        className
      )}
      {...props}
    >
      {children}
    </TabsPrimitive.List>
  );
}

export function TabsTrigger({
  className,
  children,
  value,
  ...props
}: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  const { activeValue, indicatorGroupId } = React.useContext(TabsMotionContext);
  const isActive = activeValue === value;

  return (
    <TabsPrimitive.Trigger
      value={value}
      className={cn(
        'relative -mb-px px-1 py-2.5 text-sm font-medium text-muted-foreground border-b-2 border-transparent transition-colors duration-150 hover:text-foreground data-[state=active]:text-foreground data-[state=active]:font-semibold whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1',
        className
      )}
      {...props}
    >
      <span>{children}</span>
      {isActive ? (
        <motion.div
          aria-hidden="true"
          layoutId={indicatorGroupId}
          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
          className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-primary"
        />
      ) : null}
    </TabsPrimitive.Trigger>
  );
}

export function TabsContent({
  className,
  children,
  value,
  ...props
}: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>) {
  const { slideOffset, switchCount } = React.useContext(TabsMotionContext);

  return (
    <TabsPrimitive.Content value={value} className="focus:outline-none" {...props}>
      <motion.div
        key={`${value}-${switchCount}`}
        data-slot="tabs-motion-panel"
        data-motion-direction={slideOffset.direction}
        className={cn('pt-5', className)}
        initial={
          switchCount > 0
            ? { opacity: 0, x: slideOffset.initialX, y: slideOffset.initialY }
            : false
        }
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </TabsPrimitive.Content>
  );
}

export function Switch({ className, ...props }: React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-input transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring data-[state=checked]:bg-primary',
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block h-4 w-4 rounded-full bg-white shadow transition-transform ltr:data-[state=checked]:translate-x-4 rtl:data-[state=checked]:-translate-x-4 translate-x-0.5 rtl:-translate-x-0.5" />
    </SwitchPrimitive.Root>
  );
}

export function Separator({ className, orientation = 'horizontal', ...props }: React.ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root>) {
  return (
    <SeparatorPrimitive.Root
      orientation={orientation}
      className={cn('shrink-0 bg-border', orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px', className)}
      {...props}
    />
  );
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  description?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  description,
  breadcrumbs,
  actions,
  meta,
}: PageHeaderProps) {
  const supportingText = description ?? subtitle;
  return (
    <header className="mb-6 flex flex-col gap-3 border-b border-border/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 flex-1">
        {breadcrumbs?.length ? (
          <nav aria-label="Breadcrumb" className="mb-2 min-w-0">
            <ol className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {breadcrumbs.map((crumb, index) => (
                <li key={`${crumb.label}-${index}`} className="inline-flex min-w-0 items-center gap-2">
                  {index > 0 ? <span aria-hidden="true">/</span> : null}
                  {crumb.href ? (
                    <a href={crumb.href} className="truncate underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
                      {crumb.label}
                    </a>
                  ) : (
                    <span aria-current={index === breadcrumbs.length - 1 ? 'page' : undefined} className="truncate">
                      {crumb.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <h1 className="text-start text-[22px] font-semibold tracking-[-0.02em] text-foreground [text-wrap:balance] sm:text-2xl">{title}</h1>
        {supportingText ? <p className="mt-1.5 max-w-2xl text-start text-sm leading-relaxed text-muted-foreground">{supportingText}</p> : null}
        {meta ? <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{meta}</div> : null}
      </div>
      {actions ? <div className="no-print flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  message,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }> | React.ReactNode;
  title?: string;
  description?: string;
  /** @deprecated Use description. Kept for existing consumers. */
  message?: string;
  action?: React.ReactNode;
}) {
  const IconElement = typeof Icon === 'function' ? <Icon className="h-5 w-5" /> : Icon;
  const body = description ?? message;
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
      {IconElement ? (
        <div aria-hidden="true" className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground">
          {IconElement}
        </div>
      ) : null}
      {title ? <h2 className="text-sm font-semibold text-foreground">{title}</h2> : null}
      {body ? <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function KpiTile({
  label,
  value,
  meta,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string;
  meta?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}) {
  const toneColor =
    tone === 'success' ? 'text-[var(--success)]' : tone === 'warning' ? 'text-[var(--warning)]' : tone === 'danger' ? 'text-[var(--danger)]' : 'text-foreground';
  return (
    <div className="rounded-xl border border-border bg-card shadow-[var(--shadow-surface)] p-5 flex flex-col justify-between gap-3 transition-colors hover:border-input">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 text-muted-foreground/80 shrink-0" />
      </div>
      <div className="flex flex-col gap-1">
        <span className={cn('text-[26px] leading-tight font-semibold tracking-[-0.025em] tabular-nums', toneColor)}>{value}</span>
        {meta ? <span className="text-xs text-muted-foreground tabular-nums">{meta}</span> : null}
      </div>
    </div>
  );
}
