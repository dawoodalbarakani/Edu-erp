import assert from 'node:assert/strict';
import test from 'node:test';
import { defineDataBlock, defineControlBlock, getCurrentRecord, masterValueChanged, navigateRecords, resetDetailBlock, runBlockTrigger, validateFormItem, type FormItem } from './form-blocks';

test('distinguishes data blocks from control blocks', () => {
  const data = defineDataBlock({ id: 'STUDENTS', items: [], records: [{ id: '1' }] });
  const control = defineControlBlock({ id: 'SEARCH', items: [{ name: 'query', kind: 'control' }] });
  assert.equal(data.kind, 'data'); assert.equal(control.kind, 'control'); assert.equal(data.currentIndex, 0);
});
test('record navigation is bounded and handles empty blocks', () => {
  const block = defineDataBlock({ id: 'STUDENTS', items: [], records: [{ id: '1' }, { id: '2' }] });
  assert.equal(getCurrentRecord(navigateRecords(block, 'last'))?.id, '2');
  assert.equal(navigateRecords(block, 'next').currentIndex, 1);
  assert.equal(navigateRecords(block, 'previous').currentIndex, 0);
  assert.equal(navigateRecords(block, 'first').currentIndex, 0);
  assert.equal(defineDataBlock({ id: 'EMPTY', items: [], records: [] }).currentIndex, -1);
});
test('validates required values and invokes WHEN-VALIDATE-ITEM before validators', async () => {
  const events: string[] = [];
  const item: FormItem = { name: 'studentCode', kind: 'data', required: true,
    triggers: { whenValidateItem: [() => { events.push('trigger'); }] },
    validators: [() => { events.push('validator'); return 'Invalid code'; }] };
  const block = defineDataBlock({ id: 'STUDENTS', items: [item], records: [] });
  const result = await validateFormItem(block, item, { studentCode: '' });
  assert.deepEqual(events, ['trigger', 'validator']);
  assert.deepEqual(result.errors, ['This field is required', 'Invalid code']);
  assert.equal(result.valid, false);
});
test('runs record lifecycle triggers in registration order', async () => {
  const events: string[] = [];
  const item: FormItem = { name: 'id', kind: 'data', triggers: { whenNewRecordInstance: [() => { events.push('first'); }, async () => { events.push('second'); }] } };
  const block = defineDataBlock({ id: 'STUDENTS', items: [item], records: [] });
  await runBlockTrigger(block, item, 'whenNewRecordInstance', { id: 'new' });
  assert.deepEqual(events, ['first', 'second']);
});
test('master-detail relation reacts only to its configured master item and clears detail records', () => {
  const relation = { masterBlockId: 'STUDENTS', masterItem: 'id', detailBlockId: 'INVOICES', detailForeignKey: 'studentId' };
  assert.equal(masterValueChanged(relation, 'STUDENTS', 'id', '1', '2'), true);
  assert.equal(masterValueChanged(relation, 'STUDENTS', 'name', 'A', 'B'), false);
  const detail = defineDataBlock({ id: 'INVOICES', items: [], records: [{ id: 'INV-1' }] });
  const reset = resetDetailBlock(detail, relation);
  assert.deepEqual(reset.records, []); assert.equal(reset.currentIndex, -1);
});
