import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LovField, type LovOption } from '@manara/ui';

const options: LovOption[] = [
  { id: 'student-001', label: 'Ahmed Ali', description: 'Grade 6 · Section A' },
  { id: 'student-002', label: 'Sara Omar', description: 'Grade 7 · Section B' },
  { id: 'student-003', label: 'Mona Saleh', disabled: true },
];

describe('LovField', () => {
  it('stores the stable option id and displays its label', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<LovField label="Student" value={null} options={options} onValueChange={onValueChange} />);
    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByText('Ahmed Ali'));
    expect(onValueChange).toHaveBeenCalledWith(options[0]);
  });

  it('filters by label and ignores disabled options', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<LovField label="Student" value={null} options={options} onValueChange={onValueChange} />);
    await user.click(screen.getByRole('combobox'));
    await user.type(screen.getByPlaceholderText('Search…'), 'Sara');
    expect(await screen.findByText('Sara Omar')).toBeInTheDocument();
    expect(screen.queryByText('Ahmed Ali')).not.toBeInTheDocument();
    await user.clear(screen.getByPlaceholderText('Search…'));
    await user.click(await screen.findByText('Mona Saleh'));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('preserves the current value when dismissed with Escape', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<LovField label="Student" value="student-001" selectedLabel="Ahmed Ali" options={options} onValueChange={onValueChange} />);
    await user.click(screen.getByRole('combobox'));
    fireEvent.keyDown(screen.getByPlaceholderText('Search…'), { key: 'Escape' });
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false'));
    expect(screen.getByRole('combobox')).toHaveTextContent('Ahmed Ali');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('clears the selection through a separate accessible action', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<LovField label="Student" value="student-001" selectedLabel="Ahmed Ali" options={options} onValueChange={onValueChange} clearable />);
    await user.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onValueChange).toHaveBeenCalledWith(null);
  });
  it('supports cancellable remote search', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn(async (_query: string, _signal: AbortSignal) => [options[1]]);
    render(<LovField label="Student" value={null} onValueChange={vi.fn()} onSearch={onSearch} />);

    await user.click(screen.getByRole('combobox'));
    expect(await screen.findByText('Sara Omar')).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await waitFor(() => expect(onSearch.mock.calls[0]?.[1].aborted).toBe(true));
  });

  it('sets right-to-left direction on the lookup surface', () => {
    const { container } = render(
      <LovField label="الطالب" value={null} options={options} onValueChange={vi.fn()} dir="rtl" />
    );
    expect(container.firstElementChild).toHaveAttribute('dir', 'rtl');
  });

});