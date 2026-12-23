import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LovField, type LovOption } from '@manara/ui';

const branches: LovOption[] = [
  { value: 'br-riyadh', labelEn: 'Riyadh Main Campus', labelAr: 'مقر الرياض الرئيسي', descriptionEn: 'Riyadh · Saudi Arabia' },
  { value: 'br-jeddah', labelEn: 'Jeddah International', labelAr: 'فرع جدة الدولي', descriptionEn: 'Jeddah · Saudi Arabia' },
];

describe('LovField', () => {
  it('opens a searchable record group and returns the selected key', () => {
    const onChange = vi.fn();
    render(<LovField value="" options={branches} language="en" label="Default branch" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Search Default branch' }));
    const search = screen.getByPlaceholderText('Search by code, name, or description...');
    fireEvent.change(search, { target: { value: 'jeddah' } });

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Jeddah International' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Riyadh Main Campus' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Jeddah International' }));
    expect(onChange).toHaveBeenCalledWith('br-jeddah', branches[1]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the selected value and supports clearing it', () => {
    const onChange = vi.fn();
    render(<LovField value="br-riyadh" options={branches} language="ar" label="الفرع" onChange={onChange} />);

    expect(screen.getByText('مقر الرياض الرئيسي')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'مسح القيمة' }));
    expect(onChange).toHaveBeenCalledWith('', null);
  });
});

it('enforces the minimum query length for remote record groups', async () => {
  const loadOptions = vi.fn(async () => branches);
  render(<LovField value="" loadOptions={loadOptions} minQueryLength={2} language="en" label="Student" onChange={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Search Student' }));
  expect(screen.getByText('Enter at least 2 characters to search.')).toBeTruthy();
  expect(loadOptions).not.toHaveBeenCalled();
  fireEvent.change(screen.getByPlaceholderText('Search by code, name, or description...'), { target: { value: 'ab' } });
  expect(await screen.findByRole('button', { name: 'Riyadh Main Campus' })).toBeTruthy();
  expect(loadOptions).toHaveBeenCalledWith('ab', expect.any(AbortSignal));
});

it('supports sorting record-group columns', () => {
  render(<LovField value="" options={branches} language="en" label="Branch" onChange={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Search Branch' }));
  const nameHeader = screen.getByRole('columnheader', { name: /Name/ });
  expect(nameHeader.getAttribute('aria-sort')).toBe('ascending');
  fireEvent.click(within(nameHeader).getByRole('button'));
  expect(nameHeader.getAttribute('aria-sort')).toBe('descending');
});
