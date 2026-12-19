import type { SystemRole } from '@manara/domain';
import type {
  ActionPermissionKey,
  ApprovalRequestItem,
  ApprovalWorkflowDef,
  AuditFieldDiff,
  ErpModuleDef,
  GlobalVariableEntry,
  RoleActionGrant,
  SequenceRule,
  UserGroup,
} from './entities';

export const ALL_ACTION_KEYS: ActionPermissionKey[] = [
  'view',
  'create',
  'update',
  'delete',
  'approve',
  'export',
  'print',
];

export function formatSequencePreview(
  rule: SequenceRule,
  branchCode = 'RYD',
  now = new Date(),
  overrideValue?: number
): string {
  const yyyy = String(now.getUTCFullYear());
  const yy = yyyy.slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const nextVal = overrideValue ?? rule.currentValue + 1;
  const seqStr = String(nextVal).padStart(Math.max(1, rule.padding), '0');

  let out = rule.pattern
    .replaceAll('{PREFIX}', rule.prefix)
    .replaceAll('{BRANCH}', branchCode.toUpperCase())
    .replaceAll('{YYYY}', yyyy)
    .replaceAll('{YY}', yy)
    .replaceAll('{MM}', mm);

  out = out.replace(/\{SEQ:(\d+)\}/g, (_match, digits: string) =>
    String(nextVal).padStart(Math.max(1, Number(digits) || rule.padding), '0')
  );
  out = out.replaceAll('{SEQ}', seqStr);
  return out;
}

export function resolveSequenceResetKey(cycle: SequenceRule['resetCycle'], now = new Date()): string {
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  if (cycle === 'yearly') return yyyy;
  if (cycle === 'monthly') return `${yyyy}-${mm}`;
  return 'static';
}

export function allocateNextSequence(
  rule: SequenceRule,
  branchCode = 'RYD',
  now = new Date()
): { formatted: string; nextRule: SequenceRule } {
  const currentResetKey = resolveSequenceResetKey(rule.resetCycle, now);
  const shouldReset = rule.resetCycle !== 'never' && rule.lastResetKey !== currentResetKey;
  const nextVal = shouldReset ? 1 : rule.currentValue + 1;
  const formatted = formatSequencePreview(rule, branchCode, now, nextVal);
  return {
    formatted,
    nextRule: {
      ...rule,
      currentValue: nextVal,
      lastResetKey: currentResetKey,
    },
  };
}

export function buildVariablesMap(
  variables: GlobalVariableEntry[],
  branchId?: string
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const entry of variables) {
    const branchVal = branchId && branchId !== 'all' ? entry.branchOverride[branchId] : undefined;
    map[entry.key] = branchVal ?? entry.value;
  }
  return map;
}

export function interpolateTemplateVars(
  template: string,
  variablesMap: Record<string, string>
): string {
  if (!template) return '';
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (raw, key: string) => {
    if (Object.prototype.hasOwnProperty.call(variablesMap, key)) {
      return variablesMap[key];
    }
    return raw;
  });
}

export function resolveEffectivePermissions(input: {
  role: SystemRole;
  userGroupIds: string[];
  roleGrants: RoleActionGrant[];
  groups: UserGroup[];
  modules: ErpModuleDef[];
}): Record<string, Set<ActionPermissionKey>> {
  const activeModuleCodes = new Set(input.modules.filter((m) => m.isActive).map((m) => m.code));
  const result: Record<string, Set<ActionPermissionKey>> = {};

  if (input.role === 'super_admin') {
    for (const mod of input.modules) {
      if (!mod.isActive) continue;
      result[mod.code] = new Set(ALL_ACTION_KEYS);
    }
    return result;
  }

  const roleGrant = input.roleGrants.find((rg) => rg.role === input.role);
  if (roleGrant) {
    for (const [modCode, actions] of Object.entries(roleGrant.permissions)) {
      if (!activeModuleCodes.has(modCode)) continue;
      result[modCode] = new Set(actions);
    }
  }

  for (const gid of input.userGroupIds) {
    const grp = input.groups.find((g) => g.id === gid);
    if (!grp) continue;
    for (const [modCode, actions] of Object.entries(grp.permissions)) {
      if (!activeModuleCodes.has(modCode)) continue;
      if (!result[modCode]) result[modCode] = new Set();
      for (const act of actions) result[modCode].add(act);
    }
  }

  return result;
}

export function canPerformModuleAction(
  effective: Record<string, Set<ActionPermissionKey>>,
  moduleCode: string,
  action: ActionPermissionKey
): boolean {
  const set = effective[moduleCode];
  if (!set) return false;
  return set.has(action);
}

