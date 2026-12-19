# UIDocument Schema Contracts

Every dynamic page, form, list, dashboard, or printable layout is defined by a versioned JSON document validated by Zod on both server (`apps/api`) and client (`@momken/ui-platform`).

```ts
export interface UiDocumentSchema {
  id: string;
  code: string;                  // e.g. 'school.student.form.v1'
  moduleCode: string;
  modelCode: string;
  viewType: 'list' | 'form' | 'detail360' | 'kanban' | 'dashboard' | 'wizard';
  version: number;
  status: 'draft' | 'in_review' | 'published' | 'archived';
  titleEn: string;
  titleAr: string;
  layout: {
    frame: 'fluid' | 'editorial' | 'dense-grid';
    columns?: 1 | 2 | 3 | 4;
  };
  dataSource: {
    endpoint: string;
    defaultSort?: { field: string; dir: 'asc' | 'desc' };
    baseDomain?: DomainNode;     // safe AST filter
  };
  actions: UiActionBinding[];
  nodes: UiLayoutNode[];         // strict discriminated union of allowed component types
}
```

## Validation Guarantees
1. Every `field` binding inside `nodes` must exist in `IrModel`/`IrField` for `modelCode`.
2. Visibility and `readonly` conditions (`visibleWhen`, `disabledWhen`) must parse cleanly through `@momken/metadata` safe AST expression parser.
3. Publishing creates an immutable `UiDocumentVersion` snapshot and writes an `AuditLog` diff entry.
