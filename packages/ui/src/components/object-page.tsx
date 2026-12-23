'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  FileEdit,
  Info,
  Layers,
  ListTree,
  Mail,
  Menu,
  MessageSquareText,
  Pencil,
  Phone,
  Pin,
  PinOff,
  RotateCcw,
  Save,
  Star,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { cn } from '../utils';
import { resolveTabTransitionByValues, type TabSlideOffset } from '../tab-motion';
import {
  type ObjectMessageItem,
  type ObjectMessageSeverity,
  type ObjectPageEditMode,
  type ObjectPageNavigationMode,
  resolveActiveSectionOnScroll,
  resolveMobileNavSummary,
  resolveObjectPageChrome,
  summarizeObjectMessages,
  toggleDrawerSubsectionGroup,
} from '../object-page-state';
import { ObjectNumber, ObjectStatus, type ObjectStatusTone } from './fiori-elements';
import { Button, Input, NativeSelect, Switch } from './primitives';
import type { BreadcrumbCrumb } from './floorplans';

export type ObjectHeaderFacetItem =
  | {
      id: string;
      kind: 'datapoint';
      label: string;
      value: string | number;
      unit?: string;
      delta?: string;
      deltaDirection?: 'up' | 'down';
      tone?: 'default' | ObjectStatusTone;
      hint?: string;
    }
  | {
      id: string;
      kind: 'progress';
      label: string;
      value: number;
      target: number;
      unit?: string;
      tone?: 'primary' | 'success' | 'warning' | 'danger';
      hint?: string;
    }
  | {
      id: string;
      kind: 'rating';
      label: string;
      score: number;
      maxScore?: number;
      countLabel?: string;
      hint?: string;
    }
  | {
      id: string;
      kind: 'form';
      label: string;
      entries: Array<{ label: string; value: React.ReactNode; ltr?: boolean }>;
    }
  | {
      id: string;
      kind: 'contact';
      label: string;
      name: string;
      role: string;
      initials?: string;
      email?: string;
      phone?: string;
    }
  | {
      id: string;
      kind: 'custom';
      label: string;
      content: React.ReactNode;
      hint?: string;
    };

