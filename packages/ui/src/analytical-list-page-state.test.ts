import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAllAnalyticalFilters,
  createInitialAnalyticalState,
  resolveActiveFilterCount,
  selectVisualFilterSegment,
  toggleFilterDisplayMode,
} from './analytical-list-page-state';

test('createInitialAnalyticalState establishes default hybrid view and visual filter mode', () => {
  const state = createInitialAnalyticalState();
  assert.equal(state.viewMode, 'hybrid');
  assert.equal(state.chartType, 'column');
  assert.equal(state.filterMode, 'visual');
  assert.equal(state.selectedVisualFilterValue, null);

  const custom = createInitialAnalyticalState({ viewMode: 'chart', filterMode: 'compact' });
  assert.equal(custom.viewMode, 'chart');
  assert.equal(custom.filterMode, 'compact');
});

test('toggleFilterDisplayMode alternates between visual and compact filters', () => {
  assert.equal(toggleFilterDisplayMode('visual'), 'compact');
  assert.equal(toggleFilterDisplayMode('compact'), 'visual');
});

test('selectVisualFilterSegment toggles selection or clears if already selected', () => {
  const initial = createInitialAnalyticalState();
  const selected = selectVisualFilterSegment(initial, 'gradeBand', 'distinction');
  assert.equal(selected.selectedVisualFilterCategory, 'gradeBand');
  assert.equal(selected.selectedVisualFilterValue, 'distinction');

  const toggledOff = selectVisualFilterSegment(selected, 'gradeBand', 'distinction');
  assert.equal(toggledOff.selectedVisualFilterCategory, null);
  assert.equal(toggledOff.selectedVisualFilterValue, null);

  const switched = selectVisualFilterSegment(selected, 'gradeBand', 'warning');
  assert.equal(switched.selectedVisualFilterCategory, 'gradeBand');
  assert.equal(switched.selectedVisualFilterValue, 'warning');
});

test('clearAllAnalyticalFilters resets all visual filters and search', () => {
  const dirty = {
    ...createInitialAnalyticalState(),
    selectedKpiId: 'kpi-honors',
    selectedVisualFilterCategory: 'gradeBand',
    selectedVisualFilterValue: 'distinction',
    searchTerm: 'stu-001',
  };
  const cleared = clearAllAnalyticalFilters(dirty);
  assert.equal(cleared.selectedKpiId, null);
  assert.equal(cleared.selectedVisualFilterValue, null);
  assert.equal(cleared.searchTerm, '');
  assert.equal(cleared.viewMode, 'hybrid');
});

test('resolveActiveFilterCount computes total applied active filters', () => {
  const base = createInitialAnalyticalState();
  assert.equal(resolveActiveFilterCount('all', 'all', 'all', base), 0);
  assert.equal(resolveActiveFilterCount('br-riyadh', 'Grade 10', 'all', base), 2);

  const active = { ...base, selectedVisualFilterValue: 'distinction', searchTerm: 'Leila' };
  assert.equal(resolveActiveFilterCount('br-riyadh', 'Grade 10', 'all', active), 4);
});
