'use client';

import * as React from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Maximize2,
  Minimize2,
  Pin,
  PinOff,
  X,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { cn } from '../utils';
import { resolveFclLayout } from '../floorplan-state';
import { resolveTabTransitionByValues, type TabSlideOffset } from '../tab-motion';
import { FacetGrid, type FacetItemData } from './fiori-elements';
import { Button } from './primitives';

export interface BreadcrumbCrumb {
  label: string;
  onClick?: () => void;
}

export function DynamicPage({
  language = 'en',
  breadcrumbs,
  title,
  subtitle,
  status,
  avatar,
  actions,
  headerContent,
  collapsible = true,
  defaultCollapsed = false,
  messageStrip,
  footer,
  children,
  className,
}: {
  language?: 'ar' | 'en';
  breadcrumbs?: BreadcrumbCrumb[];
  title: string;
  subtitle?: string;
  status?: React.ReactNode;
  avatar?: React.ReactNode;
  actions?: React.ReactNode;
  headerContent?: React.ReactNode;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  messageStrip?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const isAr = language === 'ar';
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [pinned, setPinned] = React.useState(false);

  const toggleCollapse = () => {
    if (pinned) return;
    setCollapsed((prev) => !prev);
  };

  return (
    <div className={cn('space-y-5', className)}>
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
                </div>
                {subtitle ? (
                  <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">{subtitle}</p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
              {actions}
              {headerContent && collapsible ? (
                <div className="inline-flex items-center rounded-md border border-border bg-[var(--surface-subtle)] p-0.5">
                  <button
                    type="button"
                    onClick={toggleCollapse}
                    disabled={pinned}
                    aria-expanded={!collapsed}
                    aria-label={collapsed ? (isAr ? 'توسيع الترويسة' : 'Expand header') : isAr ? 'طي الترويسة' : 'Collapse header'}
                    className="inline-flex h-7 items-center gap-1 rounded px-2 text-xs text-muted-foreground hover:bg-card hover:text-foreground disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPinned((prev) => {
                        const next = !prev;
                        if (next) setCollapsed(false);
                        return next;
                      });
                    }}
                    aria-pressed={pinned}
                    aria-label={pinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin header') : isAr ? 'تثبيت الترويسة' : 'Pin header'}
                    className={cn(
                      'inline-flex h-7 items-center rounded px-2 text-xs transition-colors cursor-pointer',
                      pinned ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:bg-card hover:text-foreground'
                    )}
                  >
                    {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {headerContent && !collapsed ? (
          <div className="border-t border-border/80 bg-[var(--surface-subtle)]/45">{headerContent}</div>
        ) : null}
      </section>

      {messageStrip}
      <div className="space-y-5">{children}</div>
      {footer}
    </div>
  );
}

export function ListReportFloorplan({
  language = 'en',
  breadcrumbs,
  title,
  subtitle,
  status,
  actions,
  kpiStrip,
  filterBar,
  messageStrip,
  footer,
  children,
  className,
}: {
  language?: 'ar' | 'en';
  breadcrumbs?: BreadcrumbCrumb[];
  title: string;
  subtitle?: string;
  status?: React.ReactNode;
  actions?: React.ReactNode;
  kpiStrip?: React.ReactNode;
  filterBar?: React.ReactNode;
  messageStrip?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <DynamicPage
      language={language}
      breadcrumbs={breadcrumbs}
      title={title}
      subtitle={subtitle}
      status={status}
      actions={actions}
      headerContent={kpiStrip}
      messageStrip={messageStrip}
      footer={footer}
      className={className}
    >
      {filterBar}
      {children}
    </DynamicPage>
  );
}

export function ObjectPageFloorplan({
  language = 'en',
  breadcrumbs,
  title,
  subtitle,
  status,
  avatar,
  actions,
  headerFacets,
  headerExtra,
  messageStrip,
  footer,
  children,
  className,
}: {
  language?: 'ar' | 'en';
  breadcrumbs?: BreadcrumbCrumb[];
  title: string;
  subtitle?: string;
  status?: React.ReactNode;
  avatar?: React.ReactNode;
  actions?: React.ReactNode;
  headerFacets?: FacetItemData[];
  headerExtra?: React.ReactNode;
  messageStrip?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const facetCols = (headerFacets && headerFacets.length >= 2 && headerFacets.length <= 6
    ? headerFacets.length
    : 4) as 2 | 3 | 4 | 5 | 6;

  return (
    <DynamicPage
      language={language}
      breadcrumbs={breadcrumbs}
      title={title}
      subtitle={subtitle}
      status={status}
      avatar={avatar}
      actions={actions}
      headerContent={
        headerFacets && headerFacets.length > 0 ? (
          <div>
            <FacetGrid items={headerFacets} columns={facetCols} variant="inline" className="border-t-0 bg-transparent" />
            {headerExtra ? <div className="border-t border-border/80 px-5 py-3">{headerExtra}</div> : null}
          </div>
        ) : headerExtra ? (
          <div className="px-5 py-3">{headerExtra}</div>
        ) : undefined
      }
      messageStrip={messageStrip}
      footer={footer}
      className={className}
    >
      {children}
    </DynamicPage>
  );
}

export interface WorklistSegment {
  id: string;
  label: string;
  count?: number | string;
}

export function WorklistFloorplan({
  language = 'en',
  breadcrumbs,
  title,
  subtitle,
  actions,
  kpiStrip,
  segments,
  activeSegment,
  onSegmentChange,
  messageStrip,
  footer,
  children,
  className,
}: {
  language?: 'ar' | 'en';
  breadcrumbs?: BreadcrumbCrumb[];
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  kpiStrip?: React.ReactNode;
  segments?: WorklistSegment[];
  activeSegment?: string;
  onSegmentChange?: (id: string) => void;
  messageStrip?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const indicatorId = `worklist-indicator-${React.useId()}`;
  const isRtl = language === 'ar';
  const [motionState, setMotionState] = React.useState<{
    offset: TabSlideOffset;
    switchCount: number;
  }>({
    offset: { initialX: 0, initialY: 6, direction: 'neutral' },
    switchCount: 0,
  });

  const handleSelectSegment = (nextId: string) => {
    if (!onSegmentChange || nextId === activeSegment) return;
    const ordered = (segments ?? []).map((s) => s.id);
    const offset = resolveTabTransitionByValues(ordered, activeSegment, nextId, isRtl, 16);
    setMotionState((prev) => ({
      offset,
      switchCount: prev.switchCount + 1,
    }));
    onSegmentChange(nextId);
  };

  return (
    <DynamicPage
      language={language}
      breadcrumbs={breadcrumbs}
      title={title}
      subtitle={subtitle}
      actions={actions}
      headerContent={kpiStrip}
      messageStrip={messageStrip}
      footer={footer}
      className={className}
    >
      <MotionConfig reducedMotion="user">
        {segments && segments.length > 0 && onSegmentChange ? (
          <div
            role="tablist"
            className="flex flex-nowrap items-center gap-4 overflow-x-auto border-b border-border bg-card rounded-t-xl px-4 no-print"
          >
            {segments.map((seg) => {
              const active = seg.id === activeSegment;
              return (
                <button
                  key={seg.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectSegment(seg.id)}
                  className={cn(
                    'relative -mb-px inline-flex items-center gap-2 border-b-2 border-transparent px-1 py-3 text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                    active
                      ? 'text-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground font-medium'
                  )}
                >
                  <span>{seg.label}</span>
                  {seg.count !== undefined ? (
                    <span dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums">
                      {seg.count}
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
              );
            })}
          </div>
        ) : null}
        <motion.div
          key={`${activeSegment || 'default'}-${motionState.switchCount}`}
          data-slot="worklist-motion-panel"
          data-motion-direction={motionState.offset.direction}
          initial={
            motionState.switchCount > 0
              ? { opacity: 0, x: motionState.offset.initialX, y: motionState.offset.initialY }
              : false
          }
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </MotionConfig>
    </DynamicPage>
  );
}

export function OverviewPageFloorplan({
  meta,
  title,
  subtitle,
  actions,
  asideBanner,
  kpiStrip,
  messageStrip,
  children,
  className,
}: {
  meta?: React.ReactNode;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  asideBanner?: React.ReactNode;
  kpiStrip?: React.ReactNode;
  messageStrip?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('space-y-5', className)}>
      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-surface)]">
        <div className={cn('grid grid-cols-1 items-stretch', asideBanner ? 'lg:grid-cols-12' : '')}>
          <div className={cn('p-6 flex flex-col justify-center gap-4 text-start', asideBanner ? 'lg:col-span-8' : '')}>
            <div className="space-y-1.5">
              {meta ? <div className="text-xs font-medium text-muted-foreground tabular-nums">{meta}</div> : null}
              <h1 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.02em] text-foreground [text-wrap:balance]">
                {title}
              </h1>
              {subtitle ? <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">{subtitle}</p> : null}
            </div>
            {actions ? <div className="flex flex-wrap items-center justify-start gap-2 no-print">{actions}</div> : null}
          </div>
          {asideBanner ? (
            <div className="relative hidden lg:block lg:col-span-4 min-h-[168px] overflow-hidden border-s border-border/80">
              {asideBanner}
            </div>
          ) : null}
        </div>
      </section>
      {messageStrip}
      {kpiStrip}
      {children}
    </div>
  );
}

export function FlexibleColumnLayout({
  language = 'en',
  beginColumn,
  midColumn,
  endColumn,
  midTitle,
  endTitle,
  onCloseMid,
  onCloseEnd,
  midExpanded = false,
  onToggleMidExpand,
  endExpanded = false,
  onToggleEndExpand,
  className,
}: {
  language?: 'ar' | 'en';
  beginColumn: React.ReactNode;
  midColumn?: React.ReactNode;
  endColumn?: React.ReactNode;
  midTitle?: string;
  endTitle?: string;
  onCloseMid?: () => void;
  onCloseEnd?: () => void;
  midExpanded?: boolean;
  onToggleMidExpand?: () => void;
  endExpanded?: boolean;
  onToggleEndExpand?: () => void;
  className?: string;
}) {
  const isAr = language === 'ar';
  const layout = resolveFclLayout({
    hasMidColumn: Boolean(midColumn),
    hasEndColumn: Boolean(endColumn),
    midExpanded,
    endExpanded,
  });

  return (
    <div
      data-fcl-mode={layout.mode}
      className={cn('grid grid-cols-12 gap-4 items-start', className)}
    >
      {layout.showBegin ? (
        <div className={cn('min-w-0', layout.beginColsClass)}>{beginColumn}</div>
      ) : null}

      {layout.showMid && midColumn ? (
        <section
          aria-label={midTitle || (isAr ? 'عمود التفاصيل' : 'Detail Column')}
          className={cn(
            'min-w-0 rounded-xl border border-border bg-card shadow-[var(--shadow-surface)] overflow-hidden',
            layout.midColsClass
          )}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-[var(--surface-subtle)]/70 px-4 py-2.5 no-print">
            <h2 className="text-xs sm:text-sm font-semibold text-foreground truncate">
              {midTitle || (isAr ? 'التفاصيل' : 'Detail View')}
            </h2>
            <div className="flex items-center gap-1 shrink-0">
              {onToggleMidExpand ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={onToggleMidExpand}
                  aria-label={midExpanded ? (isAr ? 'تصغير العمود' : 'Restore column') : isAr ? 'توسيع العمود' : 'Expand column'}
                >
                  {midExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </Button>
              ) : null}
              {onCloseMid ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={onCloseMid}
                  aria-label={isAr ? 'إغلاق التفاصيل' : 'Close detail column'}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </div>
          </div>
          <div className="p-4 sm:p-5">{midColumn}</div>
        </section>
      ) : null}

      {layout.showEnd && endColumn ? (
        <section
          aria-label={endTitle || (isAr ? 'العمود الفرعي' : 'Auxiliary Column')}
          className={cn(
            'min-w-0 rounded-xl border border-border bg-card shadow-[var(--shadow-surface)] overflow-hidden',
            layout.endColsClass
          )}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-[var(--surface-subtle)]/70 px-4 py-2.5 no-print">
            <h2 className="text-xs sm:text-sm font-semibold text-foreground truncate">
              {endTitle || (isAr ? 'المرفقات والسجل' : 'Inspector')}
            </h2>
            <div className="flex items-center gap-1 shrink-0">
              {onToggleEndExpand ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={onToggleEndExpand}
                  aria-label={endExpanded ? (isAr ? 'تصغير العمود' : 'Restore column') : isAr ? 'توسيع العمود' : 'Expand column'}
                >
                  {endExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </Button>
              ) : null}
              {onCloseEnd ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={onCloseEnd}
                  aria-label={isAr ? 'إغلاق العمود' : 'Close auxiliary column'}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </div>
          </div>
          <div className="p-4 sm:p-5">{endColumn}</div>
        </section>
      ) : null}
    </div>
  );
}
