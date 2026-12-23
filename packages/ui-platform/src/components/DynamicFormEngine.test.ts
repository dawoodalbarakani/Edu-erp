import { describe, expect, it } from 'vitest';
import type { IrFieldDef } from '@momken/metadata';
import type { UiFieldBinding } from '../schema/ui-document';
import { buildZodSchemaForFields } from './DynamicFormEngine';

function schemaFor(required: boolean, requiredWhen?: string) {
  const bindings = [{ field: 'amount', requiredWhen }] as unknown as UiFieldBinding[];
  const fields = new Map([
    ['amount', {
      name: 'amount',
      fieldType: 'decimal',
      required,
      min: 1,
      max: 100,
    } as IrFieldDef],
  ]);
  return buildZodSchemaForFields(bindings, fields, 'en');
}

describe('DynamicFormEngine numeric validation', () => {
  it('treats a blank optional numeric input as absent instead of coercing it to zero', () => {
    const result = schemaFor(false).safeParse({ amount: '' });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.amount).toBeUndefined();
  });

  it('rejects a blank required numeric input', () => {
    expect(schemaFor(true).safeParse({ amount: '' }).success).toBe(false);
  });

  it('coerces valid numeric input and enforces model bounds', () => {
    expect(schemaFor(true).safeParse({ amount: '12.5' })).toMatchObject({
      success: true,
      data: { amount: 12.5 },
    });
    expect(schemaFor(true).safeParse({ amount: '0' }).success).toBe(false);
    expect(schemaFor(true).safeParse({ amount: '101' }).success).toBe(false);
  });
});

describe('DynamicFormEngine conditional required validation', () => {
  it('requires a field when its safe visibility condition evaluates to true', () => {
    const schema = schemaFor(false, 'record.requiresAmount == true');
    expect(schema.safeParse({ amount: '', requiresAmount: true }).success).toBe(false);
    expect(schema.safeParse({ amount: '25', requiresAmount: true }).success).toBe(true);
  });

  it('keeps the field optional when its condition evaluates to false', () => {
    const schema = schemaFor(false, 'record.requiresAmount == true');
    expect(schema.safeParse({ amount: '', requiresAmount: false }).success).toBe(true);
  });
});
