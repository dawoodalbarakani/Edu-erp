export type ObjectPageNavigationMode = 'anchor' | 'icon-tab';
export type ObjectPageEditMode = 'display' | 'edit' | 'create';
export type ObjectMessageSeverity = 'error' | 'warning' | 'info' | 'success';

export interface ObjectMessageItem {
  id: string;
  severity: ObjectMessageSeverity;
  title: string;
  description?: string;
  sectionId?: string;
  fieldLabel?: string;
}

export interface ObjectMessageSummary {
  total: number;
  errors: number;
  warnings: number;
  infos: number;
  successes: number;
  highestSeverity: ObjectMessageSeverity | null;
  sorted: ObjectMessageItem[];
}

const SEVERITY_RANK: Record<ObjectMessageSeverity, number> = {
  error: 0,
  warning: 1,
  info: 2,
  success: 3,
};

export function summarizeObjectMessages(messages: ObjectMessageItem[]): ObjectMessageSummary {
  let errors = 0;
  let warnings = 0;
  let infos = 0;
  let successes = 0;

  for (const msg of messages) {
    if (msg.severity === 'error') errors += 1;
    else if (msg.severity === 'warning') warnings += 1;
    else if (msg.severity === 'info') infos += 1;
    else if (msg.severity === 'success') successes += 1;
  }

  const sorted = [...messages].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
  const highestSeverity = sorted[0]?.severity ?? null;

  return {
    total: messages.length,
    errors,
    warnings,
    infos,
    successes,
    highestSeverity,
    sorted,
  };
}

export interface ObjectSectionPosition {
  id: string;
  top: number;
}

export function resolveActiveSectionOnScroll(
  sections: ObjectSectionPosition[],
  thresholdOffset = 140
): string | null {
  if (sections.length === 0) return null;

  const passed = sections.filter((s) => s.top <= thresholdOffset);
  if (passed.length > 0) {
    return passed[passed.length - 1]!.id;
  }
  return sections[0]!.id;
}

export interface ObjectPageLifecycleState {
  mode: ObjectPageEditMode;
  isDirty: boolean;
  hasDraft: boolean;
  errorCount: number;
  headerCollapsed: boolean;
  headerPinned: boolean;
}

export interface ResolvedObjectPageChrome {
  isEditing: boolean;
  isSnapped: boolean;
  showFooterBar: boolean;
  showDraftBadge: boolean;
  canSave: boolean;
  canDiscard: boolean;
}

export function resolveObjectPageChrome(state: ObjectPageLifecycleState): ResolvedObjectPageChrome {
  const isEditing = state.mode === 'edit' || state.mode === 'create';
  const isSnapped = state.headerCollapsed && !state.headerPinned;
  const showFooterBar = isEditing || state.isDirty || state.errorCount > 0;
  const showDraftBadge = state.hasDraft || (isEditing && state.isDirty);
  const canSave = isEditing && state.errorCount === 0;
  const canDiscard = isEditing || state.isDirty || state.hasDraft;

  return {
    isEditing,
    isSnapped,
    showFooterBar,
    showDraftBadge,
    canSave,
    canDiscard,
  };
}

export interface ObjectDraftSnapshot<TData extends object> {
  objectId: string;
  data: TData;
  savedAt: string;
}

export function buildObjectDraftStorageKey(scopeKey: string, objectId: string): string {
  const safeScope = scopeKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'object';
  const safeId = objectId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'new';
  return `manara_object_draft_${safeScope}_${safeId}_v1`;
}

export function loadObjectDraft<TData extends object = Record<string, unknown>>(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  scopeKey: string,
  objectId: string
): ObjectDraftSnapshot<TData> | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(buildObjectDraftStorageKey(scopeKey, objectId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ObjectDraftSnapshot<TData>>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
      return null;
    }
    return {
      objectId: String(parsed.objectId || objectId),
      data: parsed.data as TData,
      savedAt: String(parsed.savedAt || ''),
    };
  } catch {
    return null;
  }
}

export function saveObjectDraft<TData extends object = Record<string, unknown>>(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  scopeKey: string,
  objectId: string,
  data: TData
): ObjectDraftSnapshot<TData> | null {
  const snapshot: ObjectDraftSnapshot<TData> = {
    objectId,
    data,
    savedAt: new Date().toISOString(),
  };
  if (!storage) return snapshot;
  try {
    storage.setItem(buildObjectDraftStorageKey(scopeKey, objectId), JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
  return snapshot;
}

export function clearObjectDraft(
  storage: Pick<Storage, 'removeItem'> | null | undefined,
  scopeKey: string,
  objectId: string
): void {
  if (!storage) return;
  try {
    storage.removeItem(buildObjectDraftStorageKey(scopeKey, objectId));
  } catch {
    // ignore storage errors
  }
}

export interface MobileNavSummary<T extends { id: string }> {
  activeSection: T | null;
  activeIndex: number;
  total: number;
}

export function resolveMobileNavSummary<T extends { id: string }>(
  sections: readonly T[],
  activeSectionId: string
): MobileNavSummary<T> {
  const total = sections.length;
  if (total === 0) {
    return { activeSection: null, activeIndex: 0, total: 0 };
  }
  const foundIdx = sections.findIndex((s) => s.id === activeSectionId);
  const idx = foundIdx >= 0 ? foundIdx : 0;
  return {
    activeSection: sections[idx]!,
    activeIndex: idx + 1,
    total,
  };
}

export function toggleDrawerSubsectionGroup(
  expandedIds: readonly string[],
  sectionId: string
): string[] {
  if (expandedIds.includes(sectionId)) {
    return expandedIds.filter((id) => id !== sectionId);
  }
  return [...expandedIds, sectionId];
}
