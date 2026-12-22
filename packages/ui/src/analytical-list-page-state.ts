export type AnalyticalViewMode = 'hybrid' | 'chart' | 'table';
export type AnalyticalChartType = 'column' | 'donut' | 'horizontal_bar';
export type FilterDisplayMode = 'visual' | 'compact';

export interface AnalyticalPageState {
  viewMode: AnalyticalViewMode;
  chartType: AnalyticalChartType;
  filterMode: FilterDisplayMode;
  selectedKpiId: string | null;
  selectedVisualFilterCategory: string | null;
  selectedVisualFilterValue: string | null;
  searchTerm: string;
}

export function createInitialAnalyticalState(overrides?: Partial<AnalyticalPageState>): AnalyticalPageState {
  return {
    viewMode: 'hybrid',
    chartType: 'column',
    filterMode: 'visual',
    selectedKpiId: null,
    selectedVisualFilterCategory: null,
    selectedVisualFilterValue: null,
    searchTerm: '',
    ...overrides,
  };
}

export function toggleFilterDisplayMode(current: FilterDisplayMode): FilterDisplayMode {
  return current === 'visual' ? 'compact' : 'visual';
}

export function selectVisualFilterSegment(
  state: AnalyticalPageState,
  category: string,
  value: string
): AnalyticalPageState {
  const isSame =
    state.selectedVisualFilterCategory === category && state.selectedVisualFilterValue === value;
  return {
    ...state,
    selectedVisualFilterCategory: isSame ? null : category,
    selectedVisualFilterValue: isSame ? null : value,
  };
}

export function clearAllAnalyticalFilters(state: AnalyticalPageState): AnalyticalPageState {
  return {
    ...state,
    selectedKpiId: null,
    selectedVisualFilterCategory: null,
    selectedVisualFilterValue: null,
    searchTerm: '',
  };
}

export function resolveActiveFilterCount(
  branchId: string,
  gradeLevel: string,
  subjectCode: string,
  state: AnalyticalPageState
): number {
  let count = 0;
  if (branchId !== 'all') count++;
  if (gradeLevel !== 'all') count++;
  if (subjectCode !== 'all') count++;
  if (state.selectedKpiId) count++;
  if (state.selectedVisualFilterValue) count++;
  if (state.searchTerm.trim()) count++;
  return count;
}
