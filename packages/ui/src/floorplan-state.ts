export interface FilterVariantRecord<TFilters extends Record<string, string>> {
  id: string;
  name: string;
  filters: TFilters;
  isDefault?: boolean;
  isBuiltIn?: boolean;
  updatedAt: string;
}

export type FlexibleColumnLayoutMode = 'one-column' | 'two-columns' | 'three-columns';

export interface ResolvedFclLayout {
  mode: FlexibleColumnLayoutMode;
  showBegin: boolean;
  showMid: boolean;
  showEnd: boolean;
  beginColsClass: string;
  midColsClass: string;
  endColsClass: string;
}

export function sanitizeVariantName(raw: string): string {
  return raw.replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48);
}

export function buildVariantStorageKey(scopeKey: string): string {
  const safeScope = scopeKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'default';
  return `manara_fiori_variants_${safeScope}_v1`;
}

export function countActiveFilters(
  current: Record<string, string>,
  defaults: Record<string, string>,
  ignoreKeys: string[] = []
): number {
  const ignored = new Set(ignoreKeys);
  let count = 0;
  for (const key of Object.keys(current)) {
    if (ignored.has(key)) continue;
    const val = (current[key] ?? '').trim();
    const defVal = (defaults[key] ?? '').trim();
    if (val !== '' && val !== defVal) count += 1;
  }
  return count;
}

export function mergeBuiltInAndCustomVariants<TFilters extends Record<string, string>>(
  builtIn: FilterVariantRecord<TFilters>[],
  custom: FilterVariantRecord<TFilters>[]
): FilterVariantRecord<TFilters>[] {
  const builtInIds = new Set(builtIn.map((v) => v.id));
  const cleanCustom = custom.filter((v) => !builtInIds.has(v.id) && sanitizeVariantName(v.name).length > 0);
  return [...builtIn, ...cleanCustom];
}

export function loadStoredVariants<TFilters extends Record<string, string>>(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  scopeKey: string
): FilterVariantRecord<TFilters>[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(buildVariantStorageKey(scopeKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is FilterVariantRecord<TFilters> => Boolean(item && typeof item === 'object' && item.id && item.name && item.filters))
      .map((item) => ({
        ...item,
        name: sanitizeVariantName(String(item.name)),
        isBuiltIn: false,
      }))
      .filter((item) => item.name.length > 0);
  } catch {
    return [];
  }
}

export function persistCustomVariant<TFilters extends Record<string, string>>(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  scopeKey: string,
  name: string,
  filters: TFilters
): FilterVariantRecord<TFilters> | null {
  const cleanName = sanitizeVariantName(name);
  if (!cleanName) return null;
  const existing = loadStoredVariants<TFilters>(storage, scopeKey);
  const record: FilterVariantRecord<TFilters> = {
    id: `var-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: cleanName,
    filters: { ...filters },
    isBuiltIn: false,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  const next = [...existing.slice(-19), record];
  if (storage) {
    try {
      storage.setItem(buildVariantStorageKey(scopeKey), JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }
  return record;
}

export function removeStoredVariant(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  scopeKey: string,
  variantId: string
): FilterVariantRecord<Record<string, string>>[] {
  const existing = loadStoredVariants<Record<string, string>>(storage, scopeKey);
  const next = existing.filter((v) => v.id !== variantId);
  if (storage) {
    try {
      storage.setItem(buildVariantStorageKey(scopeKey), JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }
  return next;
}

export function resolveFclLayout(options: {
  hasMidColumn: boolean;
  hasEndColumn: boolean;
  midExpanded?: boolean;
  endExpanded?: boolean;
}): ResolvedFclLayout {
  const { hasMidColumn, hasEndColumn, midExpanded = false, endExpanded = false } = options;

  if (hasEndColumn && endExpanded) {
    return {
      mode: 'three-columns',
      showBegin: false,
      showMid: false,
      showEnd: true,
      beginColsClass: 'hidden',
      midColsClass: 'hidden',
      endColsClass: 'col-span-12',
    };
  }

  if (hasMidColumn && midExpanded && !hasEndColumn) {
    return {
      mode: 'two-columns',
      showBegin: false,
      showMid: true,
      showEnd: false,
      beginColsClass: 'hidden',
      midColsClass: 'col-span-12',
      endColsClass: 'hidden',
    };
  }

  if (hasMidColumn && hasEndColumn) {
    return {
      mode: 'three-columns',
      showBegin: true,
      showMid: true,
      showEnd: true,
      beginColsClass: 'hidden xl:block xl:col-span-3',
      midColsClass: 'hidden lg:block lg:col-span-5 xl:col-span-4',
      endColsClass: 'col-span-12 lg:col-span-7 xl:col-span-5',
    };
  }

  if (hasMidColumn) {
    return {
      mode: 'two-columns',
      showBegin: true,
      showMid: true,
      showEnd: false,
      beginColsClass: 'hidden lg:block lg:col-span-5',
      midColsClass: 'col-span-12 lg:col-span-7',
      endColsClass: 'hidden',
    };
  }

  return {
    mode: 'one-column',
    showBegin: true,
    showMid: false,
    showEnd: false,
    beginColsClass: 'col-span-12',
    midColsClass: 'hidden',
    endColsClass: 'hidden',
  };
}
