import type { SystemRole } from '@manara/domain';
import type {
  ActionPermissionKey,
  ApprovalRequestItem,
  ApprovalWorkflowDef,
  AuditFieldDiff,
  ConfigValidationResult,
  CoreSnapshot,
  ErpModuleDef,
  GlobalConfigEntry,
  GlobalVariableEntry,
  LocalizationOverrideEntry,
  NavigationMenuEntry,
  RoleActionGrant,
  SecurityPolicyConfig,
  SequenceRule,
  SettingsBundlePayload,
  SystemMessageEntry,
  TemplateInterpolationReport,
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

const SAFE_KEY_PATTERN = /^[a-z][a-z0-9_.-]{1,79}$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export const REDACTED_SECRET_MARKER = '[REDACTED]';

export function isSafeConfigKey(key: string): boolean {
  const trimmed = key.trim();
  if (!SAFE_KEY_PATTERN.test(trimmed)) return false;
  const segments = trimmed.split('.');
  return !segments.some((seg) => !seg || FORBIDDEN_KEYS.has(seg));
}

export function maskSecretValue(value: string, isSecret?: boolean): string {
  if (!isSecret) return value;
  if (!value) return '';
  if (value === REDACTED_SECRET_MARKER) return '••••••••';
  const tail = value.length > 4 ? value.slice(-4) : '';
  return tail ? `••••••••${tail}` : '••••••••';
}

export function validateConfigEntry(entry: Partial<GlobalConfigEntry>): ConfigValidationResult {
  const errorsEn: string[] = [];
  const errorsAr: string[] = [];
  const key = (entry.key ?? '').trim();

  if (!key) {
    errorsEn.push('Configuration key is required.');
    errorsAr.push('مفتاح الإعداد مطلوب.');
  } else if (!isSafeConfigKey(key)) {
    errorsEn.push('Key must start with a lowercase letter and contain only a-z, 0-9, dots, hyphens, or underscores.');
    errorsAr.push('يجب أن يبدأ المفتاح بحرف إنجليزي صغير ويحتوي فقط على أحرف صغيرة أو أرقام أو نقاط أو شرطات.');
  }

  if (!(entry.labelEn ?? '').trim()) {
    errorsEn.push('English label is required.');
    errorsAr.push('الوصف بالإنجليزية مطلوب.');
  }
  if (!(entry.labelAr ?? '').trim()) {
    errorsEn.push('Arabic label is required.');
    errorsAr.push('الوصف بالعربية مطلوب.');
  }

  const rawValue = String(entry.value ?? '').trim();
  const valueType = entry.valueType ?? 'string';
  if (valueType === 'number') {
    const parsed = Number(rawValue);
    if (!rawValue || !Number.isFinite(parsed)) {
      errorsEn.push('Value must be a valid finite number.');
      errorsAr.push('يجب أن تكون القيمة رقماً صالحاً.');
    }
  } else if (valueType === 'boolean') {
    if (rawValue !== 'true' && rawValue !== 'false') {
      errorsEn.push('Boolean value must be strictly "true" or "false".');
      errorsAr.push('يجب أن تكون القيمة المنطقية "true" أو "false".');
    }
  } else if (valueType === 'json') {
    if (!rawValue) {
      errorsEn.push('JSON value cannot be empty.');
      errorsAr.push('لا يمكن أن تكون قيمة JSON فارغة.');
    } else {
      try {
        JSON.parse(rawValue);
      } catch {
        errorsEn.push('Value must be valid JSON syntax.');
        errorsAr.push('يجب أن تكون القيمة بتنسيق JSON صالح.');
      }
    }
  } else if (!rawValue) {
    errorsEn.push('Configuration value is required.');
    errorsAr.push('قيمة الإعداد مطلوبة.');
  }

  return { valid: errorsEn.length === 0, errorsEn, errorsAr };
}

export function validateGlobalVariableEntry(entry: Partial<GlobalVariableEntry>): ConfigValidationResult {
  const errorsEn: string[] = [];
  const errorsAr: string[] = [];
  const key = (entry.key ?? '').trim();

  if (!key) {
    errorsEn.push('Variable key is required.');
    errorsAr.push('رمز المتغير مطلوب.');
  } else if (!isSafeConfigKey(key)) {
    errorsEn.push('Variable key must start with a lowercase letter and contain only a-z, 0-9, dots, hyphens, or underscores.');
    errorsAr.push('يجب أن يبدأ رمز المتغير بحرف إنجليزي صغير ويحتوي فقط على أحرف صغيرة أو أرقام أو نقاط أو شرطات.');
  }

  if (!(entry.labelEn ?? '').trim()) {
    errorsEn.push('English label is required.');
    errorsAr.push('الاسم بالإنجليزية مطلوب.');
  }
  if (!(entry.labelAr ?? '').trim()) {
    errorsEn.push('Arabic label is required.');
    errorsAr.push('الاسم بالعربية مطلوب.');
  }

  const defaultVal = String(entry.value ?? '');
  if (key && extractTemplateVarKeys(defaultVal).includes(key)) {
    errorsEn.push(`Variable "{{${key}}}" cannot reference itself.`);
    errorsAr.push(`لا يمكن للمتغير "{{${key}}}" الإشارة إلى نفسه.`);
  }

  if (entry.branchOverride && typeof entry.branchOverride === 'object') {
    for (const [bId, bVal] of Object.entries(entry.branchOverride)) {
      if (FORBIDDEN_KEYS.has(bId)) {
        errorsEn.push(`Invalid branch override key "${bId}".`);
        errorsAr.push(`معرّف فرع غير صالح "${bId}".`);
      }
      if (key && extractTemplateVarKeys(String(bVal ?? '')).includes(key)) {
        errorsEn.push(`Branch override for "${bId}" cannot reference "{{${key}}}".`);
        errorsAr.push(`لا يمكن لتخصيص الفرع "${bId}" الإشارة إلى "{{${key}}}".`);
      }
    }
  }

  return { valid: errorsEn.length === 0, errorsEn, errorsAr };
}

export function resolveConfigEntry(
  configs: GlobalConfigEntry[],
  key: string,
  branchId?: string
): GlobalConfigEntry | undefined {
  if (branchId && branchId !== 'all') {
    const branchMatch = configs.find((c) => c.key === key && c.branchId === branchId);
    if (branchMatch) return branchMatch;
  }
  return configs.find((c) => c.key === key && c.branchId === 'all') ?? configs.find((c) => c.key === key);
}

export function coerceConfigValue(entry?: GlobalConfigEntry): string | number | boolean | unknown {
  if (!entry) return undefined;
  if (entry.valueType === 'number') return Number(entry.value);
  if (entry.valueType === 'boolean') return entry.value === 'true';
  if (entry.valueType === 'json') {
    try {
      return JSON.parse(entry.value);
    } catch {
      return entry.value;
    }
  }
  return entry.value;
}

export function buildVariablesMap(
  variables: GlobalVariableEntry[],
  branchId?: string,
  options?: { maskSecrets?: boolean }
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const entry of variables) {
    if (FORBIDDEN_KEYS.has(entry.key)) continue;
    const branchVal = branchId && branchId !== 'all' ? entry.branchOverride?.[branchId] : undefined;
    const raw = branchVal !== undefined && branchVal !== '' ? branchVal : entry.value;
    map[entry.key] = options?.maskSecrets && entry.isSecret ? maskSecretValue(raw, true) : raw;
  }
  return map;
}

