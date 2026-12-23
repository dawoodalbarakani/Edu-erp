/**
 * Oracle Forms-inspired block model for Manara Dynamic Forms.
 * Triggers are typed callbacks; arbitrary string evaluation is deliberately unsupported.
 */
export type FormScalar = string | number | boolean | null;
export type FormRecord = Record<string, unknown>;
export type FormLanguage = 'ar' | 'en';
export type FormTriggerName = 'whenValidateItem' | 'whenNewRecordInstance' | 'whenRecordCommit' | 'whenButtonPressed';
export interface FormItemContext { blockId: string; itemName: string; value: unknown; record: FormRecord; language: FormLanguage; }
export type FormValidator = (value: unknown, record: FormRecord) => string | null;
export type FormTrigger = (context: FormItemContext) => void | Promise<void>;
export interface FormItem {
  name: string;
  kind: 'data' | 'control';
  required?: boolean;
  readOnly?: boolean;
  insertAllowed?: boolean;
  updateAllowed?: boolean;
  formatMask?: string;
  validators?: FormValidator[];
  triggers?: Partial<Record<FormTriggerName, FormTrigger[]>>;
}
export interface DataBlock {
  kind: 'data'; id: string; items: FormItem[]; records: FormRecord[]; currentIndex: number;
  masterDetail?: MasterDetailRelation;
}
export interface ControlBlock { kind: 'control'; id: string; items: FormItem[]; }
export interface MasterDetailRelation {
  masterBlockId: string; masterItem: string; detailBlockId: string; detailForeignKey: string; clearOnMasterChange?: boolean;
}
export type FormBlock = DataBlock | ControlBlock;
export type RecordNavigation = 'first' | 'previous' | 'next' | 'last';
export interface ItemValidationResult { valid: boolean; errors: string[]; }

export function defineDataBlock(input: Omit<DataBlock, 'kind' | 'currentIndex'> & { currentIndex?: number }): DataBlock {
  const currentIndex = input.records.length === 0 ? -1 : Math.min(Math.max(input.currentIndex ?? 0, 0), input.records.length - 1);
  return { ...input, kind: 'data', currentIndex };
}
export function defineControlBlock(input: Omit<ControlBlock, 'kind'>): ControlBlock {
  return { ...input, kind: 'control' };
}
export function getCurrentRecord(block: DataBlock): FormRecord | null {
  return block.currentIndex < 0 ? null : block.records[block.currentIndex] ?? null;
}
export function navigateRecords(block: DataBlock, action: RecordNavigation): DataBlock {
  if (block.records.length === 0) return { ...block, currentIndex: -1 };
  const lastIndex = block.records.length - 1;
  const currentIndex = action === 'first' ? 0 : action === 'last' ? lastIndex
    : action === 'previous' ? Math.max(0, block.currentIndex - 1) : Math.min(lastIndex, block.currentIndex + 1);
  return { ...block, currentIndex };
}
export async function validateFormItem(block: DataBlock, item: FormItem, record: FormRecord, language: FormLanguage = 'en'): Promise<ItemValidationResult> {
  const value = record[item.name];
  const context: FormItemContext = { blockId: block.id, itemName: item.name, value, record, language };
  const errors: string[] = [];
  for (const trigger of item.triggers?.whenValidateItem ?? []) await trigger(context);
  if (item.required && (value === null || value === undefined || String(value).trim() === '')) {
    errors.push(language === 'ar' ? 'هذا الحقل مطلوب' : 'This field is required');
  }
  for (const validator of item.validators ?? []) {
    const error = validator(value, record);
    if (error) errors.push(error);
  }
  return { valid: errors.length === 0, errors };
}
export async function runBlockTrigger(block: FormBlock, item: FormItem, triggerName: FormTriggerName, record: FormRecord, language: FormLanguage = 'en'): Promise<void> {
  const context: FormItemContext = { blockId: block.id, itemName: item.name, value: record[item.name], record, language };
  for (const trigger of item.triggers?.[triggerName] ?? []) await trigger(context);
}
export function masterValueChanged(relation: MasterDetailRelation, changedBlockId: string, changedItemName: string, previousValue: unknown, nextValue: unknown): boolean {
  return relation.masterBlockId === changedBlockId && relation.masterItem === changedItemName && !Object.is(previousValue, nextValue);
}
export function resetDetailBlock(block: DataBlock, relation: MasterDetailRelation): DataBlock {
  if (block.id !== relation.detailBlockId || relation.clearOnMasterChange === false) return block;
  return { ...block, records: [], currentIndex: -1 };
}
