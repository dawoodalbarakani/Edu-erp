import {
  compileDomainToPrismaWhere,
  evaluateDomainInMemory,
  type DomainEvalContext,
  type DomainNode,
} from '@momken/metadata';
import type { AuthenticatedContext } from '@momken/identity';

export type ActionPermissionKey =
  | 'view'
  | 'create'
  | 'update'
  | 'delete'
  | 'approve'
  | 'export'
  | 'print'
  | 'manage';

export const ALL_ACTION_KEYS: ActionPermissionKey[] = [
  'view',
  'create',
  'update',
  'delete',
  'approve',
  'export',
  'print',
  'manage',
];

export interface RoleGrantDef {
  roleCode: string;
  labelEn: string;
  labelAr: string;
  isSystem?: boolean;
  permissions: Record<string, ActionPermissionKey[]>;
}

export interface GroupGrantDef {
  code: string;
  nameEn: string;
  nameAr: string;
  branchScope: string[];
  permissions: Record<string, ActionPermissionKey[]>;
}

export type RecordOperation = 'read' | 'create' | 'update' | 'delete';

export interface IrRecordRule {
  id: string;
  modelCode: string;
  name: string;
  operation: RecordOperation;
  isGlobal: boolean;
  roleCodes: string[];
  groupCodes: string[];
  domain: DomainNode;
  isActive: boolean;
}

export interface IrFieldRule {
  id: string;
  modelCode: string;
  fieldName: string;
  roleCodes: string[];
  groupCodes: string[];
  canRead: boolean;
  canWrite: boolean;
}

export class AuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthorizationError';
  }
}

export function resolveEffectiveModulePermissions(input: {
  isSuperAdmin: boolean;
  roleCodes: string[];
  groupCodes: string[];
  roleGrants: RoleGrantDef[];
  groupGrants: GroupGrantDef[];
  activeModuleCodes: ReadonlySet<string>;
}): Record<string, Set<ActionPermissionKey>> {
  const result: Record<string, Set<ActionPermissionKey>> = {};

  if (input.isSuperAdmin) {
    for (const mod of input.activeModuleCodes) {
      result[mod] = new Set(ALL_ACTION_KEYS);
    }
    return result;
  }

  for (const roleCode of input.roleCodes) {
    const grant = input.roleGrants.find((rg) => rg.roleCode === roleCode);
    if (!grant) continue;
    for (const [mod, actions] of Object.entries(grant.permissions)) {
      if (!input.activeModuleCodes.has(mod)) continue;
      if (!result[mod]) result[mod] = new Set();
      for (const act of actions) result[mod].add(act);
    }
  }

  for (const groupCode of input.groupCodes) {
    const grp = input.groupGrants.find((g) => g.code === groupCode);
    if (!grp) continue;
    for (const [mod, actions] of Object.entries(grp.permissions)) {
      if (!input.activeModuleCodes.has(mod)) continue;
      if (!result[mod]) result[mod] = new Set();
      for (const act of actions) result[mod].add(act);
    }
  }

  return result;
}

export function hasModuleAction(
  effective: Record<string, Set<ActionPermissionKey>>,
  moduleCode: string,
  action: ActionPermissionKey
): boolean {
  const set = effective[moduleCode];
  if (!set) return false;
  return set.has(action) || set.has('manage');
}

function buildEvalContext(ctx: AuthenticatedContext): DomainEvalContext {
  return {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    branchIds: ctx.branchIds,
    activeBranchId: ctx.activeBranchId,
    role: ctx.roleCodes[0] ?? '',
    roleCodes: ctx.roleCodes,
    groupCodes: ctx.groupCodes,
  };
}

function selectApplicableRecordRules(
  rules: IrRecordRule[],
  modelCode: string,
  operation: RecordOperation,
  ctx: AuthenticatedContext
): { globalRules: IrRecordRule[]; scopedRules: IrRecordRule[] } {
  const active = rules.filter((r) => r.isActive && r.modelCode === modelCode && r.operation === operation);
  const globalRules = active.filter((r) => r.isGlobal);
  const scopedRules = active.filter(
    (r) =>
      !r.isGlobal &&
      (r.roleCodes.some((rc) => ctx.roleCodes.includes(rc)) ||
        r.groupCodes.some((gc) => ctx.groupCodes.includes(gc)))
  );
  return { globalRules, scopedRules };
}

