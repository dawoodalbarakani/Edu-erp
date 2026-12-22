import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildObjectDraftStorageKey,
  clearObjectDraft,
  loadObjectDraft,
  resolveActiveSectionOnScroll,
  resolveMobileNavSummary,
  resolveObjectPageChrome,
  saveObjectDraft,
  summarizeObjectMessages,
  toggleDrawerSubsectionGroup,
  type ObjectMessageItem,
} from './object-page-state';

describe('object-page-state pure Fiori Object Page helpers', () => {
  it('summarizes and sorts validation messages by severity priority', () => {
    const items: ObjectMessageItem[] = [
      { id: '1', severity: 'info', title: 'Draft synced' },
      { id: '2', severity: 'warning', title: 'Review budget variance', sectionId: 'finance' },
      { id: '3', severity: 'error', title: 'Approval owner required', sectionId: 'general' },
      { id: '4', severity: 'success', title: 'Tax ID verified' },
      { id: '5', severity: 'error', title: 'Effective date invalid', sectionId: 'general' },
    ];

    const summary = summarizeObjectMessages(items);
    assert.equal(summary.total, 5);
    assert.equal(summary.errors, 2);
    assert.equal(summary.warnings, 1);
    assert.equal(summary.infos, 1);
    assert.equal(summary.successes, 1);
    assert.equal(summary.highestSeverity, 'error');
    assert.deepEqual(
      summary.sorted.map((m) => m.severity),
      ['error', 'error', 'warning', 'info', 'success']
    );
  });

  it('resolves active anchor section cleanly as page scrolls', () => {
    const sections = [
      { id: 'overview', top: -420 },
      { id: 'financials', top: 80 },
      { id: 'approvals', top: 540 },
      { id: 'documents', top: 960 },
    ];
    assert.equal(resolveActiveSectionOnScroll(sections, 140), 'financials');
    assert.equal(resolveActiveSectionOnScroll([{ id: 'overview', top: 300 }, { id: 'financials', top: 700 }], 140), 'overview');
    assert.equal(resolveActiveSectionOnScroll([], 140), null);
  });

  it('resolves header snap, draft badge, and footer visibility across display and edit modes', () => {
    const displayClean = resolveObjectPageChrome({
      mode: 'display',
      isDirty: false,
      hasDraft: false,
      errorCount: 0,
      headerCollapsed: true,
      headerPinned: false,
    });
    assert.equal(displayClean.isEditing, false);
    assert.equal(displayClean.isSnapped, true);
    assert.equal(displayClean.showFooterBar, false);
    assert.equal(displayClean.canSave, false);

    const editPinnedInvalid = resolveObjectPageChrome({
      mode: 'edit',
      isDirty: true,
      hasDraft: true,
      errorCount: 2,
      headerCollapsed: true,
      headerPinned: true,
    });
    assert.equal(editPinnedInvalid.isEditing, true);
    assert.equal(editPinnedInvalid.isSnapped, false);
    assert.equal(editPinnedInvalid.showFooterBar, true);
    assert.equal(editPinnedInvalid.showDraftBadge, true);
    assert.equal(editPinnedInvalid.canSave, false);
    assert.equal(editPinnedInvalid.canDiscard, true);

    const createReady = resolveObjectPageChrome({
      mode: 'create',
      isDirty: true,
      hasDraft: false,
      errorCount: 0,
      headerCollapsed: false,
      headerPinned: false,
    });
    assert.equal(createReady.canSave, true);
    assert.equal(createReady.showDraftBadge, true);
  });

  it('persists, loads, and clears scoped Object Page drafts safely', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    const key = buildObjectDraftStorageKey('erp-contract', 'OBJ-2026-409');
    assert.equal(key, 'manara_object_draft_erp-contract_OBJ-2026-409_v1');

    saveObjectDraft(mockStorage, 'erp-contract', 'OBJ-2026-409', { title: 'Updated Term', amount: 42000 });
    const loaded = loadObjectDraft<{ title: string; amount: number }>(mockStorage, 'erp-contract', 'OBJ-2026-409');
    assert.equal(loaded?.data.title, 'Updated Term');
    assert.equal(loaded?.data.amount, 42000);

    clearObjectDraft(mockStorage, 'erp-contract', 'OBJ-2026-409');
    assert.equal(loadObjectDraft(mockStorage, 'erp-contract', 'OBJ-2026-409'), null);
  });

  it('resolves mobile drawer summary and collapsible subsection toggles', () => {
    const sections = [
      { id: 'general', label: 'General' },
      { id: 'items', label: 'Items' },
      { id: 'timeline', label: 'Timeline' },
    ];
    const second = resolveMobileNavSummary(sections, 'items');
    assert.equal(second.activeSection?.id, 'items');
    assert.equal(second.activeIndex, 2);
    assert.equal(second.total, 3);

    const fallback = resolveMobileNavSummary(sections, 'missing');
    assert.equal(fallback.activeSection?.id, 'general');
    assert.equal(fallback.activeIndex, 1);

    const empty = resolveMobileNavSummary([], 'general');
    assert.equal(empty.activeSection, null);
    assert.equal(empty.activeIndex, 0);
    assert.equal(empty.total, 0);

    const opened = toggleDrawerSubsectionGroup(['general'], 'items');
    assert.deepEqual(opened, ['general', 'items']);
    const collapsed = toggleDrawerSubsectionGroup(opened, 'general');
    assert.deepEqual(collapsed, ['items']);
  });
});
