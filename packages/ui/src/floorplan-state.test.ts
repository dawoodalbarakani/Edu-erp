import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVariantStorageKey,
  countActiveFilters,
  loadStoredVariants,
  mergeBuiltInAndCustomVariants,
  persistCustomVariant,
  removeStoredVariant,
  resolveFclLayout,
  sanitizeVariantName,
} from './floorplan-state';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, val: string) => {
      map.set(key, val);
    },
  };
}

describe('Manara Fiori Design System — Pure Floorplan & Variant State Logic', () => {
  it('sanitizes custom view names and scopes storage keys safely', () => {
    assert.equal(sanitizeVariantName('  <script>Active\n View  '), 'script Active View');
    assert.equal(buildVariantStorageKey('admissions/pipeline?v=1'), 'manara_fiori_variants_admissions_pipeline_v_1_v1');
  });

  it('persists, loads, merges, and deletes custom FilterBar variants safely', () => {
    const storage = createMemoryStorage();
    const builtIn = [
      { id: 'all', name: 'All Applicants', filters: { stage: 'all', query: '' }, isBuiltIn: true, updatedAt: '2026-12-01' },
    ];

    const created = persistCustomVariant(storage, 'admissions', 'Ready to Enroll', {
      stage: 'approved',
      query: '',
    });
    assert.ok(created);
    assert.equal(created.isBuiltIn, false);
    assert.equal(created.filters.stage, 'approved');

    const loaded = loadStoredVariants<{ stage: string; query: string }>(storage, 'admissions');
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].name, 'Ready to Enroll');

    const merged = mergeBuiltInAndCustomVariants(builtIn, loaded);
    assert.equal(merged.length, 2);
    assert.equal(merged[0].id, 'all');
    assert.equal(merged[1].name, 'Ready to Enroll');

    const afterDelete = removeStoredVariant(storage, 'admissions', created.id);
    assert.equal(afterDelete.length, 0);
  });

  it('counts active non-default filters accurately', () => {
    const defaults = { stage: 'all', branch: 'all', query: '' };
    assert.equal(countActiveFilters({ stage: 'all', branch: 'all', query: '' }, defaults), 0);
    assert.equal(countActiveFilters({ stage: 'approved', branch: 'all', query: 'Layla' }, defaults), 2);
    assert.equal(countActiveFilters({ stage: 'approved', branch: 'all', query: 'Layla' }, defaults, ['query']), 1);
  });

  it('resolves FlexibleColumnLayout across 1, 2, 3 columns and expanded detail states', () => {
    const oneCol = resolveFclLayout({ hasMidColumn: false, hasEndColumn: false });
    assert.equal(oneCol.mode, 'one-column');
    assert.equal(oneCol.showBegin, true);
    assert.equal(oneCol.showMid, false);

    const twoCol = resolveFclLayout({ hasMidColumn: true, hasEndColumn: false });
    assert.equal(twoCol.mode, 'two-columns');
    assert.equal(twoCol.showBegin, true);
    assert.equal(twoCol.showMid, true);
    assert.equal(twoCol.showEnd, false);

    const twoColExpanded = resolveFclLayout({ hasMidColumn: true, hasEndColumn: false, midExpanded: true });
    assert.equal(twoColExpanded.showBegin, false);
    assert.equal(twoColExpanded.midColsClass, 'col-span-12');

    const threeCol = resolveFclLayout({ hasMidColumn: true, hasEndColumn: true });
    assert.equal(threeCol.mode, 'three-columns');
    assert.equal(threeCol.showBegin, true);
    assert.equal(threeCol.showMid, true);
    assert.equal(threeCol.showEnd, true);

    const endExpanded = resolveFclLayout({ hasMidColumn: true, hasEndColumn: true, endExpanded: true });
    assert.equal(endExpanded.showBegin, false);
    assert.equal(endExpanded.showMid, false);
    assert.equal(endExpanded.endColsClass, 'col-span-12');
  });
});
