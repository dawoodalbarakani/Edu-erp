'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import { Button, Input } from '@/components/ui/primitives';
import { buildCsvExport } from '@/lib/erp/domain';
import { cn } from '@/lib/utils';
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
  data, columns, searchPlaceholder, searchAccessor, onRowClick, toolbarRight, exportFilename, pageSize = 8,
}: {
  data: T[];
  columns: DataColumn<T>[];
  searchPlaceholder?: string;
  searchAccessor?: (row: T) => string;
  onRowClick?: (row: T) => void;
  toolbarRight?: React.ReactNode;
  exportFilename?: string;
  pageSize?: number;
}) {
  const { language, t, theme } = useErp();
  const [query, setQuery] = React.useState('');
  const [sortCol, setSortCol] = React.useState<string | null>(null);
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('asc');
  const [page, setPage] = React.useState(0);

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
    const csv = `\uFEFF${buildCsvExport(exportCols.map((c) => c.header), sorted.map((row) => exportCols.map((c) => (c.exportValue ? c.exportValue(row) : c.accessor!(row)))))}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFilename || 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const padY = theme.density === 'compact' ? 'py-2' : 'py-3';

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      {(searchAccessor || toolbarRight || exportFilename) ? (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-border px-4 py-3 no-print">
          {searchAccessor ? (
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2.5 h-4 w-4 text-muted-foreground" />
              <Input value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} placeholder={searchPlaceholder} className="ps-8" />
            </div>
          ) : <div />}
          <div className="flex flex-wrap items-center gap-2">
            {toolbarRight}
            {exportFilename ? (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" />
                <span>{t.exportCsv}</span>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted/40">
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
              <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-muted-foreground">{t.noData}</td></tr>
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
        <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground no-print">
          <span className="tabular-nums">{safePage * pageSize + 1}–{Math.min(sorted.length, (safePage + 1) * pageSize)} / {sorted.length}</span>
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