export function extractTemplateVarKeys(template: string): string[] {
  if (!template) return [];
  const seen = new Set<string>();
  const matches = template.matchAll(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g);
  for (const m of matches) {
    if (m[1]) seen.add(m[1]);
  }
  return Array.from(seen);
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

export function analyzeTemplateInterpolation(
  template: string,
  variablesMap: Record<string, string>
): TemplateInterpolationReport {
  const usedKeys = extractTemplateVarKeys(template);
  const resolvedKeys: string[] = [];
  const unresolvedKeys: string[] = [];
  for (const key of usedKeys) {
    if (Object.prototype.hasOwnProperty.call(variablesMap, key)) {
      resolvedKeys.push(key);
    } else {
      unresolvedKeys.push(key);
    }
  }
  return {
    output: interpolateTemplateVars(template, variablesMap),
    usedKeys,
    resolvedKeys,
    unresolvedKeys,
  };
}

export function sanitizeVariableForExport(entry: GlobalVariableEntry): GlobalVariableEntry {
  if (!entry.isSecret) return structuredClone(entry);
  const maskedOverrides: Record<string, string> = {};
  for (const bId of Object.keys(entry.branchOverride ?? {})) {
    maskedOverrides[bId] = REDACTED_SECRET_MARKER;
  }
  return {
    ...structuredClone(entry),
    value: REDACTED_SECRET_MARKER,
    branchOverride: maskedOverrides,
  };
}

export function buildSettingsBundle(
  snapshot: Pick<CoreSnapshot, 'configs' | 'variables' | 'localizationOverrides' | 'systemMessages' | 'securityPolicy'>
): SettingsBundlePayload {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    configs: structuredClone(snapshot.configs),
    variables: snapshot.variables.map(sanitizeVariableForExport),
    localizationOverrides: structuredClone(snapshot.localizationOverrides),
    systemMessages: structuredClone(snapshot.systemMessages),
    securityPolicy: structuredClone(snapshot.securityPolicy),
  };
}