export function ObjectHeaderFacet({
  facet,
  compact = false,
  className,
}: {
  facet: ObjectHeaderFacetItem;
  compact?: boolean;
  className?: string;
}) {
  if (facet.kind === 'datapoint') {
    const TrendIcon = facet.deltaDirection === 'down' ? TrendingDown : TrendingUp;
    const trendTone =
      facet.deltaDirection === 'down'
        ? 'text-[var(--danger)]'
        : 'text-[var(--success)]';
    return (
      <div className={cn('min-w-0 flex flex-col justify-between gap-1.5', compact ? 'px-3 py-2.5' : 'px-4 py-3.5', className)}>
        <span className="text-[11px] font-medium text-muted-foreground truncate">{facet.label}</span>
        <div className="flex flex-wrap items-baseline gap-2">
          <ObjectNumber
            value={facet.value}
            unit={facet.unit}
            tone={facet.tone || 'default'}
            size={compact ? 'md' : 'lg'}
          />
          {facet.delta ? (
            <span dir="ltr" className={cn('inline-flex items-center gap-1 text-[11px] font-medium tabular-nums', trendTone)}>
              <TrendIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{facet.delta}</span>
            </span>
          ) : null}
        </div>
        {facet.hint ? <span className="text-[11px] text-muted-foreground truncate tabular-nums">{facet.hint}</span> : null}
      </div>
    );
  }

  if (facet.kind === 'progress') {
    const pct = facet.target > 0 ? Math.max(0, Math.min(100, Math.round((facet.value / facet.target) * 100))) : 0;
    const barClass: Record<'primary' | 'success' | 'warning' | 'danger', string> = {
      primary: 'bg-primary',
      success: 'bg-[var(--success)]',
      warning: 'bg-[var(--warning)]',
      danger: 'bg-[var(--danger)]',
    };
    return (
      <div className={cn('min-w-0 flex flex-col justify-between gap-1.5', compact ? 'px-3 py-2.5' : 'px-4 py-3.5', className)}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-muted-foreground truncate">{facet.label}</span>
          <span dir="ltr" className="text-[11px] font-semibold text-foreground tabular-nums shrink-0">{pct}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={facet.label}
          className="h-2 w-full overflow-hidden rounded-sm bg-muted"
        >
          <div className={cn('h-full transition-all duration-200', barClass[facet.tone || 'primary'])} style={{ width: `${pct}%` }} />
        </div>
        <span className="text-[11px] text-muted-foreground truncate tabular-nums text-start">
          <span dir="ltr" className="inline-block">
            {facet.value.toLocaleString('en-US')} / {facet.target.toLocaleString('en-US')}
            {facet.unit ? ` ${facet.unit}` : ''}
          </span>
          {facet.hint ? ` · ${facet.hint}` : ''}
        </span>
      </div>
    );
  }

  if (facet.kind === 'rating') {
    const max = facet.maxScore || 5;
    const clamped = Math.max(0, Math.min(max, facet.score));
    return (
      <div className={cn('min-w-0 flex flex-col justify-between gap-1.5', compact ? 'px-3 py-2.5' : 'px-4 py-3.5', className)}>
        <span className="text-[11px] font-medium text-muted-foreground truncate">{facet.label}</span>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5" aria-label={`${clamped} of ${max}`}>
            {Array.from({ length: max }).map((_, idx) => {
              const filled = idx + 1 <= Math.round(clamped);
              return (
                <Star
                  key={idx}
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    filled ? 'fill-[var(--warning)] text-[var(--warning)]' : 'text-border'
                  )}
                  aria-hidden="true"
                />
              );
            })}
          </div>
          <span dir="ltr" className="text-xs font-semibold text-foreground tabular-nums">
            {clamped.toFixed(1)}/{max}
          </span>
        </div>
        {facet.countLabel || facet.hint ? (
          <span className="text-[11px] text-muted-foreground truncate tabular-nums">
            {[facet.countLabel, facet.hint].filter(Boolean).join(' · ')}
          </span>
        ) : null}
      </div>
    );
  }

  if (facet.kind === 'form') {
    return (
      <div className={cn('min-w-0 flex flex-col justify-between gap-1.5', compact ? 'px-3 py-2.5' : 'px-4 py-3.5', className)}>
        <span className="text-[11px] font-medium text-muted-foreground truncate">{facet.label}</span>
        <dl className="space-y-1">
          {facet.entries.slice(0, 3).map((entry, idx) => (
            <div key={idx} className="flex items-baseline justify-between gap-2 text-xs">
              <dt className="text-muted-foreground truncate shrink-0">{entry.label}</dt>
              <dd
                dir={entry.ltr ? 'ltr' : undefined}
                className={cn('font-medium text-foreground truncate tabular-nums', entry.ltr && 'font-mono text-[11px]')}
              >
                {entry.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }

  if (facet.kind === 'contact') {
    const initials =
      facet.initials ||
      facet.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? '')
        .join('');
    return (
      <div className={cn('min-w-0 flex flex-col justify-between gap-1.5', compact ? 'px-3 py-2.5' : 'px-4 py-3.5', className)}>
        <span className="text-[11px] font-medium text-muted-foreground truncate">{facet.label}</span>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-accent text-xs font-semibold text-primary">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-foreground truncate">{facet.name}</div>
            <div className="text-[11px] text-muted-foreground truncate">{facet.role}</div>
          </div>
        </div>
        {(facet.email || facet.phone) ? (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            {facet.phone ? (
              <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
                <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{facet.phone}</span>
              </span>
            ) : null}
            {facet.email ? (
              <span dir="ltr" className="inline-flex items-center gap-1 truncate max-w-[180px]">
                <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{facet.email}</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={cn('min-w-0 flex flex-col justify-between gap-1.5', compact ? 'px-3 py-2.5' : 'px-4 py-3.5', className)}>
      <span className="text-[11px] font-medium text-muted-foreground truncate">{facet.label}</span>
      <div className="text-xs sm:text-sm font-medium text-foreground">{facet.content}</div>
      {facet.hint ? <span className="text-[11px] text-muted-foreground truncate">{facet.hint}</span> : null}
    </div>
  );
}

export function ObjectHeaderFacetStrip({
  facets,
  isEditing = false,
  className,
}: {
  facets: ObjectHeaderFacetItem[];
  isEditing?: boolean;
  className?: string;
}) {
  if (facets.length === 0) return null;
  const colClass =
    facets.length === 1
      ? 'grid-cols-1'
      : facets.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : facets.length === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : facets.length === 5
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div
      data-slot="object-header-facets"
      className={cn(
        'grid divide-y sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse divide-border/80 border-t border-border/80 bg-[var(--surface-subtle)]/55',
        isEditing && 'opacity-90',
        colClass,
        className
      )}
    >
      {facets.map((facet) => (
        <ObjectHeaderFacet key={facet.id} facet={facet} compact={isEditing} />
      ))}
    </div>
  );
}

export interface ObjectSectionNavDescriptor {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  count?: number | string;
  subsections?: Array<{ id: string; label: string }>;
}

export function ObjectPageAnchorBar({
  sections,
  activeSectionId,
  onSelectSection,
  onSelectSubsection,
  mode = 'anchor',
  onModeChange,
  drawerTitle,
  language = 'en',
  className,
}: {
  sections: ObjectSectionNavDescriptor[];
  activeSectionId: string;
  onSelectSection: (sectionId: string) => void;
  onSelectSubsection?: (sectionId: string, subsectionId: string) => void;
  mode?: ObjectPageNavigationMode;
  onModeChange?: (mode: ObjectPageNavigationMode) => void;
  drawerTitle?: string;
  language?: 'ar' | 'en';
  className?: string;
}) {
  const isAr = language === 'ar';
  const indicatorId = `object-anchor-${React.useId()}`;
  const drawerId = `object-anchor-drawer-${React.useId()}`;
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [expandedDrawerSections, setExpandedDrawerSections] = React.useState<string[]>(() =>
    activeSectionId ? [activeSectionId] : []
  );
  const drawerTriggerRef = React.useRef<HTMLButtonElement>(null);
  const wasDrawerOpenRef = React.useRef(false);

  const mobileSummary = React.useMemo(
    () => resolveMobileNavSummary(sections, activeSectionId),
    [sections, activeSectionId]
  );

  React.useEffect(() => {
    if (!drawerOpen) {
      if (wasDrawerOpenRef.current) {
        drawerTriggerRef.current?.focus();
      }
      wasDrawerOpenRef.current = false;
      return;
    }

    wasDrawerOpenRef.current = true;
    const closeButton = document.querySelector<HTMLButtonElement>(`#${CSS.escape(drawerId)} [data-object-drawer-close]`);
    closeButton?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerId, drawerOpen]);

  const ActiveMobileIcon = mobileSummary.activeSection?.icon;
  const resolvedDrawerTitle = drawerTitle || (isAr ? 'أقسام الكائن' : 'Object Sections');

  return (
    <>
      <nav
        aria-label={isAr ? 'شريط تنقل أقسام الكائن' : 'Object Page Section Navigation'}
        data-slot="object-page-anchor-bar"
        data-nav-mode={mode}
        className={cn(
          'sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/95 backdrop-blur-md px-3 sm:px-4 shadow-[var(--shadow-surface)] no-print',
          className
        )}
      >
        <div className="flex md:hidden items-center gap-2 min-w-0 flex-1 py-2">
          <button
            ref={drawerTriggerRef}
            type="button"
            data-testid="object-anchor-mobile-trigger"
            aria-expanded={drawerOpen}
            aria-controls={drawerId}
            aria-label={isAr ? 'فتح قائمة أقسام الكائن' : 'Open section navigation drawer'}
            onClick={() => {
              setExpandedDrawerSections(mobileSummary.activeSection ? [mobileSummary.activeSection.id] : []);
              setDrawerOpen(true);
            }}
            className="inline-flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-border bg-[var(--surface-subtle)]/75 px-2.5 text-xs font-semibold text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
          >
            <Menu className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            {ActiveMobileIcon ? <ActiveMobileIcon className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" /> : null}
            <span className="truncate flex-1 text-start">
              {mobileSummary.activeSection?.label ?? resolvedDrawerTitle}
            </span>
            {mobileSummary.total > 0 ? (
              <span dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums shrink-0">
                {mobileSummary.activeIndex}/{mobileSummary.total}
              </span>
            ) : null}
          </button>
        </div>

        <div
          role={mode === 'icon-tab' ? 'tablist' : undefined}
          className="hidden md:flex flex-nowrap items-center gap-3 sm:gap-5 overflow-x-auto min-w-0 flex-1"
        >
          {sections.map((section) => {
            const active = section.id === activeSectionId;
            const Icon = section.icon;
            const hasSubsections = mode === 'anchor' && Boolean(section.subsections && section.subsections.length > 0 && onSelectSubsection);

            return (
              <div key={section.id} className="relative flex items-center shrink-0">
                <button
                  type="button"
                  role={mode === 'icon-tab' ? 'tab' : undefined}
                  aria-selected={mode === 'icon-tab' ? active : undefined}
                  aria-current={mode === 'anchor' && active ? 'location' : undefined}
                  onClick={() => onSelectSection(section.id)}
                  className={cn(
                    'relative -mb-px inline-flex items-center gap-1.5 border-b-2 border-transparent px-1 py-3 text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                    active ? 'text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground font-medium'
                  )}
                >
                  {Icon ? <Icon className={cn('h-3.5 w-3.5 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" /> : null}
                  <span>{section.label}</span>
                  {section.count !== undefined ? (
                    <span dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums">
                      ({section.count})
                    </span>
                  ) : null}
                  {active ? (
                    <motion.div
                      aria-hidden="true"
                      layoutId={indicatorId}
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-primary"
                    />
                  ) : null}
                </button>

                {hasSubsections ? (
                  <PopoverPrimitive.Root
                    open={openMenuId === section.id}
                    onOpenChange={(next) => setOpenMenuId(next ? section.id : null)}
                  >
                    <PopoverPrimitive.Trigger asChild>
                      <button
                        type="button"
                        aria-label={isAr ? `الأقسام الفرعية لـ ${section.label}` : `Subsections for ${section.label}`}
                        className="ms-0.5 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                      >
                        <ChevronDown className="h-3 w-3" />
                      </button>
                    </PopoverPrimitive.Trigger>
                    <PopoverPrimitive.Portal>
                      <PopoverPrimitive.Content
                        align="start"
                        sideOffset={6}
                        className="z-50 w-56 rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-[var(--shadow-floating)] space-y-0.5"
                      >
                        {section.subsections?.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onSelectSubsection?.(section.id, sub.id);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs text-foreground hover:bg-accent hover:text-accent-foreground transition-colors text-start cursor-pointer"
                          >
                            <span className="truncate">{sub.label}</span>
                            <ChevronRight className="h-3 w-3 text-muted-foreground rtl:rotate-180 shrink-0" />
                          </button>
                        ))}
                      </PopoverPrimitive.Content>
                    </PopoverPrimitive.Portal>
                  </PopoverPrimitive.Root>
                ) : null}
              </div>
            );
          })}
        </div>

        {onModeChange ? (
          <div
            role="group"
            aria-label={isAr ? 'نمط التنقل داخل الكائن' : 'Object Navigation Layout'}
            className="inline-flex items-center rounded-md border border-border bg-[var(--surface-subtle)] p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => onModeChange('anchor')}
              aria-pressed={mode === 'anchor'}
              className={cn(
                'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer',
                mode === 'anchor' ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <ListTree className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'شريط مرساة' : 'Anchor Bar'}</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange('icon-tab')}
              aria-pressed={mode === 'icon-tab'}
              className={cn(
                'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer',
                mode === 'icon-tab' ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'تبويبات الأيقونات' : 'Icon Tabs'}</span>
            </button>
          </div>
        ) : null}
      </nav>

      {typeof document !== 'undefined'
        ? createPortal(
            <MotionConfig reducedMotion="user">
              <AnimatePresence>
                {drawerOpen ? (
                  <div
                    id={drawerId}
                    role="dialog"
                    aria-modal="true"
                    aria-label={resolvedDrawerTitle}
                    dir={isAr ? 'rtl' : 'ltr'}
                    data-slot="object-anchor-mobile-drawer"
                    className="fixed inset-0 z-50 flex md:hidden no-print"
                  >
                    <motion.aside
                      initial={{ x: isAr ? '100%' : '-100%' }}
                      animate={{ x: 0 }}
                      exit={{ x: isAr ? '100%' : '-100%' }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-e border-border bg-card text-card-foreground shadow-[var(--shadow-floating)]"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 shrink-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <ListTree className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                          <span className="text-sm font-semibold text-foreground truncate">{resolvedDrawerTitle}</span>
                          {mobileSummary.total > 0 ? (
                            <span dir="ltr" className="text-xs font-mono text-muted-foreground tabular-nums">
                              ({mobileSummary.total})
                            </span>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          data-object-drawer-close
                          onClick={() => setDrawerOpen(false)}
                          aria-label={isAr ? 'إغلاق قائمة الأقسام' : 'Close section navigation drawer'}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <nav
                        aria-label={resolvedDrawerTitle}
                        className="flex-1 overflow-y-auto p-3 space-y-1.5"
                      >
                        {sections.map((section) => {
                          const active = section.id === activeSectionId;
                          const Icon = section.icon;
                          const hasSubsections = Boolean(section.subsections && section.subsections.length > 0);
                          const subExpanded = expandedDrawerSections.includes(section.id);

                          return (
                            <div key={section.id} className="space-y-1">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  aria-current={active ? 'location' : undefined}
                                  onClick={() => {
                                    setDrawerOpen(false);
                                    onSelectSection(section.id);
                                  }}
                                  className={cn(
                                    'flex flex-1 min-h-[44px] items-center gap-2.5 rounded-md border-s-2 px-3 py-2 text-xs sm:text-sm text-start transition-colors cursor-pointer',
                                    active
                                      ? 'border-primary bg-accent text-accent-foreground font-semibold'
                                      : 'border-transparent text-foreground/85 hover:bg-muted/70 font-medium'
                                  )}
                                >
                                  {Icon ? (
                                    <Icon
                                      className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')}
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                  <span className="truncate flex-1">{section.label}</span>
                                  {section.count !== undefined ? (
                                    <span dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums">
                                      ({section.count})
                                    </span>
                                  ) : null}
                                </button>

                                {hasSubsections ? (
                                  <button
                                    type="button"
                                    aria-expanded={subExpanded}
                                    aria-label={
                                      isAr
                                        ? `تبديل الأقسام الفرعية لـ ${section.label}`
                                        : `Toggle subsections for ${section.label}`
                                    }
                                    onClick={() =>
                                      setExpandedDrawerSections((prev) => toggleDrawerSubsectionGroup(prev, section.id))
                                    }
                                    className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border/70 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer shrink-0"
                                  >
                                    {subExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                                  </button>
                                ) : null}
                              </div>

                              {hasSubsections && subExpanded ? (
                                <div className="ms-5 border-s border-border ps-2.5 space-y-1">
                                  {section.subsections?.map((sub) => (
                                    <button
                                      key={sub.id}
                                      type="button"
                                      onClick={() => {
                                        setDrawerOpen(false);
                                        if (onSelectSubsection) {
                                          onSelectSubsection(section.id, sub.id);
                                        } else {
                                          onSelectSection(section.id);
                                        }
                                      }}
                                      className="flex w-full min-h-[38px] items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors text-start cursor-pointer"
                                    >
                                      <span className="truncate">{sub.label}</span>
                                      <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180 shrink-0" aria-hidden="true" />
                                    </button>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </nav>

                      <div className="border-t border-border bg-[var(--surface-subtle)]/50 px-4 py-3 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{isAr ? 'نمط العرض:' : 'Navigation:'}</span>
                        <span className="font-medium text-foreground">
                          {mode === 'icon-tab'
                            ? isAr ? 'تبويبات الأيقونات' : 'Icon Tabs'
                            : isAr ? 'شريط مرساة' : 'Anchor Bar'}
                        </span>
                      </div>
                    </motion.aside>
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="flex-1 bg-slate-950/45"
                      onClick={() => setDrawerOpen(false)}
                      aria-hidden="true"
                    />
                  </div>
                ) : null}
              </AnimatePresence>
            </MotionConfig>,
            document.body
          )
        : null}
    </>
  );
}

export function ObjectPageSection({
  id,
  title,
  description,
  count,
  status,
  actions,
  collapsible = true,
  defaultOpen = true,
  children,
  className,
}: {
  id: string;
  title: string;
  description?: string;
  count?: number | string;
  status?: React.ReactNode;
  actions?: React.ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <section
      id={id}
      data-object-section={id}
      className={cn(
        'scroll-mt-20 rounded-xl border border-border bg-card shadow-[var(--shadow-surface)] overflow-hidden',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 px-5 py-3.5 bg-[var(--surface-subtle)]/35">
        <div className="flex items-center gap-2.5 min-w-0">
          {collapsible ? (
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              aria-expanded={open}
              aria-label={title}
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-border bg-card text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
            >
              {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          ) : null}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
              {count !== undefined ? (
                <span dir="ltr" className="text-xs font-mono text-muted-foreground tabular-nums">
                  ({count})
                </span>
              ) : null}
              {status}
            </div>
            {description ? <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">{description}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">{actions}</div> : null}
      </div>
      {open ? <div className="p-5 sm:p-6 space-y-6">{children}</div> : null}
    </section>
  );
}

export function ObjectPageSubsection({
  id,
  title,
  description,
  actions,
  columns = 1,
  children,
  className,
}: {
  id: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  columns?: 1 | 2 | 3;
  children: React.ReactNode;
  className?: string;
}) {
  const colClass: Record<1 | 2 | 3, string> = {
    1: 'space-y-4',
    2: 'grid grid-cols-1 lg:grid-cols-2 gap-5',
    3: 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5',
  };

  return (
    <div id={id} data-object-subsection={id} className={cn('scroll-mt-24 space-y-3', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-semibold text-foreground">{title}</h3>
          {description ? <p className="text-xs text-muted-foreground mt-0.5">{description}</p> : null}
        </div>
        {actions ? <div className="flex items-center gap-2 shrink-0 no-print">{actions}</div> : null}
      </div>
      <div className={colClass[columns]}>{children}</div>
    </div>
  );
}

export interface ObjectFieldConfig {
  id: string;
  label: string;
  value: string | number | boolean;
  displayNode?: React.ReactNode;
  editType?: 'text' | 'number' | 'select' | 'switch' | 'readonly';
  options?: Array<{ value: string; label: string }>;
  ltr?: boolean;
  required?: boolean;
  error?: string;
  hint?: string;
  onChange?: (next: string | number | boolean) => void;
}

export function ObjectFieldGrid({
  fields,
  editing = false,
  columns = 2,
  language = 'en',
  className,
}: {
  fields: ObjectFieldConfig[];
  editing?: boolean;
  columns?: 2 | 3 | 4;
  language?: 'ar' | 'en';
  className?: string;
}) {
  const isAr = language === 'ar';
  const colClass: Record<2 | 3 | 4, string> = {
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4',
  };

  return (
    <div className={cn('grid gap-x-6 gap-y-4', colClass[columns], className)}>
      {fields.map((field) => {
        const isEditable = editing && field.editType && field.editType !== 'readonly' && Boolean(field.onChange);
        return (
          <div key={field.id} className="min-w-0 space-y-1">
            <label
              htmlFor={isEditable ? `obj-field-${field.id}` : undefined}
              className="block text-[11px] font-medium text-muted-foreground"
            >
              <span>{field.label}</span>
              {isEditable && field.required ? <span className="text-[var(--danger)] ms-0.5">*</span> : null}
            </label>

            {isEditable ? (
              <div className="space-y-1">
                {field.editType === 'switch' ? (
                  <div className="flex h-9 items-center justify-between rounded-md border border-border bg-[var(--surface-subtle)]/40 px-3">
                    <span className="text-xs text-foreground">
                      {field.value ? (isAr ? 'مفعّل' : 'Enabled') : isAr ? 'معطّل' : 'Disabled'}
                    </span>
                    <Switch
                      id={`obj-field-${field.id}`}
                      checked={Boolean(field.value)}
                      onCheckedChange={(checked) => field.onChange?.(checked)}
                    />
                  </div>
                ) : field.editType === 'select' ? (
                  <NativeSelect
                    id={`obj-field-${field.id}`}
                    value={String(field.value ?? '')}
                    onChange={(e) => field.onChange?.(e.target.value)}
                    aria-invalid={Boolean(field.error)}
                    className={cn(field.error && 'border-[var(--danger)] focus-visible:ring-[var(--danger)]')}
                  >
                    {(field.options ?? []).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </NativeSelect>
                ) : (
                  <Input
                    id={`obj-field-${field.id}`}
                    type={field.editType === 'number' ? 'number' : 'text'}
                    dir={field.ltr ? 'ltr' : undefined}
                    value={String(field.value ?? '')}
                    onChange={(e) =>
                      field.onChange?.(field.editType === 'number' ? Number(e.target.value) : e.target.value)
                    }
                    aria-invalid={Boolean(field.error)}
                    className={cn(
                      field.ltr && 'font-mono text-start',
                      field.error && 'border-[var(--danger)] focus-visible:ring-[var(--danger)]'
                    )}
                  />
                )}
                {field.error ? (
                  <p className="text-[11px] font-medium text-[var(--danger)]">{field.error}</p>
                ) : field.hint ? (
                  <p className="text-[11px] text-muted-foreground">{field.hint}</p>
                ) : null}
              </div>
            ) : (
              <div
                className={cn(
                  'min-h-[24px] text-xs sm:text-sm font-medium text-foreground break-words text-start',
                  field.ltr && 'font-mono tabular-nums'
                )}
              >
                {field.displayNode ? (
                  field.displayNode
                ) : field.ltr ? (
                  <span dir="ltr" className="inline-block">
                    {String(field.value)}
                  </span>
                ) : (
                  String(field.value)
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export interface ObjectTimelineEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
  category?: 'approval' | 'edit' | 'comment' | 'system';
  tone?: ObjectStatusTone;
}

export function ObjectTimeline({
  entries,
  emptyLabel = 'No activity recorded yet.',
  className,
}: {
  entries: ObjectTimelineEntry[];
  emptyLabel?: string;
  className?: string;
}) {
  if (entries.length === 0) {
    return <p className="text-xs text-muted-foreground py-4">{emptyLabel}</p>;
  }

  return (
    <ol className={cn('space-y-4 border-s border-border ps-4 ms-2', className)}>
      {entries.map((entry) => {
        const Icon =
          entry.category === 'approval'
            ? CheckCircle2
            : entry.category === 'edit'
              ? Pencil
              : entry.category === 'comment'
                ? MessageSquareText
                : Clock;

        const toneBorder: Record<ObjectStatusTone, string> = {
          success: 'border-[var(--success)]/40 text-[var(--success)] bg-[var(--success-surface)]',
          warning: 'border-[var(--warning)]/40 text-[var(--warning)] bg-[var(--warning-surface)]',
          danger: 'border-[var(--danger)]/40 text-[var(--danger)] bg-[var(--danger-surface)]',
          info: 'border-[var(--info)]/40 text-[var(--info)] bg-[var(--info-surface)]',
          primary: 'border-primary/40 text-primary bg-accent',
          neutral: 'border-border text-muted-foreground bg-[var(--surface-subtle)]',
        };

        return (
          <li key={entry.id} className="relative space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={cn(
                    'inline-flex h-6 w-6 items-center justify-center rounded-md border shrink-0',
                    toneBorder[entry.tone || 'neutral']
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold text-foreground">{entry.action}</span>
                <span className="text-xs text-muted-foreground">· {entry.actor}</span>
              </div>
              <time dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums">
                {entry.timestamp}
              </time>
            </div>
            {entry.note ? <p className="ps-8 text-xs text-muted-foreground leading-relaxed">{entry.note}</p> : null}
          </li>
        );
      })}
    </ol>
  );
}

export function ObjectMessagePopover({
  messages,
  onSelectMessage,
  language = 'en',
  className,
}: {
  messages: ObjectMessageItem[];
  onSelectMessage?: (msg: ObjectMessageItem) => void;
  language?: 'ar' | 'en';
  className?: string;
}) {
  const isAr = language === 'ar';
  const summary = React.useMemo(() => summarizeObjectMessages(messages), [messages]);
  const [open, setOpen] = React.useState(false);

  if (summary.total === 0) return null;

  const badgeTone: Record<ObjectMessageSeverity, string> = {
    error: 'border-[var(--danger)]/35 bg-[var(--danger-surface)] text-[var(--danger)]',
    warning: 'border-[var(--warning)]/35 bg-[var(--warning-surface)] text-[var(--warning)]',
    info: 'border-[var(--info)]/35 bg-[var(--info-surface)] text-[var(--info)]',
    success: 'border-[var(--success)]/35 bg-[var(--success-surface)] text-[var(--success)]',
  };

  const TriggerIcon =
    summary.highestSeverity === 'error'
      ? AlertCircle
      : summary.highestSeverity === 'warning'
        ? AlertTriangle
        : summary.highestSeverity === 'success'
          ? CheckCircle2
          : Info;

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          data-testid="object-message-popover-trigger"
          className={cn(
            'inline-flex items-center gap-2 rounded-md border px-2.5 h-8 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer',
            badgeTone[summary.highestSeverity || 'info'],
            className
          )}
        >
          <TriggerIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span dir="ltr" className="tabular-nums">{summary.total}</span>
          <span>
            {summary.errors > 0
              ? isAr ? 'أخطاء وتنبيهات' : 'Validation Issues'
              : isAr ? 'رسائل النظام' : 'Messages'}
          </span>
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          side="top"
          sideOffset={8}
          className="z-50 w-[min(calc(100vw-2rem),22rem)] sm:w-96 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-[var(--shadow-floating)] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
            <span className="text-xs font-semibold text-foreground">
              {isAr ? 'مركز رسائل التحقق (Message Popover)' : 'Object Messages & Validation'}
            </span>
            <span dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums">
              {summary.errors}E · {summary.warnings}W · {summary.infos}I
            </span>
          </div>
          <div className="max-h-60 overflow-y-auto space-y-1.5">
            {summary.sorted.map((msg) => {
              const Icon =
                msg.severity === 'error'
                  ? AlertCircle
                  : msg.severity === 'warning'
                    ? AlertTriangle
                    : msg.severity === 'success'
                      ? CheckCircle2
                      : Info;
              const toneColor =
                msg.severity === 'error'
                  ? 'text-[var(--danger)]'
                  : msg.severity === 'warning'
                    ? 'text-[var(--warning)]'
                    : msg.severity === 'success'
                      ? 'text-[var(--success)]'
                      : 'text-[var(--info)]';

              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onSelectMessage?.(msg);
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg border border-border/70 bg-card p-2.5 text-start hover:bg-muted/60 transition-colors cursor-pointer"
                >
                  <Icon className={cn('h-4 w-4 shrink-0 mt-0.5', toneColor)} aria-hidden="true" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-semibold text-foreground">{msg.title}</div>
                    {msg.description ? <div className="text-[11px] text-muted-foreground leading-relaxed">{msg.description}</div> : null}
                    {msg.fieldLabel ? (
                      <div className="text-[11px] font-medium text-primary">{msg.fieldLabel}</div>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export interface UnifiedObjectSectionItem extends ObjectSectionNavDescriptor {
  title?: string;
  description?: string;
  content: React.ReactNode;
  collapsible?: boolean;
  actions?: React.ReactNode;
}

export function UnifiedObjectPage({
  language = 'en',
  breadcrumbs,
  title,
  subtitle,
  avatar,
  status,
  snappedSummary,
  headerFacets = [],
  actions,
  messageStrip,
  sections,
  navigationMode,
  defaultNavigationMode = 'anchor',
  onNavigationModeChange,
  mode = 'display',
  isDirty = false,
  hasDraft = false,
  draftSavedLabel,
  messages = [],
  onEditToggle,
  onSave,
  onSaveDraft,
  onDiscard,
  saveLabel,
  className,
}: {
  language?: 'ar' | 'en';
  breadcrumbs?: BreadcrumbCrumb[];
  title: string;
  subtitle?: string;
  avatar?: React.ReactNode;
  status?: React.ReactNode;
  snappedSummary?: React.ReactNode;
  headerFacets?: ObjectHeaderFacetItem[];
  actions?: React.ReactNode;
  messageStrip?: React.ReactNode;
  sections: UnifiedObjectSectionItem[];
  navigationMode?: ObjectPageNavigationMode;
  defaultNavigationMode?: ObjectPageNavigationMode;
  onNavigationModeChange?: (mode: ObjectPageNavigationMode) => void;
  mode?: ObjectPageEditMode;
  isDirty?: boolean;
  hasDraft?: boolean;
  draftSavedLabel?: string;
  messages?: ObjectMessageItem[];
  onEditToggle?: () => void;
  onSave?: () => void;
  onSaveDraft?: () => void;
  onDiscard?: () => void;
  saveLabel?: string;
  className?: string;
}) {
  const isAr = language === 'ar';
  const [internalNavMode, setInternalNavMode] = React.useState<ObjectPageNavigationMode>(defaultNavigationMode);
  const effectiveNavMode = navigationMode ?? internalNavMode;
  const setNavMode = (next: ObjectPageNavigationMode) => {
    if (navigationMode === undefined) setInternalNavMode(next);
    onNavigationModeChange?.(next);
  };

  const [activeSectionId, setActiveSectionId] = React.useState<string>(() => sections[0]?.id ?? '');
  const [tabSlideState, setTabSlideState] = React.useState<{
    offset: TabSlideOffset;
    switchCount: number;
  }>({
    offset: { initialX: 0, initialY: 6, direction: 'neutral' },
    switchCount: 0,
  });

  const [headerCollapsed, setHeaderCollapsed] = React.useState(false);
  const [headerPinned, setHeaderPinned] = React.useState(false);
  const sectionIds = React.useMemo(() => sections.map((s) => s.id), [sections]);
  const msgSummary = React.useMemo(() => summarizeObjectMessages(messages), [messages]);

  const resolvedActiveId = sectionIds.includes(activeSectionId) ? activeSectionId : sectionIds[0] ?? '';
  const chrome = resolveObjectPageChrome({
    mode,
    isDirty,
    hasDraft,
    errorCount: msgSummary.errors,
    headerCollapsed,
    headerPinned,
  });

  React.useEffect(() => {
    if (effectiveNavMode !== 'anchor' || typeof window === 'undefined' || sectionIds.length === 0) return;
    const onScroll = () => {
      const positions = sectionIds
        .map((id) => {
          const el = document.getElementById(id);
          return el ? { id, top: el.getBoundingClientRect().top } : null;
        })
        .filter((x): x is { id: string; top: number } => Boolean(x));
      const next = resolveActiveSectionOnScroll(positions, 160);
      if (next) setActiveSectionId(next);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [effectiveNavMode, sectionIds]);

  const jumpToSection = (sectionId: string, subsectionId?: string) => {
    if (sectionId !== resolvedActiveId) {
      const offset = resolveTabTransitionByValues(sectionIds, resolvedActiveId, sectionId, isAr, 16);
      setTabSlideState((prev) => ({
        offset,
        switchCount: prev.switchCount + 1,
      }));
      setActiveSectionId(sectionId);
    }
    if (effectiveNavMode === 'anchor' && typeof document !== 'undefined') {
      const target = document.getElementById(subsectionId || sectionId);
      target?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }
  };

  const activeTabSection = sections.find((s) => s.id === resolvedActiveId) ?? sections[0];

  return (
    <MotionConfig reducedMotion="user">
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        data-slot="unified-object-page"
        data-object-mode={mode}
        className={cn('space-y-5', chrome.showFooterBar && 'pb-20 md:pb-16', className)}
      >
        <section className="rounded-xl border border-border bg-card shadow-[var(--shadow-surface)] overflow-hidden">
          <div className="px-5 py-4 sm:px-6 sm:py-5">
            {breadcrumbs && breadcrumbs.length > 0 ? (
              <nav
                aria-label={isAr ? 'مسار التنقل' : 'Breadcrumb'}
                className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-muted-foreground no-print"
              >
                {breadcrumbs.map((crumb, index) => (
                  <React.Fragment key={`${crumb.label}-${index}`}>
                    {index > 0 ? <ChevronRight className="h-3 w-3 rtl:rotate-180 opacity-60 shrink-0" aria-hidden="true" /> : null}
                    {crumb.onClick ? (
                      <button
                        type="button"
                        onClick={crumb.onClick}
                        className="hover:text-foreground transition-colors cursor-pointer"
                      >
                        {crumb.label}
                      </button>
                    ) : (
                      <span className="text-foreground/80">{crumb.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            ) : null}

            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-4 min-w-0">
                {avatar ? <div className="shrink-0">{avatar}</div> : null}
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-foreground [text-wrap:balance]">
                      {title}
                    </h1>
                    {status}
                    {chrome.showDraftBadge ? (
                      <ObjectStatus
                        inverted
                        tone="warning"
                        icon={FileEdit}
                        label={isAr ? 'مسودة نشطة' : 'Draft Active'}
                      />
                    ) : null}
                  </div>
                  {subtitle ? (
                    <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">{subtitle}</p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                {onEditToggle ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={chrome.isEditing ? 'outline' : 'default'}
                    onClick={onEditToggle}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>
                      {chrome.isEditing
                        ? isAr ? 'وضع العرض' : 'Display Mode'
                        : isAr ? 'تعديل الكائن' : 'Edit'}
                    </span>
                  </Button>
                ) : null}
                {actions}
                {headerFacets.length > 0 ? (
                  <div className="inline-flex items-center rounded-md border border-border bg-[var(--surface-subtle)] p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!headerPinned) setHeaderCollapsed((p) => !p);
                      }}
                      disabled={headerPinned}
                      aria-expanded={!chrome.isSnapped}
                      aria-label={chrome.isSnapped ? (isAr ? 'توسيع الترويسة' : 'Expand header') : isAr ? 'طي الترويسة' : 'Collapse header'}
                      className="inline-flex h-7 items-center gap-1 rounded px-2 text-xs text-muted-foreground hover:bg-card hover:text-foreground disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {chrome.isSnapped ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderPinned((prev) => {
                          const next = !prev;
                          if (next) setHeaderCollapsed(false);
                          return next;
                        });
                      }}
                      aria-pressed={headerPinned}
                      aria-label={headerPinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin header') : isAr ? 'تثبيت الترويسة' : 'Pin header'}
                      className={cn(
                        'inline-flex h-7 items-center rounded px-2 text-xs transition-colors cursor-pointer',
                        headerPinned ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:bg-card hover:text-foreground'
                      )}
                    >
                      {headerPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            {chrome.isSnapped && snappedSummary ? (
              <div
                data-slot="object-header-snapped"
                className="mt-3 flex flex-wrap items-center gap-3 border-t border-border/60 pt-2.5 text-xs text-muted-foreground"
              >
                {snappedSummary}
              </div>
            ) : null}
          </div>

          {!chrome.isSnapped ? (
            <ObjectHeaderFacetStrip facets={headerFacets} isEditing={chrome.isEditing} />
          ) : null}
        </section>

        {messageStrip}

        {sections.length > 0 ? (
          <ObjectPageAnchorBar
            sections={sections}
            activeSectionId={resolvedActiveId}
            mode={effectiveNavMode}
            onModeChange={setNavMode}
            language={language}
            onSelectSection={(id) => jumpToSection(id)}
            onSelectSubsection={(sectionId, subsectionId) => jumpToSection(sectionId, subsectionId)}
          />
        ) : null}

        {effectiveNavMode === 'anchor' ? (
          <div className="space-y-5">
            {sections.map((sec) => (
              <ObjectPageSection
                key={sec.id}
                id={sec.id}
                title={sec.title ?? sec.label}
                description={sec.description}
                count={sec.count}
                actions={sec.actions}
                collapsible={sec.collapsible}
              >
                {sec.content}
              </ObjectPageSection>
            ))}
          </div>
        ) : activeTabSection ? (
          <motion.div
            key={`${activeTabSection.id}-${tabSlideState.switchCount}`}
            data-slot="object-tab-motion-panel"
            data-motion-direction={tabSlideState.offset.direction}
            initial={
              tabSlideState.switchCount > 0
                ? { opacity: 0, x: tabSlideState.offset.initialX, y: tabSlideState.offset.initialY }
                : false
            }
            animate={{ opacity: 1, x: 0, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <ObjectPageSection
              id={activeTabSection.id}
              title={activeTabSection.title ?? activeTabSection.label}
              description={activeTabSection.description}
              count={activeTabSection.count}
              actions={activeTabSection.actions}
              collapsible={false}
            >
              {activeTabSection.content}
            </ObjectPageSection>
          </motion.div>
        ) : null}

        <AnimatePresence>
          {chrome.showFooterBar ? (
            <motion.footer
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              data-slot="object-page-footer"
              className="sticky bottom-16 md:bottom-2 z-30 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/95 backdrop-blur-md px-5 py-3 shadow-[var(--shadow-floating)] no-print"
            >
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <ObjectMessagePopover
                  messages={messages}
                  language={language}
                  onSelectMessage={(msg) => {
                    if (msg.sectionId) jumpToSection(msg.sectionId);
                  }}
                />
                {draftSavedLabel ? (
                  <span className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
                    <span>{draftSavedLabel}</span>
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onDiscard && chrome.canDiscard ? (
                  <Button type="button" size="sm" variant="ghost" onClick={onDiscard}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{isAr ? 'تجاهل التعديلات' : 'Discard'}</span>
                  </Button>
                ) : null}
                {onSaveDraft ? (
                  <Button type="button" size="sm" variant="outline" onClick={onSaveDraft}>
                    <FileEdit className="h-3.5 w-3.5" />
                    <span>{isAr ? 'حفظ كمسودة' : 'Save Draft'}</span>
                  </Button>
                ) : null}
                {onSave ? (
                  <Button type="button" size="sm" onClick={onSave} disabled={!chrome.canSave}>
                    <Save className="h-3.5 w-3.5" />
                    <span>{saveLabel || (isAr ? 'حفظ واعتماد' : 'Save')}</span>
                  </Button>
                ) : null}
              </div>
            </motion.footer>
          ) : null}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
