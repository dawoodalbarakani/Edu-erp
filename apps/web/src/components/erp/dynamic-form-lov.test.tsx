import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DynamicForm, defineLovRegistry, MANARA_LOV_KEYS, type DynamicFormField } from '@manara/ui';

const schema: DynamicFormField[] = [{
  name: 'branchId',
  labelEn: 'Branch',
  labelAr: 'الفرع',
  type: 'lov',
  lovSource: MANARA_LOV_KEYS.branches,
}];

const registry = defineLovRegistry({
  [MANARA_LOV_KEYS.branches]: {
    permission: 'branches.read',
    options: [{
    value: 'br-01',
    labelEn: 'Main Campus',
    labelAr: 'المقر الرئيسي',
    returnValues: { branchName: 'Main Campus', branchCountry: 'Yemen' },
  }],
  },
});

describe('DynamicForm LOV integration', () => {
  it('returns the selected key and mapped values to related form items', () => {
    const onChange = vi.fn();
    render(
      <DynamicForm
        schema={schema}
        lovRegistry={registry}
        values={{ branchId: '', branchName: '', branchCountry: '' }}
        language="en"
        onChange={onChange}
        onSubmit={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Search Branch' }));
    fireEvent.click(screen.getByRole('button', { name: 'Main Campus' }));

    expect(onChange).toHaveBeenCalledWith('branchId', 'br-01');
    expect(onChange).toHaveBeenCalledWith('branchName', 'Main Campus');
    expect(onChange).toHaveBeenCalledWith('branchCountry', 'Yemen');
  });
});