export function advanceApprovalRequest(
  request: ApprovalRequestItem,
  workflow: ApprovalWorkflowDef,
  actor: { name: string; role: SystemRole; decision: 'approved' | 'rejected'; comment: string },
  nowIso = new Date().toISOString()
): ApprovalRequestItem {
  if (request.status !== 'pending') {
    return request;
  }

  const currentStageDef = workflow.stages.find((s) => s.order === request.currentStage) ?? {
    order: request.currentStage,
    nameEn: `Stage ${request.currentStage}`,
    nameAr: `المرحلة ${request.currentStage}`,
    approverRole: actor.role,
    slaHours: 24,
  };

  const nextHistory = [
    ...request.history,
    {
      stageOrder: currentStageDef.order,
      stageNameEn: currentStageDef.nameEn,
      stageNameAr: currentStageDef.nameAr,
      actorName: actor.name,
      actorRole: actor.role,
      decision: actor.decision,
      comment: actor.comment.trim() || (actor.decision === 'approved' ? 'Approved' : 'Rejected'),
      decidedAt: nowIso,
    },
  ];

  if (actor.decision === 'rejected') {
    return {
      ...request,
      status: 'rejected',
      history: nextHistory,
    };
  }

  if (request.currentStage >= request.totalStages) {
    return {
      ...request,
      status: 'approved',
      history: nextHistory,
    };
  }

  return {
    ...request,
    currentStage: request.currentStage + 1,
    history: nextHistory,
  };
}

export function computeJsonDiff(
  beforeObj: Record<string, unknown>,
  afterObj: Record<string, unknown>
): AuditFieldDiff[] {
  const keys = Array.from(new Set([...Object.keys(beforeObj || {}), ...Object.keys(afterObj || {})])).sort();
  const diffs: AuditFieldDiff[] = [];

  for (const key of keys) {
    const hasBefore = Object.prototype.hasOwnProperty.call(beforeObj, key);
    const hasAfter = Object.prototype.hasOwnProperty.call(afterObj, key);
    const bStr = hasBefore ? JSON.stringify(beforeObj[key]) : '—';
    const aStr = hasAfter ? JSON.stringify(afterObj[key]) : '—';

    if (!hasBefore && hasAfter) {
      diffs.push({ field: key, before: '—', after: aStr, kind: 'added' });
    } else if (hasBefore && !hasAfter) {
      diffs.push({ field: key, before: bStr, after: '—', kind: 'removed' });
    } else if (bStr !== aStr) {
      diffs.push({ field: key, before: bStr, after: aStr, kind: 'changed' });
    }
  }
  return diffs;
}

export interface CsvDryRunResult {
  headers: string[];
  totalRows: number;
  validRows: Array<Record<string, string>>;
  errors: Array<{ row: number; field: string; message: string }>;
}

export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseAndValidateCsvImport(input: {
  csvText: string;
  requiredFields: string[];
  uniqueField?: string;
  existingKeys?: Set<string>;
  maxRows?: number;
}): CsvDryRunResult {
  const maxRows = input.maxRows ?? 500;
  const lines = input.csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      headers: lines[0] ? parseCsvLine(lines[0]) : [],
      totalRows: 0,
      validRows: [],
      errors: [{ row: 1, field: 'file', message: 'CSV must include a header row and at least one data row.' }],
    };
  }

  const headers = parseCsvLine(lines[0]);
  const dataLines = lines.slice(1, 1 + maxRows);
  const validRows: Array<Record<string, string>> = [];
  const errors: Array<{ row: number; field: string; message: string }> = [];
  const seenKeys = new Set<string>();

  for (let idx = 0; idx < dataLines.length; idx += 1) {
    const rowNumber = idx + 2;
    const values = parseCsvLine(dataLines[idx]);
    const record: Record<string, string> = {};
    headers.forEach((h, cIdx) => {
      record[h] = (values[cIdx] ?? '').trim();
    });

    let rowValid = true;
    for (const reqField of input.requiredFields) {
      if (!record[reqField]) {
        errors.push({ row: rowNumber, field: reqField, message: `Missing required field "${reqField}".` });
        rowValid = false;
      }
    }

    if (input.uniqueField && record[input.uniqueField]) {
      const key = record[input.uniqueField].toLowerCase();
      if (input.existingKeys?.has(key) || seenKeys.has(key)) {
        errors.push({ row: rowNumber, field: input.uniqueField, message: `Duplicate key "${record[input.uniqueField]}".` });
        rowValid = false;
      } else {
        seenKeys.add(key);
      }
    }

    if (rowValid) validRows.push(record);
  }

  return {
    headers,
    totalRows: dataLines.length,
    validRows,
    errors,
  };
}

export function sanitizeBatchExportCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const safe = /^[=+\-@]/.test(trimmed) ? `'${str}` : str;
  return `"${safe.replaceAll('"', '""')}"`;
}
