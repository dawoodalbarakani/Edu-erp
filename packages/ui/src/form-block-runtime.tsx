'use client';

import * as React from 'react';
import { DynamicForm, type DynamicFormField } from './components/dynamic-ui';
import { FormBlockNavigation } from './form-block-navigation';
import {
  masterValueChanged,
  runBlockTrigger,
  validateFormItem,
  type DataBlock,
  type FormLanguage,
  type FormRecord,
  type MasterDetailRelation,
  type RecordNavigation,
} from './form-blocks';
import type { LovRegistry } from './lov-registry';

export interface FormBlockRuntimeProps {
  block: DataBlock;
  record: FormRecord;
  schema: DynamicFormField[];
  language: FormLanguage;
  onRecordChange: (nextRecord: FormRecord) => void;
  onRecordCommit: (record: FormRecord) => void | Promise<void>;
  onNavigate?: (action: RecordNavigation, nextBlock: DataBlock) => void;
  onMasterDetailChange?: (relation: MasterDetailRelation, nextMasterValue: unknown) => void;
  lovRegistry?: LovRegistry;
  /** Current Forms operation; controls only client-side item availability. */
  mode?: 'insert' | 'update' | 'query';
  submitLabel?: string;
  cancelLabel?: string;
  onCancel?: () => void;
}

/**
 * Binds declarative DynamicForm fields to an Oracle Forms-inspired Data Block.
 * All persistence and authorization remain the responsibility of the API.
 */
export function FormBlockRuntime({
  block,
  record,
  schema,
  language,
  onRecordChange,
  onRecordCommit,
  onNavigate,
  onMasterDetailChange,
  lovRegistry,
  mode = 'update',
  submitLabel,
  cancelLabel,
  onCancel,
}: FormBlockRuntimeProps) {
  const [validationErrors, setValidationErrors] = React.useState<string[]>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const recordRef = React.useRef<FormRecord>(record);

  React.useEffect(() => {
    recordRef.current = record;
  }, [record]);

  const handleChange = (name: string, value: string | number | boolean) => {
    const currentRecord = recordRef.current;
    const previousValue = currentRecord[name];
    const nextRecord = { ...currentRecord, [name]: value };
    recordRef.current = nextRecord;
    onRecordChange(nextRecord);

    const relation = block.masterDetail;
    if (
      relation &&
      onMasterDetailChange &&
      masterValueChanged(relation, block.id, name, previousValue, value)
    ) {
      onMasterDetailChange(relation, value);
    }
    setValidationErrors([]);
  };

  const runtimeSchema = schema.map((field) => {
    const item = block.items.find((candidate) => candidate.name === field.name);
    const operationAllowed = !item || mode === 'query' || (mode === 'insert' ? item.insertAllowed !== false : item.updateAllowed !== false);
    const itemEditable = operationAllowed && !item?.readOnly && mode !== 'query';
    return { ...field, required: itemEditable && (field.required || item?.required), readOnly: field.readOnly || item?.readOnly || mode === 'query', disabled: field.disabled || !operationAllowed, formatMask: field.formatMask || item?.formatMask };
  });

  const handleNavigate = (action: RecordNavigation, nextBlock: DataBlock) => {
    onNavigate?.(action, nextBlock);
  };

  const handleSubmit = async (values: Record<string, string | number | boolean>) => {
    if (submitting || mode === 'query') return;
    setSubmitting(true);
    setValidationErrors([]);
    const submittedRecord: FormRecord = { ...recordRef.current, ...values };
    recordRef.current = submittedRecord;
    try {
      const errors: string[] = [];
      for (const field of runtimeSchema) {
        const item = block.items.find((candidate) => candidate.name === field.name);
        if (!item || item.kind !== 'data' || item.readOnly || mode === 'query' || (mode === 'insert' && item.insertAllowed === false) || (mode === 'update' && item.updateAllowed === false)) continue;
        const result = await validateFormItem(block, item, submittedRecord, language);
        errors.push(...result.errors.map((message) => `${field.labelEn}: ${message}`));
      }
      if (errors.length > 0) {
        setValidationErrors(errors);
        return;
      }

      for (const item of block.items) {
        if (item.kind === 'data') {
          await runBlockTrigger(block, item, 'whenRecordCommit', submittedRecord, language);
        }
      }
      await onRecordCommit(submittedRecord);
    } catch (error) {
      setValidationErrors([
        error instanceof Error
          ? error.message
          : language === 'ar' ? 'تعذر التحقق من السجل' : 'Record validation failed',
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-4" data-form-block={block.id}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {block.id}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {language === 'ar' ? 'كتلة بيانات' : 'Data Block'}
          </div>
        </div>
        <FormBlockNavigation
          block={block}
          language={language}
          onNavigate={handleNavigate}
        />
      </div>

      {validationErrors.length > 0 ? (
        <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          <ul className="list-disc space-y-1 ps-5">
            {validationErrors.map((message, index) => <li key={index}>{message}</li>)}
          </ul>
        </div>
      ) : null}

      <DynamicForm
        schema={runtimeSchema}
        values={record as Record<string, string | number | boolean>}
        onChange={handleChange}
        onSubmit={(values) => { void handleSubmit(values); }}
        onCancel={onCancel}
        language={language}
        submitLabel={submitting
          ? language === 'ar' ? 'جارٍ الحفظ…' : 'Saving…'
          : submitLabel}
        cancelLabel={cancelLabel}
        lovRegistry={lovRegistry}
      />
    </section>
  );
}
