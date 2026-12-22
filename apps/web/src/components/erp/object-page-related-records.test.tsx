import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ObjectPageRelatedRecords, type RelatedRecordItem } from '@manara/ui';

const records: RelatedRecordItem[] = [
  {
    id: 'invoice-1042',
    title: 'Invoice INV-1042',
    subtitle: 'Tuition · Term 1',
    reference: 'INV-1042',
    status: { label: 'Overdue', tone: 'warning' },
    metadata: [{ label: 'Amount', value: '1,250.00 SAR', dir: 'ltr' }],
  },
];

describe('ObjectPageRelatedRecords', () => {
  it('renders related records with status and metadata', () => {
    render(<ObjectPageRelatedRecords records={records} language="en" />);

    expect(screen.getByRole('region', { name: 'Related records' })).toBeTruthy();
    expect(screen.getByText('Invoice INV-1042')).toBeTruthy();
    expect(screen.getByText('Overdue')).toBeTruthy();
    expect(screen.getByText('1,250.00 SAR')).toBeTruthy();
  });

  it('opens a record when the row is actionable', () => {
    const onOpen = vi.fn();
    render(<ObjectPageRelatedRecords records={records} language="en" onOpen={onOpen} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open related record: Invoice INV-1042' }));

    expect(onOpen).toHaveBeenCalledWith(records[0]);
  });

  it('provides an Arabic empty state without an inert action', () => {
    render(<ObjectPageRelatedRecords records={[]} language="ar" />);

    expect(screen.getByRole('region', { name: 'السجلات المرتبطة' })).toBeTruthy();
    expect(screen.getByText('لا توجد سجلات مرتبطة بهذا الملف.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
