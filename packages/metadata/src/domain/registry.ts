import { ok, err, type Result } from '@momken/shared';
import type { DynamicRecordPayload, IrFieldDef, IrModelDef } from './types';
import { evaluateSafeExpression } from './expression-engine';
import { evaluateDomainInMemory, type DomainEvalContext, type DomainNode } from './domain-engine';

export class MetadataModelRegistry {
  private readonly models = new Map<string, IrModelDef>();
  private readonly dynamicRecords = new Map<string, DynamicRecordPayload[]>();

  registerModel(model: IrModelDef): void {
    const existing = this.models.get(model.code);
    if (!existing) {
      this.models.set(model.code, structuredClone(model));
      return;
    }
    const mergedFields = [...existing.fields];
    for (const f of model.fields) {
      if (!mergedFields.some((ef) => ef.name === f.name)) mergedFields.push(f);
    }
    this.models.set(model.code, { ...existing, ...model, fields: mergedFields });
  }

  addCustomField(modelCode: string, field: IrFieldDef): Result<IrModelDef> {
    const model = this.models.get(modelCode);
    if (!model) return err(`Model "${modelCode}" is not registered.`);
    if (!model.supportsCustomFields) return err(`Model "${modelCode}" does not permit custom fields.`);
    if (!/^[a-z][a-zA-Z0-9_]{1,48}$/.test(field.name)) {
      return err(`Invalid custom field name "${field.name}".`);
    }
    if (model.fields.some((f) => f.name === field.name)) {
      return err(`Field "${field.name}" already exists on "${modelCode}".`);
    }
    const updated: IrModelDef = {
      ...model,
      fields: [...model.fields, { ...field, isCustom: true }],
    };
    this.models.set(modelCode, updated);
    return ok(updated);
  }

  getModel(code: string): IrModelDef | undefined {
    return this.models.get(code);
  }

  listModels(): IrModelDef[] {
    return Array.from(this.models.values());
  }

  getAllowedFieldSet(modelCode: string): Set<string> {
    const model = this.models.get(modelCode);
    const set = new Set<string>(['id', 'tenantId', 'branchId', 'createdAt', 'updatedAt']);
    if (model) {
      for (const f of model.fields) set.add(f.name);
    }
    return set;
  }

  validateAndNormalizeRecord(
    modelCode: string,
    input: Record<string, unknown>,
    mode: 'create' | 'update',
    scope: Record<string, unknown> = {},
    modelOverride?: IrModelDef
  ): Result<Record<string, unknown>> {
    const model = modelOverride ?? this.models.get(modelCode);
    if (!model) return err(`Unknown model "${modelCode}".`);

    const normalized: Record<string, unknown> = {};
    for (const field of model.fields) {
      let value = input[field.name];
      if (value === undefined && mode === 'create') {
        if (field.defaultExpr) {
          value = evaluateSafeExpression(field.defaultExpr, { ...scope, record: input });
        } else if (field.defaultValue !== undefined) {
          value = field.defaultValue;
        }
      }

      if (value === undefined) {
        if (mode === 'create' && field.required) {
          return err(`Field "${field.name}" is required on "${modelCode}".`);
        }
        continue;
      }

      if (field.readonly && mode === 'update') {
        return err(`Field "${field.name}" is readonly.`);
      }

      if (field.fieldType === 'integer' || field.fieldType === 'decimal') {
        const num = Number(value);
        if (!Number.isFinite(num)) return err(`Field "${field.name}" must be numeric.`);
        if (field.fieldType === 'integer' && !Number.isInteger(num)) {
          return err(`Field "${field.name}" must be an integer.`);
        }
        if (field.min !== undefined && num < field.min) return err(`Field "${field.name}" below minimum (${field.min}).`);
        if (field.max !== undefined && num > field.max) return err(`Field "${field.name}" exceeds maximum (${field.max}).`);
        value = num;
      } else if (field.fieldType === 'boolean') {
        value = Boolean(value);
      } else if (field.fieldType === 'selection' && field.options?.length) {
        if (!field.options.some((opt) => opt.value === String(value))) {
          return err(`Invalid selection value "${String(value)}" for "${field.name}".`);
        }
      } else if ((field.fieldType === 'string' || field.fieldType === 'text') && field.maxLength) {
        if (String(value).length > field.maxLength) {
          return err(`Field "${field.name}" exceeds max length (${field.maxLength}).`);
        }
      }

      normalized[field.name] = value;
    }

    // Apply computed expressions safely after field validation
    for (const field of model.fields) {
      if (field.computedExpr) {
        normalized[field.name] = evaluateSafeExpression(field.computedExpr, {
          ...scope,
          record: { ...input, ...normalized },
        });
      }
    }

    return ok(normalized);
  }

  insertDynamicRecord(
    tenantId: string,
    modelCode: string,
    payload: Record<string, unknown>,
    scope: Record<string, unknown> = {},
    modelOverride?: IrModelDef
  ): Result<DynamicRecordPayload> {
    const validated = this.validateAndNormalizeRecord(modelCode, payload, 'create', scope, modelOverride);
    if (!validated.ok) return validated;
    const now = new Date().toISOString();
    const record: DynamicRecordPayload = {
      id: `dyn-${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 6)}`,
      tenantId,
      modelCode,
      branchId: typeof scope.branchId === 'string' ? scope.branchId : undefined,
      state: typeof scope.state === 'string' ? scope.state : 'draft',
      data: validated.value,
      createdAt: now,
      updatedAt: now,
    };
    const key = `${tenantId}:${modelCode}`;
    const list = this.dynamicRecords.get(key) ?? [];
    list.unshift(record);
    this.dynamicRecords.set(key, list);
    return ok(record);
  }

  queryDynamicRecords(
    tenantId: string,
    modelCode: string,
    domain?: DomainNode | null,
    context: DomainEvalContext = {}
  ): DynamicRecordPayload[] {
    const key = `${tenantId}:${modelCode}`;
    const list = this.dynamicRecords.get(key) ?? [];
    const allowed = this.getAllowedFieldSet(modelCode);
    if (!domain) return list;
    return list.filter((rec) =>
      evaluateDomainInMemory(domain, { id: rec.id, tenantId: rec.tenantId, ...rec.data }, context, allowed)
    );
  }
}
