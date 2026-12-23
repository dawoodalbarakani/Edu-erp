import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LovField } from '@momken/ui-platform';

const options = [
  { code: 'STU-001', name: 'Ahmed Ali', grade: 'Grade 5' },
  { code: 'STU-002', name: 'Sara Omar', grade: 'Grade 6' },
];

describe('LovField', () => {
  it('opens a searchable list and returns the selected value and record', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <LovField
        options={options}
        value={null}
        onChange={onChange}
        getOptionValue={(option) => option.code}
        getOptionLabel={(option) => option.name}
        columns={[
          { key: 'code', label: 'Student ID' },
          { key: 'name', label: 'Student name' },
          { key: 'grade', label: 'Grade' },
        ]}
        label="Student"
        language="en"
      />
    );

    await user.click(screen.getByRole('button', { name: 'Student' }));
    const dialog = screen.getByRole('dialog', { name: 'Student' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Search values' }), 'Sara');

    expect(within(dialog).getByRole('button', { name: /STU-002 Sara Omar Grade 6/ })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Ahmed Ali/ })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /STU-002 Sara Omar Grade 6/ }));
    expect(onChange).toHaveBeenCalledWith('STU-002', options[1]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('clears a selected value when clear is requested', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <LovField
        options={options}
        value="STU-001"
        onChange={onChange}
        getOptionValue={(option) => option.code}
        getOptionLabel={(option) => option.name}
        columns={[{ key: 'code', label: 'ID' }, { key: 'name', label: 'Name' }]}
        label="Student"
        language="en"
      />
    );

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledWith(null, null);
  });
});
