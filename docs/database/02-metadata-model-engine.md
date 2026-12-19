# Metadata, Hybrid Models, Domains & Safe Expression Engine

## 1. Hybrid Static + Dynamic Model Registry (`@momken/metadata`)
Inspired by Tryton's `ir.model`, `ir.model.fields`, and domain syntax without Python/dynamic-SQL risk:
- `IrModel` (`code`, `moduleCode`, `tableName`, `isDynamicOnly`, `supportsAudit`, `supportsAttachments`, `supportsWorkflow`, `searchFieldsJson`).
- `IrField` (`modelCode`, `name`, `labelEn`, `labelAr`, `fieldType`: `string|text|integer|decimal|boolean|date|datetime|selection|many2one|one2many|many2many|json`, `required`, `readonly`, `searchable`, `defaultExpr`, `validationZodJson`, `isCustom`).
- `IrRelation` (`sourceModel`, `targetModel`, `kind`, `foreignKey`, `onDelete`).
- Static Prisma tables hold `customValues Json @default("{}")` (JSONB with GIN index where needed) plus validated dynamic model records (`DynamicRecord` for zero-code entities created at runtime).

## 2. Safe AST Domain & Expression Engine
**Strict Security Rule**: Zero `eval()`, zero `new Function()`, zero raw SQL string concatenation.

### Domain Filter AST (Tryton-style Polish/Tuple Predicate -> Typed AST)
```ts
type DomainLeaf = [field: string, op: '=' | '!=' | '>' | '>=' | '<' | '<=' | 'in' | 'not_in' | 'ilike' | 'contains', value: unknown];
type DomainNode = DomainLeaf | { op: 'AND' | 'OR'; children: DomainNode[] } | { op: 'NOT'; child: DomainNode };
```
- **In-Memory Evaluator**: Evaluates records against `DomainNode` for client previews and rule unit tests.
- **Prisma Compiler**: Translates `DomainNode` strictly against allowlisted `IrField` names on the model into parameterized Prisma `where` objects (unknown fields or disallowed operators throw `InvalidDomainError`).

### Safe Expression Evaluator
- Recursive-descent tokenizer + parser supporting arithmetic (`+ - * /`), comparisons, boolean logic (`&& || !`), safe string/date helpers (`coalesce`, `round`, `daysBetween`, `concat`), and allowlisted context paths (`record.*`, `user.*`, `env.*`).
- Enforces max AST depth (`<= 16`), max token count (`<= 128`), and zero prototype/global access (`__proto__`, `constructor`, `process` blocked at parser level).
