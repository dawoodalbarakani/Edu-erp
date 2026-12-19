'use client';

import * as React from 'react';
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Search, SlidersHorizontal } from 'lucide-react';
import { escapeSafeCsv } from '@momken/shared';
import { Button, Input, cn } from '@manara/ui';

export interface ListEngineColumn<T> {
  id: string;
  header: string;
  accessorKey?: keyof T & string;
  cell?: (row: T) => React.ReactNode;
  sortable?: boolean;
}

export function DynamicListEngine<T extends Record<string, unknown>>({
  data,
  columns,
  language,
  searchPlaceholder,
  exportFilename,
  pageSize = 10,
  onRowClick,
}: {
  data: T[];
  columns: ListEngineColumn<T>[];
  language: 'ar' | 'en';
  searchPlaceholder?: string;
  exportFilename?: string;
  pageSize?: number;
  onRowClick?: (row: T) => void;
}) {
  const [globalFilter, setGlobalFilter] = React.useState('');
  const [density, setDensity] = React.useState<'compact' | 'comfortable'>('comfortable');

  const tableColumns = React.useMemo<LegacyColumnDef<T>[]>(
    () =>
      columns.map((col) => ({
        id: col.id,
        accessorFn: (row) => (col.accessorKey ? row[col.accessorKey] : row[col.id]),
        header: col.header,
        enableSorting: col.sortable !== false,
        cell: (info) => (col.cell ? col.cell(info.row.original) : String(info.getValue() ?? '—')),
      })),
    [columns]
  );

  const table = useLegacyTable({
    data,
    columns: tableColumns,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize } },
  });

  const handleExportCsv = () => {
    const headers = columns.map((c) => escapeSafeCsv(c.header)).join(',');
    const rows = table.getFilteredRowModel().rows.map((r) =>
      columns.map((c) => escapeSafeCsv(r.original[c.accessorKey || c.id])).join(',')
    );
    const blob = new Blob([`\uFEFF${[headers, ...rows].join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFilename || 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const padY = density === 'compact' ? 'py-2' : 'py-3';

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={globalFilter}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setGlobalFilter(e.target.value)}
            placeholder={searchPlaceholder || (language === 'ar' ? 'بحث...' : 'Search...')}
            className="ps-8 h-8 text-xs"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2.5 text-xs"
            onClick={() => setDensity((d) => (d === 'compact' ? 'comfortable' : 'compact'))}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{density === 'compact' ? (language === 'ar' ? 'مضغوط' : 'Compact') : language === 'ar' ? 'مريح' : 'Comfort'}</span>
          </Button>
          {exportFilename ? (
            <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-border bg-muted/40">
                {hg.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const SortIcon = !sorted ? ArrowUpDown : sorted === 'asc' ? ArrowUp : ArrowDown;
                  return (
                    <th key={header.id} className="px-4 py-2.5 text-start text-xs font-medium text-muted-foreground whitespace-nowrap">
                      {header.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1.5 hover:text-foreground cursor-pointer"
                        >
                          <span>{String(header.column.columnDef.header ?? '')}</span>
                          <SortIcon className="h-3 w-3 opacity-70" />
                        </button>
                      ) : (
                        String(header.column.columnDef.header ?? '')
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  {language === 'ar' ? 'لا توجد سجلات.' : 'No records found.'}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={cn('border-b border-border last:border-b-0', onRowClick && 'cursor-pointer hover:bg-muted/45')}
                >
                  {row.getVisibleCells().map((cell) => {
                    const def = columns.find((c) => c.id === cell.column.id);
                    return (
                      <td key={cell.id} className={cn('px-4 whitespace-nowrap', padY)}>
                        {def?.cell ? def.cell(row.original) : String(cell.getValue() ?? '—')}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {table.getPageCount() > 1 ? (
        <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {table.getState().pagination.pageIndex + 1} / {table.getPageCount()}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
              {language === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </Button>
            <Button variant="outline" size="sm" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
              {language === 'ar' ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
