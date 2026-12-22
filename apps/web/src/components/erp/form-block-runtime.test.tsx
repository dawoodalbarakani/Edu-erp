import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FormBlockRuntime, defineDataBlock, defineLovRegistry, type FormRecord, type DynamicFormField } from '@manara/ui';

const schema: DynamicFormField[] = [
  { name: 'studentId', labelEn: 'Student', labelAr: 'الطالب', type: 'lov', lovSource: 'sis.students' },
  { name: 'studentName', labelEn: 'Student name', labelAr: 'اسم الطالب', type: 'text' },
];

const registry = defineLovRegistry({
  'sis.students': {
    options: [{
      value: 'stu-01',
      labelEn: 'Student One',
      labelAr: 'الطالب الأول',
      returnValues: { studentName: 'Student One' },
    }],
  },
});

function Harness({ onCommit, onMasterDetailChange }: {
  onCommit: (record: FormRecord) => void;
  onMasterDetailChange: (relation: { masterBlockId: string; masterItem: string; detailBlockId: string; detailForeignKey: string }, value: unknown) => void;
}) {
  const [record, setRecord] = useState<FormRecord>({ studentId: '', studentName: '' });
  const block = defineDataBlock({
    id: 'STUDENTS',
    items: [
      { name: 'studentId', kind: 'data', required: true },
      { name: 'studentName', kind: 'data' },
    ],
    records: [record],
    masterDetail: { masterBlockId: 'STUDENTS', masterItem: 'studentId', detailBlockId: 'ENROLLMENTS', detailForeignKey: 'studentId' },
  });
  return <FormBlockRuntime
    block={block}
    record={record}
    schema={schema}
    language="en"
    lovRegistry={registry}
    onRecordChange={setRecord}
    onRecordCommit={onCommit}
    onMasterDetailChange={onMasterDetailChange}
  />;
}

describe('FormBlockRuntime', () => {
  it('disables items that are not allowed in the current operation', async () => {\n    const onCommit = vi.fn();\n    const onMasterDetailChange = vi.fn();\n    function RestrictedHarness() {\n      const [record, setRecord] = useState<FormRecord>({ studentId: '', studentName: '' });\n      const block = defineDataBlock({ id: 'STUDENTS', items: [\n        { name: 'studentId', kind: 'data', required: true, insertAllowed: false },\n        { name: 'studentName', kind: 'data', readOnly: true },\n      ], records: [record] });\n      return <FormBlockRuntime block={block} record={record} schema={schema} language="en" mode="insert" lovRegistry={registry} onRecordChange={setRecord} onRecordCommit={onCommit} />;\n    }\n    render(<RestrictedHarness />);\n    expect(screen.getByRole('button', { name: 'Search Student' })).toBeDisabled();\n    expect(screen.getByDisplayValue('')).toBeDisabled();\n    fireEvent.click(screen.getByRole('button', { name: 'Save' }));\n    await waitFor(() => expect(onCommit).toHaveBeenCalledWith({ studentId: '', studentName: '' }));\n  });\n\n  it('binds LOV return items, detects master changes, and commits the mapped record', async () => {
    const onCommit = vi.fn();
    const onMasterDetailChange = vi.fn();
    render(<Harness onCommit={onCommit} onMasterDetailChange={onMasterDetailChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Search Student' }));
    fireEvent.click(screen.getByRole('button', { name: 'Student One' }));

    await waitFor(() => expect(onMasterDetailChange).toHaveBeenCalledWith(
      expect.objectContaining({ masterBlockId: 'STUDENTS', detailBlockId: 'ENROLLMENTS' }),
      'stu-01',
    ));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onCommit).toHaveBeenCalledWith({ studentId: 'stu-01', studentName: 'Student One' }));
  });
});
