import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LovField, type LovOption } from './lov-field';

const options: LovOption[] = [
  { id: 'student-001', label: 'Ahmed Ali', description: 'Grade 6 · Section A' },
  { id: 'student-002', label: 'Sara Omar', description: 'Grade 7 · Section B' },
  { id: 'student-003', label: 'Mona Saleh', disabled: true },
];

describe('LovField', () => {
  it('stores the stable option id and displays its label', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <LovField
        label="Student"
        value={null}
        options={options}
        onValueChange={onValueChange}
      />
    );

    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByText('Ahmed Ali'));

    expect(onValueChange).toHaveBeenCalledWith(options[0]);
  });

  it('filters by the human-readable label and ignores disabled options', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <LovField
        label="Student"
        value={null}
        options={options}
        onValueChange={onValueChange}
      />
    );

    await user.click(screen.getByRole('combobox'));
    await user.type(screen.getByRole('textbox', { name: 'Search…' }), 'Sara');

    expect(await screen.findByText('Sara Omar')).toBeInTheDocument();
    expect(screen.queryByText('Ahmed Ali')).not.toBeInTheDocument();

    await user.clear(screen.getByRole('textbox', { name: 'Search…' }));
    expect(await screen.findByText('Mona Saleh')).toBeInTheDocument();
    await user.click(screen.getByText('Mona Saleh'));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('preserves the current value when the lookup is dismissed with Escape', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <LovField
        label="Student"
        value="student-001"
        selectedLabel="Ahmed Ali"
        options={options}
        onValueChange={onValueChange}
      />
    );

    await user.click(screen.getByRole('combobox'));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search…' }), { key: 'Escape' });

    await waitFor(() => expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false'));
    expect(screen.getByRole('combobox')).toHaveTextContent('Ahmed Ali');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('supports clearing without nesting interactive controls', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <LovField
        label="Student"
        value="student-001"
        selectedLabel="Ahmed Ali"
        options={options}
        onValueChange={onValueChange}
        clearable
      />
    );

    await user.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onValueChange).toHaveBeenCalledWith(null);
  });
});
