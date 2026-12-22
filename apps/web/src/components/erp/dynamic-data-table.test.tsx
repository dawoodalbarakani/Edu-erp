import * as React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DynamicDataTable, type DynamicTableColumn } from '@manara/ui';

type Row = { id: string; name: string; amount: number };

const rows: Row[] = [
  { id: 'stu-001', name: 'Amina', amount: 120 },
  { id: 'stu-002', name: 'Khalid', amount: 90 },
  { id: 'stu-003', name: 'Mariam', amount: 150 },
];

const columns: DynamicTableColumn<Row>[] = [
  { id: 'name', header: 'Student', accessor: (row) => row.name, sortable: true, cell: (row) => row.name },
  { id: 'amount', header: 'Balance', accessor: (row) => row.amount, sortable: true, align: 'end', cell: (row) => row.amount },
];

describe('DynamicDataTable enterprise interactions', () => {
  it('selects the visible page and exposes caller-provided bulk actions', () => {
    const onSelectionChange = vi.fn();
    render(
      <DynamicDataTable
        data={rows}
        columns={columns}
        language="en"
        selectable
        pageSize={2}
        onSelectionChange={onSelectionChange}
        bulkActions={(selectedRows) => <button type="button">Archive {selectedRows.length}</button>}
      />
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }));

    expect(screen.getByText('2 selected')).toBeTruthy();
    expect(onSelectionChange).toHaveBeenLastCalledWith(['stu-001', 'stu-002']);
    expect(screen.getByRole('button', { name: 'Archive 2' })).toBeTruthy();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select row stu-001' }));
    expect(screen.getByText('1 selected')).toBeTruthy();
    expect(onSelectionChange).toHaveBeenLastCalledWith(['stu-002']);
  });

  it('sets accessible sort state when a sortable column is activated', () => {
    render(
      <DynamicDataTable
        data={rows}
        columns={columns}
        language="en"
      />
    );

    const studentHeader = screen.getByRole('columnheader', { name: /Student/ });
    fireEvent.click(within(studentHeader).getByRole('button', { name: /Student/ }));

    expect(studentHeader.getAttribute('aria-sort')).toBe('ascending');
  });

  it('renders the table empty state without breaking its column structure', () => {
    render(
      <DynamicDataTable
        data={[]}
        columns={columns}
        language="ar"
        selectable
      />
    );

    expect(screen.getByText('لا توجد سجلات مطابقة لمعايير البحث الحالية.')).toBeTruthy();
  });
});
