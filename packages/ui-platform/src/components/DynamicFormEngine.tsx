'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { evaluateSafeExpression, type IrFieldDef } from '@momken/metadata';
import { Button, Input, Label, NativeSelect, Switch, Textarea, cn } from '@manara/ui';
import type { UiFieldBinding } from '../schema/ui-document';

export function buildZodSchemaForFields(
  bindings: UiFieldBinding[],
  fieldMap: Map<string, IrFieldDef>,
  language: 'ar' | 'en'
) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const b of bindings) {
    const meta = fieldMap.get(b.field);
    const req = Boolean(meta?.required);
    const type = meta?.fieldType ?? 'string';
    if (type === 'boolean') {
      shape[b.field] = z.boolean().optional();
    } else if (type === 'integer' || type === 'decimal') {
      let numSchema = z.coerce.number();
      if (meta?.min !== undefined) numSchema = numSchema.min(meta.min);
      if (meta?.max !== undefined) numSchema = numSchema.max(meta.max);
      const numericValue = req ? numSchema : numSchema.optional();
      shape[b.field] = z.preprocess(
        (value) => (value === '' || value === null || value === undefined ? undefined : value),
        numericValue
      );
    } else {
      const msg = language === 'ar' ? 'هذا الحقل مطلوب' : 'This field is required';
      let str = z.string();
      if (req) str = str.min(1, msg);
      if (meta?.maxLength) str = str.max(meta.maxLength);
      shape[b.field] = req ? str : str.optional();
    }
  }
  return z.object(shape).superRefine((values, context) => {
    for (const binding of bindings) {
      if (!binding.requiredWhen) continue;
      try {
        const isRequired = Boolean(evaluateSafeExpression(binding.requiredWhen, { record: values }));
        const value = values[binding.field];
        if (isRequired && (value === undefined || value === null || value === '')) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: [binding.field],
            message: language === 'ar' ? 'هذا الحقل مطلوب' : 'This field is required',
          });
        }
      } catch {
        // Invalid conditional expressions are handled by UI document validation.
      }
    }
  });
}

export function DynamicFormEngine({
  fields,
  modelFields,
  defaultValues = {},
  language,
  columns = 2,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  fields: UiFieldBinding[];
  modelFields: IrFieldDef[];
  defaultValues?: Record<string, unknown>;
  language: 'ar' | 'en';
  columns?: 1 | 2;
  submitLabel?: string;
  onCancel?: () => void;
  onSubmit: (values: Record<string, unknown>) => void;
}) {
  const fieldMap = React.useMemo(() => {
    const map = new Map<string, IrFieldDef>();
    for (const f of modelFields) map.set(f.name, f);
    return map;
  }, [modelFields]);

  const formSchema = React.useMemo(
    () => buildZodSchemaForFields(fields, fieldMap, language),
    [fields, fieldMap, language]
  );

  const form = useForm<Record<string, unknown>>({
    resolver: zodResolver(formSchema) as never,
    defaultValues,
  });

  const serializedDefaults = React.useMemo(() => JSON.stringify(defaultValues), [defaultValues]);
  React.useEffect(() => {
    try {
      form.reset(JSON.parse(serializedDefaults) as Record<string, unknown>);
    } catch {
      // ignore non-serializable defaults
    }
  }, [form, serializedDefaults]);

  const watchedValues = form.watch();
  const formId = React.useId();

  return (
    <form onSubmit={form.handleSubmit((data) => onSubmit(data))} className="space-y-4">
      <div className={cn('grid gap-4', columns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1')}>
        {fields.map((binding) => {
          const meta = fieldMap.get(binding.field);
          if (binding.visibleWhen) {
            try {
              const visible = Boolean(evaluateSafeExpression(binding.visibleWhen, { record: watchedValues }));
              if (!visible) return null;
            } catch {
              return null;
            }
          }

          let isReadonly = Boolean(meta?.readonly);
          if (binding.readonlyWhen) {
            try {
              isReadonly = isReadonly || Boolean(evaluateSafeExpression(binding.readonlyWhen, { record: watchedValues }));
            } catch {
              // ignore invalid expression preview
            }
          }

          const label =
            (language === 'ar' ? binding.labelAr || meta?.labelAr : binding.labelEn || meta?.labelEn) ||
            binding.field;
          const placeholder = language === 'ar' ? binding.placeholderAr : binding.placeholderEn;
          const widget =
            binding.widget ||
            (meta?.fieldType === 'boolean'
              ? 'switch'
              : meta?.fieldType === 'selection'
                ? 'select'
                : meta?.fieldType === 'text'
                  ? 'textarea'
                  : meta?.fieldType === 'integer' || meta?.fieldType === 'decimal'
                    ? 'number'
                    : meta?.fieldType === 'date'
                      ? 'date'
                      : 'text');

          const errorMsg = form.formState.errors[binding.field]?.message as string | undefined;
          const fieldId = `${formId}-${binding.field}`;
          const errorId = `${fieldId}-error`;

          if (widget === 'switch') {
            return (
              <div
                key={binding.field}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-md border border-border px-3.5 py-2.5 bg-muted/20',
                  binding.colSpan === 2 && columns === 2 && 'sm:col-span-2'
                )}
              >
                <span className="text-xs font-medium text-foreground">{label}</span>
                <Switch
                  checked={Boolean(watchedValues[binding.field])}
                  disabled={isReadonly}
                  onCheckedChange={(checked: boolean) => form.setValue(binding.field, checked, { shouldDirty: true })}
                  aria-label={label}
                />
              </div>
            );
          }

          return (
            <div key={binding.field} className={cn(binding.colSpan === 2 && columns === 2 && 'sm:col-span-2')}>
              <Label htmlFor={fieldId}>
                {label}
                {meta?.required ? <span className="text-destructive ms-1">*</span> : null}
              </Label>
              {widget === 'select' ? (
                <NativeSelect
                  disabled={isReadonly}
                  {...form.register(binding.field)}
                  id={fieldId}
                  aria-label={label}
                  aria-invalid={Boolean(errorMsg)}
                  aria-describedby={errorMsg ? errorId : undefined}
                >
                  <option value="">{language === 'ar' ? 'اختر...' : 'Select...'}</option>
                  {(meta?.options ?? []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {language === 'ar' ? opt.labelAr : opt.labelEn}
                    </option>
                  ))}
                </NativeSelect>
              ) : widget === 'textarea' ? (
                <Textarea
                  readOnly={isReadonly}
                  placeholder={placeholder}
                  id={fieldId}
                  aria-invalid={Boolean(errorMsg)}
                  aria-describedby={errorMsg ? errorId : undefined}
                  {...form.register(binding.field)}
                />
              ) : (
                <Input
                  type={widget === 'number' || widget === 'currency' ? 'number' : widget === 'date' ? 'date' : widget === 'email' ? 'email' : 'text'}
                  readOnly={isReadonly}
                  placeholder={placeholder}
                  id={fieldId}
                  aria-invalid={Boolean(errorMsg)}
                  aria-describedby={errorMsg ? errorId : undefined}
                  {...form.register(binding.field)}
                />
              )}
              {errorMsg ? <p id={errorId} role="alert" className="mt-1 text-[11px] text-destructive">{errorMsg}</p> : null}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            {language === 'ar' ? 'إلغاء' : 'Cancel'}
          </Button>
        ) : null}
        <Button type="submit">{submitLabel || (language === 'ar' ? 'حفظ' : 'Save')}</Button>
      </div>
    </form>
  );
}