export function evaluateRecordAccessInMemory(input: {
  rules: IrRecordRule[];
  modelCode: string;
  operation: RecordOperation;
  record: Record<string, unknown>;
  ctx: AuthenticatedContext;
  allowedFields: ReadonlySet<string>;
}): boolean {
  // Tenant isolation ALWAYS applies regardless of superadmin flag
  if (
    'tenantId' in input.record &&
    input.record.tenantId !== undefined &&
    input.record.tenantId !== input.ctx.tenantId
  ) {
    return false;
  }
  if (input.ctx.isSuperAdmin) return true;

  const { globalRules, scopedRules } = selectApplicableRecordRules(
    input.rules,
    input.modelCode,
    input.operation,
    input.ctx
  );
  const evalCtx = buildEvalContext(input.ctx);

  for (const g of globalRules) {
    if (!evaluateDomainInMemory(g.domain, input.record, evalCtx, input.allowedFields)) {
      return false;
    }
  }

  if (scopedRules.length === 0) return true;
  return scopedRules.some((s) =>
    evaluateDomainInMemory(s.domain, input.record, evalCtx, input.allowedFields)
  );
}

export function buildRecordSecurityPrismaWhere(input: {
  rules: IrRecordRule[];
  modelCode: string;
  operation: RecordOperation;
  ctx: AuthenticatedContext;
  allowedFields: ReadonlySet<string>;
}): Record<string, unknown> {
  const clauses: Record<string, unknown>[] = [{ tenantId: input.ctx.tenantId }];
  if (input.ctx.isSuperAdmin) return clauses[0];

  const { globalRules, scopedRules } = selectApplicableRecordRules(
    input.rules,
    input.modelCode,
    input.operation,
    input.ctx
  );
  const evalCtx = buildEvalContext(input.ctx);

  for (const g of globalRules) {
    clauses.push(compileDomainToPrismaWhere(g.domain, input.allowedFields, evalCtx));
  }
  if (scopedRules.length > 0) {
    clauses.push({
      OR: scopedRules.map((s) => compileDomainToPrismaWhere(s.domain, input.allowedFields, evalCtx)),
    });
  }
  return clauses.length === 1 ? clauses[0] : { AND: clauses };
}

export function projectReadableFields<T extends Record<string, unknown>>(
  record: T,
  modelCode: string,
  fieldRules: IrFieldRule[],
  ctx: AuthenticatedContext
): Partial<T> {
  if (ctx.isSuperAdmin) return record;
  const applicable = fieldRules.filter(
    (r) =>
      r.modelCode === modelCode &&
      (r.roleCodes.length === 0 ||
        r.roleCodes.some((rc) => ctx.roleCodes.includes(rc)) ||
        r.groupCodes.some((gc) => ctx.groupCodes.includes(gc)))
  );
  const blocked = new Set(applicable.filter((r) => !r.canRead).map((r) => r.fieldName));
  if (blocked.size === 0) return record;

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (!blocked.has(k)) out[k] = v;
  }
  return out as Partial<T>;
}

export function assertWritableFields(
  payload: Record<string, unknown>,
  modelCode: string,
  fieldRules: IrFieldRule[],
  ctx: AuthenticatedContext
): void {
  if (ctx.isSuperAdmin) return;
  const applicable = fieldRules.filter(
    (r) =>
      r.modelCode === modelCode &&
      (r.roleCodes.length === 0 ||
        r.roleCodes.some((rc) => ctx.roleCodes.includes(rc)) ||
        r.groupCodes.some((gc) => ctx.groupCodes.includes(gc)))
  );
  const readonlyFields = new Set(applicable.filter((r) => !r.canWrite).map((r) => r.fieldName));
  for (const field of Object.keys(payload)) {
    if (readonlyFields.has(field)) {
      throw new AuthorizationError(`Field "${field}" on "${modelCode}" is read-only for your role.`);
    }
  }
}
