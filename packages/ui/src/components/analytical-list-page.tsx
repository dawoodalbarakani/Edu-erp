'use client';

import * as React from 'react';
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Download,
  Filter,
  GraduationCap,
  LayoutGrid,
  PieChart,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table as TableIcon,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../utils';
import type {
  AnalyticalChartType,
  AnalyticalViewMode,
  FilterDisplayMode,
} from '../analytical-list-page-state';

export interface AnalyticalKPITagItem {
  id: string;
  label: string;
  value: string | number;
  unit?: string;
  subtext?: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger';
  active?: boolean;
  onClick?: () => void;
}

export interface AnalyticalVisualFilterGroup {
  id: string;
  title: string;
  activeSegmentId?: string | null;
  items: Array<{
    id: string;
    label: string;
    count: number;
    percent?: number;
    tone?: 'primary' | 'success' | 'warning' | 'danger';
    highlight?: boolean;
  }>;
  onSelectSegment: (segmentId: string) => void;
}

export interface AnalyticalListPageProps {
  title: string;
  subtitle?: string;
  language?: 'ar' | 'en';
  badge?: React.ReactNode;
  breadcrumbs?: React.ReactNode;
  actions?: React.ReactNode;
  kpiTags?: AnalyticalKPITagItem[];
  filterMode: FilterDisplayMode;
  onToggleFilterMode: () => void;
  activeFiltersCount: number;
  onClearFilters: () => void;
  visualFilterGroups?: AnalyticalVisualFilterGroup[];
  compactFilterNode?: React.ReactNode;
  viewMode: AnalyticalViewMode;
  onChangeViewMode: (mode: AnalyticalViewMode) => void;
  chartType: AnalyticalChartType;
  onChangeChartType: (type: AnalyticalChartType) => void;
  chartNode: React.ReactNode;
  tableNode: React.ReactNode;
  batchActionsNode?: React.ReactNode;
  searchNode?: React.ReactNode;
  className?: string;
}