export function validateSettingsBundle(raw: unknown): {
  valid: boolean;
  bundle?: SettingsBundlePayload;
  errorsEn: string[];
  errorsAr: string[];
} {
  const errorsEn: string[] = [];
  const errorsAr: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      errorsEn: ['Import file must be a JSON object.'],
      errorsAr: ['يجب أن يكون ملف الاستيراد كائن JSON صالحاً.'],
    };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1) {
    errorsEn.push('Unsupported schemaVersion; expected 1.');
    errorsAr.push('إصدار المخطط غير مدعوم؛ المتوقع 1.');
  }

  const configs: GlobalConfigEntry[] = Array.isArray(obj.configs) ? (obj.configs as GlobalConfigEntry[]) : [];
  const variables: GlobalVariableEntry[] = Array.isArray(obj.variables) ? (obj.variables as GlobalVariableEntry[]) : [];
  const localizationOverrides: LocalizationOverrideEntry[] = Array.isArray(obj.localizationOverrides)
    ? (obj.localizationOverrides as LocalizationOverrideEntry[])
    : [];
  const systemMessages: SystemMessageEntry[] = Array.isArray(obj.systemMessages)
    ? (obj.systemMessages as SystemMessageEntry[])
    : [];

  configs.forEach((cfg, idx) => {
    const res = validateConfigEntry(cfg);
    if (!res.valid) {
      errorsEn.push(`Config #${idx + 1} (${cfg?.key || 'unnamed'}): ${res.errorsEn.join(' ')}`);
      errorsAr.push(`الإعداد #${idx + 1} (${cfg?.key || 'بدون اسم'}): ${res.errorsAr.join(' ')}`);
    }
  });

  variables.forEach((v, idx) => {
    const res = validateGlobalVariableEntry(v);
    if (!res.valid) {
      errorsEn.push(`Variable #${idx + 1} (${v?.key || 'unnamed'}): ${res.errorsEn.join(' ')}`);
      errorsAr.push(`المتغير #${idx + 1} (${v?.key || 'بدون اسم'}): ${res.errorsAr.join(' ')}`);
    }
  });

  localizationOverrides.forEach((l, idx) => {
    if (!l || !String(l.key ?? '').trim()) {
      errorsEn.push(`Localization override #${idx + 1}: key is required.`);
      errorsAr.push(`ترجمة مخصصة #${idx + 1}: المفتاح مطلوب.`);
    }
  });

  systemMessages.forEach((m, idx) => {
    if (!m || !String(m.code ?? '').trim()) {
      errorsEn.push(`System message #${idx + 1}: code is required.`);
      errorsAr.push(`رسالة نظام #${idx + 1}: الرمز مطلوب.`);
    }
  });

  if (errorsEn.length > 0) {
    return { valid: false, errorsEn, errorsAr };
  }

  return {
    valid: true,
    bundle: {
      schemaVersion: 1,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      configs,
      variables,
      localizationOverrides,
      systemMessages,
      securityPolicy:
        obj.securityPolicy && typeof obj.securityPolicy === 'object'
          ? (obj.securityPolicy as SecurityPolicyConfig)
          : undefined,
    },
    errorsEn: [],
    errorsAr: [],
  };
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

export function mergeCoreNavigation(
  existing: NavigationMenuEntry[],
  defaults: NavigationMenuEntry[]
): NavigationMenuEntry[] {
  const defaultCodes = new Set(defaults.map((d) => d.code));
  const replaceLegacyExpansion = !defaultCodes.has('expansion') && defaultCodes.has('exp_transport');
  const filteredExisting = replaceLegacyExpansion
    ? existing.filter((item) => item.code !== 'expansion' && item.id !== 'nav-exp')
    : existing;
  const seenCodes = new Set(filteredExisting.map((item) => item.code));
  const seenIds = new Set(filteredExisting.map((item) => item.id));
  const merged = [...filteredExisting];
  for (const def of defaults) {
    if (!seenCodes.has(def.code) && !seenIds.has(def.id)) {
      merged.push(structuredClone(def));
      seenCodes.add(def.code);
      seenIds.add(def.id);
    }
  }
  return merged.sort((a, b) => a.sortOrder - b.sortOrder);
}

