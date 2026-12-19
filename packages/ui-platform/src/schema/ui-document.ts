import { z } from 'zod';
import {
  parseExpression,
  validateDomainNode,
  type DomainNode,
  type IrModelDef,
} from '@momken/metadata';

export const uiFieldBindingSchema = z.object({
  field: z.string().min(1),
  labelEn: z.string().optional(),
  labelAr: z.string().optional(),
  widget: z.enum(['text', 'number', 'email', 'date', 'select', 'switch', 'textarea', 'badge', 'currency']).optional(),
  colSpan: z.union([z.literal(1), z.literal(2)]).optional(),
  visibleWhen: z.string().optional(),
  readonlyWhen: z.string().optional(),
  requiredWhen: z.string().optional(),
  placeholderEn: z.string().optional(),
  placeholderAr: z.string().optional(),
});

export type UiFieldBinding = z.infer<typeof uiFieldBindingSchema>;

export const uiActionBindingSchema = z.object({
  code: z.string().min(1),
  labelEn: z.string().min(1),
  labelAr: z.string().min(1),
  kind: z.enum(['create', 'transition', 'export', 'print', 'open_drawer', 'navigate']),
  permission: z.string().optional(),
  transitionCode: z.string().optional(),
  targetRoute: z.string().optional(),
  visibleWhen: z.string().optional(),
});

export type UiActionBinding = z.infer<typeof uiActionBindingSchema>;

export type UiLayoutNode =
  | {
      type: 'metric_strip';
      id: string;
      metrics: Array<{ labelEn: string; labelAr: string; valueExpr: string; tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger' }>;
    }
  | {
      type: 'data_table';
      id: string;
      columns: Array<{ field: string; labelEn?: string; labelAr?: string; sortable?: boolean; defaultHidden?: boolean }>;
      pageSize?: number;
      enableExport?: boolean;
    }
  | {
      type: 'form_section';
      id: string;
      titleEn: string;
      titleAr: string;
      columns?: 1 | 2;
      fields: UiFieldBinding[];
    }
  | {
      type: 'kanban_board';
      id: string;
      groupField: string;
      titleField: string;
      subtitleField?: string;
      columns: Array<{ value: string; labelEn: string; labelAr: string }>;
    }
  | {
      type: 'detail_tabs';
      id: string;
      tabs: Array<{ id: string; labelEn: string; labelAr: string; fields: UiFieldBinding[] }>;
    };

export const uiLayoutNodeSchema: z.ZodType<UiLayoutNode> = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('metric_strip'),
    id: z.string().min(1),
    metrics: z.array(
      z.object({
        labelEn: z.string(),
        labelAr: z.string(),
        valueExpr: z.string(),
        tone: z.enum(['default', 'primary', 'success', 'warning', 'danger']).optional(),
      })
    ),
  }),
  z.object({
    type: z.literal('data_table'),
    id: z.string().min(1),
    columns: z.array(
      z.object({
        field: z.string().min(1),
        labelEn: z.string().optional(),
        labelAr: z.string().optional(),
        sortable: z.boolean().optional(),
        defaultHidden: z.boolean().optional(),
      })
    ),
    pageSize: z.number().int().min(5).max(100).optional(),
    enableExport: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('form_section'),
    id: z.string().min(1),
    titleEn: z.string(),
    titleAr: z.string(),
    columns: z.union([z.literal(1), z.literal(2)]).optional(),
    fields: z.array(uiFieldBindingSchema),
  }),
  z.object({
    type: z.literal('kanban_board'),
    id: z.string().min(1),
    groupField: z.string().min(1),
    titleField: z.string().min(1),
    subtitleField: z.string().optional(),
    columns: z.array(z.object({ value: z.string(), labelEn: z.string(), labelAr: z.string() })),
  }),
  z.object({
    type: z.literal('detail_tabs'),
    id: z.string().min(1),
    tabs: z.array(
      z.object({
        id: z.string().min(1),
        labelEn: z.string(),
        labelAr: z.string(),
        fields: z.array(uiFieldBindingSchema),
      })
    ),
  }),
]);

export const uiDocumentSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(2),
  tenantId: z.string().min(1),
  moduleCode: z.string().min(1),
  modelCode: z.string().min(1),
  viewType: z.enum(['list', 'form', 'detail360', 'kanban', 'dashboard', 'wizard']),
  version: z.number().int().min(1),
  status: z.enum(['draft', 'in_review', 'published', 'archived']),
  titleEn: z.string().min(1),
  titleAr: z.string().min(1),
  layout: z.object({
    frame: z.enum(['fluid', 'editorial', 'dense-grid']),
    columns: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  }),
  dataSource: z.object({
    endpoint: z.string().min(1),
    baseDomain: z.unknown().optional(),
  }),
  actions: z.array(uiActionBindingSchema),
  nodes: z.array(uiLayoutNodeSchema),
  updatedAt: z.string(),
});

