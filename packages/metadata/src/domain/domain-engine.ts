export type DomainOperator =
  | '='
  | '!='
  | '>'
  | '>='
  | '<'
  | '<='
  | 'in'
  | 'not_in'
  | 'ilike'
  | 'contains'
  | 'is_null'
  | 'not_null';

export type DomainLeaf = [field: string, op: DomainOperator, value?: unknown];

export type DomainNode =
  | DomainLeaf
  | { op: 'AND' | 'OR'; children: DomainNode[] }
  | { op: 'NOT'; child: DomainNode };

export interface DomainEvalContext {
  tenantId?: string;
  userId?: string;
  branchIds?: string[];
  activeBranchId?: string;
  role?: string;
  [key: string]: unknown;
}

export class MetadataSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MetadataSecurityError';
  }
}

const VALID_OPERATORS = new Set<DomainOperator>([
  '=',
  '!=',
  '>',
  '>=',
  '<',
  '<=',
  'in',
  'not_in',
  'ilike',
  'contains',
  'is_null',
  'not_null',
]);

const FORBIDDEN_FIELD_PARTS = new Set(['__proto__', 'constructor', 'prototype']);

export function resolveContextBinding(value: unknown, context: DomainEvalContext): unknown {
  if (typeof value !== 'string') return value;
  const match = value.match(/^\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}$/);
  if (!match) return value;
  const path = match[1].split('.');
  let cur: unknown = context;
  for (const seg of path) {
    if (FORBIDDEN_FIELD_PARTS.has(seg)) throw new MetadataSecurityError('Forbidden context path.');
    if (cur && typeof cur === 'object' && Object.prototype.hasOwnProperty.call(cur, seg)) {
      cur = (cur as Record<string, unknown>)[seg];
    } else {
      return undefined;
    }
  }
  return cur;
}

function assertSafeField(field: string, allowedFields?: ReadonlySet<string>) {
  if (!field || typeof field !== 'string' || !/^[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)?$/.test(field)) {
    throw new MetadataSecurityError(`Invalid metadata field identifier: "${String(field)}"`);
  }
  for (const part of field.split('.')) {
    if (FORBIDDEN_FIELD_PARTS.has(part)) {
      throw new MetadataSecurityError(`Forbidden field segment: "${part}"`);
    }
  }
  if (allowedFields && !allowedFields.has(field)) {
    throw new MetadataSecurityError(`Field "${field}" is not registered on the target model.`);
  }
}

export function validateDomainNode(node: DomainNode, allowedFields?: ReadonlySet<string>, depth = 0): void {
  if (depth > 16) throw new MetadataSecurityError('Domain nesting exceeds maximum depth (16).');
  if (Array.isArray(node)) {
    const [field, op] = node;
    assertSafeField(field, allowedFields);
    if (!VALID_OPERATORS.has(op)) {
      throw new MetadataSecurityError(`Unsupported domain operator: "${String(op)}"`);
    }
    return;
  }
  if (node && typeof node === 'object') {
    if (node.op === 'NOT') {
      validateDomainNode(node.child, allowedFields, depth + 1);
      return;
    }
    if ((node.op === 'AND' || node.op === 'OR') && Array.isArray(node.children)) {
      for (const child of node.children) validateDomainNode(child, allowedFields, depth + 1);
      return;
    }
  }
  throw new MetadataSecurityError('Malformed DomainNode AST.');
}

function readRecordField(record: Record<string, unknown>, field: string): unknown {
  const parts = field.split('.');
  let cur: unknown = record;
  for (const p of parts) {
    if (FORBIDDEN_FIELD_PARTS.has(p)) return undefined;
    if (cur && typeof cur === 'object' && Object.prototype.hasOwnProperty.call(cur, p)) {
      cur = (cur as Record<string, unknown>)[p];
    } else {
      return undefined;
    }
  }
  return cur;
}

export function evaluateDomainInMemory(
  node: DomainNode | null | undefined,
  record: Record<string, unknown>,
  context: DomainEvalContext = {},
  allowedFields?: ReadonlySet<string>
): boolean {
  if (!node) return true;
  validateDomainNode(node, allowedFields);

  if (Array.isArray(node)) {
    const [field, op, rawTarget] = node;
    const actual = readRecordField(record, field);
    const target = resolveContextBinding(rawTarget, context);

    switch (op) {
      case '=':
        return actual === target;
      case '!=':
        return actual !== target;
      case '>':
        return typeof actual === 'number' && typeof target === 'number'
          ? actual > target
          : String(actual ?? '') > String(target ?? '');
      case '>=':
        return typeof actual === 'number' && typeof target === 'number'
          ? actual >= target
          : String(actual ?? '') >= String(target ?? '');
      case '<':
        return typeof actual === 'number' && typeof target === 'number'
          ? actual < target
          : String(actual ?? '') < String(target ?? '');
      case '<=':
        return typeof actual === 'number' && typeof target === 'number'
          ? actual <= target
          : String(actual ?? '') <= String(target ?? '');
      case 'in':
        return Array.isArray(target) && target.includes(actual);
      case 'not_in':
        return !Array.isArray(target) || !target.includes(actual);
      case 'ilike':
      case 'contains':
        return String(actual ?? '').toLowerCase().includes(String(target ?? '').toLowerCase());
      case 'is_null':
        return actual === null || actual === undefined;
      case 'not_null':
        return actual !== null && actual !== undefined;
    }
  }

  if (node.op === 'NOT') {
    return !evaluateDomainInMemory(node.child, record, context, allowedFields);
  }
  if (node.op === 'AND') {
    return node.children.every((child) => evaluateDomainInMemory(child, record, context, allowedFields));
  }
  return node.children.some((child) => evaluateDomainInMemory(child, record, context, allowedFields));
}

function nestPrismaCondition(field: string, condition: unknown): Record<string, unknown> {
  const parts = field.split('.');
  let out: Record<string, unknown> = { [parts[parts.length - 1]]: condition };
  for (let i = parts.length - 2; i >= 0; i -= 1) {
    out = { [parts[i]]: out };
  }
  return out;
}

export function compileDomainToPrismaWhere(
  node: DomainNode | null | undefined,
  allowedFields: ReadonlySet<string>,
  context: DomainEvalContext = {}
): Record<string, unknown> {
  if (!node) return {};
  validateDomainNode(node, allowedFields);

  if (Array.isArray(node)) {
    const [field, op, rawTarget] = node;
    const target = resolveContextBinding(rawTarget, context);
    switch (op) {
      case '=':
        return nestPrismaCondition(field, target);
      case '!=':
        return nestPrismaCondition(field, { not: target });
      case '>':
        return nestPrismaCondition(field, { gt: target });
      case '>=':
        return nestPrismaCondition(field, { gte: target });
      case '<':
        return nestPrismaCondition(field, { lt: target });
      case '<=':
        return nestPrismaCondition(field, { lte: target });
      case 'in':
        return nestPrismaCondition(field, { in: Array.isArray(target) ? target : [] });
      case 'not_in':
        return nestPrismaCondition(field, { notIn: Array.isArray(target) ? target : [] });
      case 'ilike':
      case 'contains':
        return nestPrismaCondition(field, { contains: String(target ?? ''), mode: 'insensitive' });
      case 'is_null':
        return nestPrismaCondition(field, null);
      case 'not_null':
        return nestPrismaCondition(field, { not: null });
    }
  }

  if (node.op === 'NOT') {
    return { NOT: compileDomainToPrismaWhere(node.child, allowedFields, context) };
  }
  return {
    [node.op]: node.children.map((child) => compileDomainToPrismaWhere(child, allowedFields, context)),
  };
}
