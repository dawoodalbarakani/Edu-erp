'use client';

import * as React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Search,
  X,
} from 'lucide-react';
import { Button, IllustratedMessage, Input } from '@manara/ui';
import { buildCsvExport } from '@/lib/erp/domain';
import { downloadUtf8Csv, exportStructuredTablePdf } from '@/lib/tabular-report-export';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useErp } from './store';

export interface DataColumn<T> {
  id: string;
  header: string;
  accessor?: (row: T) => string | number;
  cell: (row: T) => React.ReactNode;
  sortable?: boolean;
  align?: 'start' | 'center' | 'end';
  exportValue?: (row: T) => string | number;
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  searchPlaceholder,
  searchAccessor,
  externalQuery,
  onExternalQueryChange,
  hideSearchInput = false,
  onRowClick,
  toolbarRight,
  exportFilename,
  pdfTitleAr,
  pdfTitleEn,
  pageSize = 8,
}: {
  data: T[];
  columns: DataColumn<T>[];
  searchPlaceholder?: string;
  searchAccessor?: (row: T) => string;
  externalQuery?: string;
  onExternalQueryChange?: (value: string) => void;
  hideSearchInput?: boolean;
  onRowClick?: (row: T) => void;
  toolbarRight?: React.ReactNode;
  exportFilename?: string;
  pdfTitleAr?: string;
  pdfTitleEn?: string;
  pageSize?: number;
}) {
  const { language, t, theme } = useErp();
  const [query, setQuery] = React.useState('');
  const [sortCol, setSortCol] = React.useState<string | null>(null);
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('asc');
  const [page, setPage] = React.useState(0);

  const effectiveQuery = externalQuery !== undefined ? externalQuery : query;

  const filtered = React.useMemo(() => {
    const q = effectiveQuery.trim().toLowerCase();
    if (!q || !searchAccessor) return data;
    return data.filter((row) => searchAccessor(row).toLowerCase().includes(q));
  }, [data, effectiveQuery, searchAccessor]);

  const sorted = React.useMemo(() => {
    if (!sortCol) return filtered;
    const col = columns.find((c) => c.id === sortCol);
    if (!col || !col.accessor) return filtered;
    const accessor = col.accessor;
    return [...filtered].sort((a, b) => {
      const av = accessor(a);
      const bv = accessor(b);
      if (typeof av === 'number' && typeof bv === 'number') return sortDir === 'asc' ? av - bv : bv - av;
      return sortDir === 'asc' ? String(av).localeCompare(String(bv), language) : String(bv).localeCompare(String(av), language);
    });
  }, [columns, filtered, language, sortCol, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const toggleSort = (col: DataColumn<T>) => {
    if (!col.sortable || !col.accessor) return;
    if (sortCol !== col.id) { setSortCol(col.id); setSortDir('asc'); }
    else if (sortDir === 'asc') setSortDir('desc');
    else setSortCol(null);
  };

  const handleExport = () => {
    const exportCols = columns.filter((c) => c.exportValue || c.accessor);
    const csv = buildCsvExport(
      exportCols.map((c) => c.header),
      sorted.map((row) => exportCols.map((c) => (c.exportValue ? c.exportValue(row) : c.accessor!(row))))
    );
    const name = `${exportFilename || 'export'}.csv`;
    downloadUtf8Csv(name, csv);
    toast.success(
      language === 'ar'
        ? `تم تصدير ${sorted.length} سجل بصيغة CSV.`
        : `Exported ${sorted.length} record(s) to CSV.`
    );
  };

  const handleExportPdf = () => {
    const exportCols = columns.filter((c) => c.exportValue || c.accessor);
    const baseName = exportFilename || 'manara-report';
    const filename = exportStructuredTablePdf({
      filename: `${baseName}.pdf`,
      language,
      orientation: language === 'ar' ? 'portrait' : 'landscape',
      titleAr: pdfTitleAr || 'تقرير بيانات نظام منارة ERP',
      titleEn: pdfTitleEn || `Manara School ERP — ${baseName}`,
      subtitleAr: `السجلات المطابقة: ${sorted.length}`,
      subtitleEn: `Filtered records: ${sorted.length}`,
      columns: exportCols.map((col) => ({
        labelAr: col.header,
        labelEn: col.header,
        widthWeight: Math.max(10, Math.floor(100 / Math.max(1, exportCols.length))),
        align: col.align === 'end' ? 'end' : 'start',
      })),
      rows: sorted.map((row) =>
        exportCols.map((c) => String(c.exportValue ? c.exportValue(row) : c.accessor!(row) ?? '—'))
      ),
    });
    toast.success(
      language === 'ar' ? `تم تنزيل التقرير: ${filename}` : `Downloaded PDF report: ${filename}`
    );
  };

  const padY = theme.density === 'compact' ? 'py-2' : 'py-3';

  const showSearch = Boolean(searchAccessor) && !hideSearchInput;

  return (
    <div className="rounded-xl border border-border bg-card shadow-[var(--shadow-surface)] overflow-hidden">
      {(showSearch || toolbarRight || exportFilename) ? (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 px-5 py-3 no-print bg-[var(--surface-subtle)]/55">
          {showSearch ? (
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(0); }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder || (language === 'ar' ? 'بحث في الجدول' : 'Search table')}
                className="ps-8 pe-9 h-8 text-xs"
              />
              {query.length > 0 ? (
                <button
                  type="button"
                  onClick={() => { setQuery(''); setPage(0); }}
                  aria-label={language === 'ar' ? 'مسح البحث' : 'Clear search'}
                  className="absolute top-1/2 -translate-y-1/2 end-1.5 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          ) : (
            <div className="text-xs text-muted-foreground tabular-nums">
              {language === 'ar' ? `${sorted.length} سجل مطابق` : `${sorted.length} matching records`}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {toolbarRight}
            {exportFilename ? (
              <>
                <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handleExport}>
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>{t.exportCsv}</span>
                </Button>
                <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handleExportPdf}>
                  <FileText className="h-3.5 w-3.5" />
                  <span>PDF</span>
                </Button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-border/80 bg-[var(--surface-subtle)]/70">
              {columns.map((col) => {
                const isSorted = sortCol === col.id;
                const SortIcon = !isSorted ? ArrowUpDown : sortDir === 'asc' ? ArrowUp : ArrowDown;
                return (
                  <th key={col.id} className={cn('px-4 py-2.5 text-xs font-medium text-muted-foreground whitespace-nowrap', col.align === 'end' ? 'text-end' : col.align === 'center' ? 'text-center' : 'text-start')}>
                    {col.sortable && col.accessor ? (
                      <button type="button" onClick={() => toggleSort(col)} className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors cursor-pointer">
                        <span>{col.header}</span>
                        <SortIcon className="h-3 w-3 opacity-70" />
                      </button>
                    ) : col.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="p-4">
                  <IllustratedMessage
                    variant={effectiveQuery.trim().length > 0 ? 'search' : 'empty'}
                    title={t.noData}
                    description={
                      effectiveQuery.trim().length > 0
                        ? (language === 'ar' ? 'جرب تعديل كلمات البحث أو إزالة الفلاتر لعرض جميع السجلات.' : 'Try adjusting your search keywords or clearing filters.')
                        : undefined
                    }
                    action={
                      effectiveQuery.trim().length > 0 && (externalQuery === undefined || onExternalQueryChange) ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (externalQuery !== undefined) onExternalQueryChange?.('');
                            else setQuery('');
                            setPage(0);
                          }}
                        >
                          {language === 'ar' ? 'إعادة ضبط البحث' : 'Reset search'}
                        </Button>
                      ) : undefined
                    }
                    className="border-none py-8"
                  />
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr key={row.id} onClick={onRowClick ? () => onRowClick(row) : undefined} className={cn('border-b border-border last:border-b-0 transition-colors', onRowClick && 'cursor-pointer hover:bg-muted/45')}>
                  {columns.map((col) => (
                    <td key={col.id} className={cn('px-4 whitespace-nowrap', padY, col.align === 'end' ? 'text-end' : col.align === 'center' ? 'text-center' : 'text-start')}>{col.cell(row)}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {sorted.length > pageSize ? (
        <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-xs text-muted-foreground no-print">
          <div className="flex items-center gap-3 tabular-nums">
            <span>{safePage * pageSize + 1}–{Math.min(sorted.length, (safePage + 1) * pageSize)} / {sorted.length}</span>
            <span>{language === 'ar' ? `صفحة ${safePage + 1} من ${totalPages}` : `Page ${safePage + 1} of ${totalPages}`}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-9 min-w-9 sm:h-8 sm:min-w-8 px-2"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              aria-label={language === 'ar' ? 'الصفحة السابقة' : 'Previous page'}
            >
              {language === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 min-w-9 sm:h-8 sm:min-w-8 px-2"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              aria-label={language === 'ar' ? 'الصفحة التالية' : 'Next page'}
            >
              {language === 'ar' ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
