import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErpProvider, useErp } from '@/components/erp/store';
import { DataTable, type DataColumn } from '@/components/erp/data-table';

type Row = { id: string; name: string };
const rows: Row[] = [
  { id: 'r1', name: 'Amal' },
  { id: 'r2', name: 'Bashir' },
  { id: 'r3', name: 'Celine' },
];
const columns: DataColumn<Row>[] = [
  { id: 'name', header: 'Name', accessor: (row) => row.name, cell: (row) => row.name },
];

function EnglishBridge({ children }: { children: React.ReactNode }) {
  const { setLanguage } = useErp();
  React.useEffect(() => setLanguage('en'), [setLanguage]);
  return <>{children}</>;
}

function renderTable(props: Partial<React.ComponentProps<typeof DataTable<Row>>> = {}) {
  return render(
    <ErpProvider>
      <EnglishBridge>
        <DataTable data={rows} columns={columns} pageSize={2} enableRowSelection selectionLabelAccessor={(row) => row.name} {...props} />
      </EnglishBridge>
    </ErpProvider>
  );
}

describe('DataTable bulk row selection', () => {
  it('selects individual rows and all rows on the current page', async () => {
    const user = userEvent.setup();
    const onSelectedRowIdsChange = vi.fn();
    renderTable({ onSelectedRowIdsChange });

    await user.click(screen.getByRole('checkbox', { name: 'Select Amal' }));
    expect(onSelectedRowIdsChange).toHaveBeenLastCalledWith(['r1']);
    expect(screen.getByText('1 selected')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }));
    expect(onSelectedRowIdsChange).toHaveBeenLastCalledWith(['r1', 'r2']);
  });

  it('preserves selections across pagination', async () => {
    const user = userEvent.setup();
    const onSelectedRowIdsChange = vi.fn();
    renderTable({ onSelectedRowIdsChange, defaultSelectedRowIds: ['r1'] });

    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByRole('checkbox', { name: 'Select Celine' })).toBeInTheDocument();
    expect(screen.getByText('1 selected')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Select Celine' }));
    expect(onSelectedRowIdsChange).toHaveBeenLastCalledWith(['r1', 'r3']);
    expect(screen.getByText('2 selected')).toBeInTheDocument();
  });

  it('supports controlled selection and clearing selected IDs through the callback', async () => {
    const user = userEvent.setup();
    const onSelectedRowIdsChange = vi.fn();
    renderTable({ selectedRowIds: ['r2'], onSelectedRowIdsChange });

    expect(screen.getByText('1 selected')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Select Bashir' }));
    expect(onSelectedRowIdsChange).toHaveBeenCalledWith([]);
  });
});