export function AnalyticalListPage({
  title,
  subtitle,
  language = 'ar',
  badge,
  breadcrumbs,
  actions,
  kpiTags,
  filterMode,
  onToggleFilterMode,
  activeFiltersCount,
  onClearFilters,
  visualFilterGroups,
  compactFilterNode,
  viewMode,
  onChangeViewMode,
  chartType,
  onChangeChartType,
  chartNode,
  tableNode,
  batchActionsNode,
  searchNode,
  className,
}: AnalyticalListPageProps) {
  const [filterBarExpanded, setFilterBarExpanded] = React.useState(true);
  const isAr = language === 'ar';

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className={cn('space-y-4 max-w-full overflow-hidden', className)}>
      {/* 1. Header & Context */}
      <div className="rounded-lg border border-border bg-card p-4 sm:p-5 shadow-xs">
        {breadcrumbs && <div className="mb-2 text-xs text-muted-foreground">{breadcrumbs}</div>}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary shrink-0">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">{title}</h1>
              {badge}
            </div>
            {subtitle && <p className="text-xs sm:text-sm text-muted-foreground mt-1">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap no-print">
            {actions}
            <button
              type="button"
              onClick={onToggleFilterMode}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{filterMode === 'visual' ? (isAr ? 'الفلاتر المصغرة' : 'Compact filters') : (isAr ? 'الفلاتر المرئية (Visual)' : 'Visual filters')}</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterBarExpanded((prev) => !prev)}
              aria-expanded={filterBarExpanded}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-background p-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              title={filterBarExpanded ? (isAr ? 'طي شريط الفلاتر' : 'Collapse filters') : (isAr ? 'توسيع شريط الفلاتر' : 'Expand filters')}
            >
              <Filter className="h-3.5 w-3.5" />
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-200', !filterBarExpanded && '-rotate-90')} />
            </button>
          </div>
        </div>

        {/* Interactive KPI Tag Strip */}
        {kpiTags && kpiTags.length > 0 && (
          <div className="mt-4 pt-3 border-t border-border/70 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {kpiTags.map((tag) => {
              const toneClasses =
                tag.tone === 'success'
                  ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                  : tag.tone === 'danger'
                    ? 'border-rose-500/30 bg-rose-500/5 text-rose-700 dark:text-rose-300'
                    : tag.tone === 'warning'
                      ? 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300'
                      : 'border-primary/30 bg-primary/5 text-primary';

              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={tag.onClick}
                  className={cn(
                    'group shrink-0 inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs transition-all cursor-pointer',
                    tag.active
                      ? 'ring-2 ring-primary ring-offset-1 font-semibold'
                      : 'hover:bg-muted/70 text-foreground border-border/80'
                  )}
                >
                  <span className="text-muted-foreground">{tag.label}:</span>
                  <span className={cn('font-mono font-bold px-1.5 py-0.5 rounded text-xs', toneClasses)}>
                    {tag.value} {tag.unit}
                  </span>
                  {tag.subtext && <span className="text-[11px] text-muted-foreground hidden sm:inline">({tag.subtext})</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Filter Bar (Visual / Compact) */}
      <AnimatePresence initial={false}>
        {filterBarExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="rounded-lg border border-border bg-card p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Filter className="h-3.5 w-3.5 text-primary" />
                  <span>{filterMode === 'visual' ? (isAr ? 'شريط الفلاتر التحليلية التفاعلية' : 'Interactive analytical filters') : (isAr ? 'الفلاتر السريعة المباشرة' : 'Quick filters')}</span>
                  {activeFiltersCount > 0 && (
                    <span className="inline-flex items-center justify-center h-4 px-1.5 rounded-sm bg-primary text-[10px] font-bold text-primary-foreground">
                      {activeFiltersCount}
                    </span>
                  )}
                </div>
                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={onClearFilters}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{isAr ? 'إعادة ضبط الفلاتر' : 'Reset filters'}</span>
                  </button>
                )}
              </div>

              {filterMode === 'visual' && visualFilterGroups ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {visualFilterGroups.map((group) => (
                    <div key={group.id} className="rounded-md border border-border/70 bg-muted/20 p-2.5 space-y-2">
                      <div className="flex items-center justify-between text-xs font-medium text-foreground">
                        <span>{group.title}</span>
                        {group.activeSegmentId && (
                          <button
                            type="button"
                            onClick={() => group.onSelectSegment(group.activeSegmentId!)}
                            className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-0.5 cursor-pointer"
                          >
                            <X className="h-2.5 w-2.5" />
                            <span>{isAr ? 'إلغاء' : 'Clear'}</span>
                          </button>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {group.items.map((item) => {
                          const isSelected = group.activeSegmentId === item.id;
                          const barWidth = Math.max(8, item.percent ?? Math.min(100, item.count * 12));
                          const toneBarColor =
                            item.tone === 'success'
                              ? 'bg-emerald-500'
                              : item.tone === 'danger'
                                ? 'bg-rose-500'
                                : item.tone === 'warning'
                                  ? 'bg-amber-500'
                                  : 'bg-primary';

                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => group.onSelectSegment(item.id)}
                              className={cn(
                                'w-full text-start p-1.5 rounded-sm transition-all flex flex-col gap-1 cursor-pointer border',
                                isSelected
                                  ? 'bg-primary/10 border-primary font-semibold'
                                  : 'border-transparent hover:bg-muted/70 text-foreground'
                              )}
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="truncate">{item.label}</span>
                                <span className="font-mono text-[11px] tabular-nums text-muted-foreground shrink-0 ms-2">
                                  {item.count} {item.percent !== undefined && `(${item.percent}%)`}
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                <div
                                  className={cn('h-full transition-all duration-300 rounded-full', toneBarColor)}
                                  style={{ width: `${barWidth}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div>{compactFilterNode}</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Toolbar & View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-2 no-print">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Mode Switcher: Hybrid / Chart / Table */}
          <div className="inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onChangeViewMode('hybrid')}
              aria-pressed={viewMode === 'hybrid'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 font-medium transition-colors cursor-pointer',
                viewMode === 'hybrid'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              title={isAr ? 'عرض مقسم: رسم بياني وجدول تفصيلي' : 'Split view: chart and detailed table'}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>{isAr ? 'مزدوج (Hybrid)' : 'Hybrid'}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('chart')}
              aria-pressed={viewMode === 'chart'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 font-medium transition-colors cursor-pointer',
                viewMode === 'chart'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              title={isAr ? 'عرض الرسم البياني التحليلي فقط' : 'Show analytical chart only'}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{isAr ? 'الرسم البياني' : 'Chart'}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 font-medium transition-colors cursor-pointer',
                viewMode === 'table'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              title={isAr ? 'عرض جدول السجلات فقط' : 'Show records table only'}
            >
              <TableIcon className="h-3.5 w-3.5" />
              <span>{isAr ? 'الجدول' : 'Table'}</span>
            </button>
          </div>

          {/* Chart Type Selector (visible in hybrid/chart mode) */}
          {viewMode !== 'table' && (
            <div className="inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => onChangeChartType('column')}
                aria-label={isAr ? 'أعمدة بيانية' : 'Column chart'}
                aria-pressed={chartType === 'column'}
                className={cn(
                  'p-1 rounded-sm transition-colors cursor-pointer',
                  chartType === 'column' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground'
                )}
                title={isAr ? 'أعمدة بيانية' : 'Column chart'}
              >
                <BarChart3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeChartType('donut')}
                aria-label={isAr ? 'توزيع دائري' : 'Donut chart'}
                aria-pressed={chartType === 'donut'}
                className={cn(
                  'p-1 rounded-sm transition-colors cursor-pointer',
                  chartType === 'donut' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground'
                )}
                title={isAr ? 'توزيع دائري' : 'Donut chart'}
              >
                <PieChart className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {searchNode}
          {batchActionsNode}
        </div>
      </div>

      {/* 4. Content Area: Hybrid (Split) vs Chart vs Table */}
      <div className="space-y-4">
        {viewMode !== 'table' && (
          <div className="rounded-lg border border-border bg-card p-4 shadow-xs">
            {chartNode}
          </div>
        )}

        {viewMode !== 'chart' && (
          <div className="rounded-lg border border-border bg-card overflow-hidden shadow-xs">
            {tableNode}
          </div>
        )}
      </div>
    </div>
  );
}