export type UiDocumentSchema = z.infer<typeof uiDocumentSchema>;

export function validateUiDocumentAgainstModel(
  doc: UiDocumentSchema,
  model?: IrModelDef
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const parsed = uiDocumentSchema.safeParse(doc);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }

  const allowedFields = model
    ? new Set(['id', 'tenantId', 'branchId', 'createdAt', 'updatedAt', ...model.fields.map((f) => f.name)])
    : undefined;

  if (doc.dataSource.baseDomain) {
    try {
      validateDomainNode(doc.dataSource.baseDomain as DomainNode, allowedFields);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : 'Invalid baseDomain.');
    }
  }

  const checkExpr = (expr: string | undefined, label: string) => {
    if (!expr) return;
    try {
      parseExpression(expr);
    } catch (e) {
      errors.push(`${label}: ${e instanceof Error ? e.message : 'Invalid expression'}`);
    }
  };

  for (const act of doc.actions) checkExpr(act.visibleWhen, `action.${act.code}.visibleWhen`);

  for (const node of doc.nodes) {
    if (node.type === 'form_section') {
      for (const f of node.fields) {
        if (allowedFields && !allowedFields.has(f.field)) {
          errors.push(`Unknown field "${f.field}" on model "${doc.modelCode}".`);
        }
        checkExpr(f.visibleWhen, `field.${f.field}.visibleWhen`);
        checkExpr(f.readonlyWhen, `field.${f.field}.readonlyWhen`);
        checkExpr(f.requiredWhen, `field.${f.field}.requiredWhen`);
      }
    } else if (node.type === 'data_table') {
      for (const c of node.columns) {
        if (allowedFields && !allowedFields.has(c.field)) {
          errors.push(`Unknown table column "${c.field}" on model "${doc.modelCode}".`);
        }
      }
    } else if (node.type === 'metric_strip') {
      for (const m of node.metrics) checkExpr(m.valueExpr, `metric.${m.labelEn}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export class UiDocumentRegistry {
  private readonly versions = new Map<string, UiDocumentSchema[]>();

  saveDraft(doc: UiDocumentSchema, model?: IrModelDef): UiDocumentSchema {
    const validation = validateUiDocumentAgainstModel(doc, model);
    if (!validation.valid) {
      throw new Error(`Invalid UIDocument: ${validation.errors.join('; ')}`);
    }
    const key = `${doc.tenantId}:${doc.code}`;
    const list = this.versions.get(key) ?? [];
    const nextVersion = list.length === 0 ? doc.version : Math.max(...list.map((v) => v.version)) + 1;
    const saved: UiDocumentSchema = {
      ...structuredClone(doc),
      version: nextVersion,
      status: 'draft',
      updatedAt: new Date().toISOString(),
    };
    list.push(saved);
    this.versions.set(key, list);
    return saved;
  }

  publishVersion(tenantId: string, code: string, version: number): UiDocumentSchema {
    const key = `${tenantId}:${code}`;
    const list = this.versions.get(key) ?? [];
    const target = list.find((v) => v.version === version);
    if (!target) throw new Error(`UIDocument "${code}" v${version} not found.`);
    for (const v of list) {
      if (v.status === 'published') v.status = 'archived';
    }
    target.status = 'published';
    target.updatedAt = new Date().toISOString();
    return structuredClone(target);
  }

  rollbackToVersion(tenantId: string, code: string, targetVersion: number): UiDocumentSchema {
    const key = `${tenantId}:${code}`;
    const list = this.versions.get(key) ?? [];
    const target = list.find((v) => v.version === targetVersion);
    if (!target) throw new Error(`Cannot rollback: version v${targetVersion} not found.`);
    const nextVer = Math.max(...list.map((v) => v.version)) + 1;
    for (const v of list) {
      if (v.status === 'published') v.status = 'archived';
    }
    const restored: UiDocumentSchema = {
      ...structuredClone(target),
      version: nextVer,
      status: 'published',
      updatedAt: new Date().toISOString(),
    };
    list.push(restored);
    return structuredClone(restored);
  }

  getPublished(tenantId: string, code: string): UiDocumentSchema | null {
    const list = this.versions.get(`${tenantId}:${code}`) ?? [];
    const pub = list.find((v) => v.status === 'published');
    return pub ? structuredClone(pub) : null;
  }

  listVersions(tenantId: string, code: string): UiDocumentSchema[] {
    return structuredClone(this.versions.get(`${tenantId}:${code}`) ?? []);
  }
}
