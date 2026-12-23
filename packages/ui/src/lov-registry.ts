import type { LovOption } from './components/lov-field';

/** A named, reusable record group consumed by DynamicForm and LovField. */
export interface LovSource {
  options?: LovOption[];
  loadOptions?: (query: string, signal: AbortSignal) => Promise<LovOption[]>;
  /** Permission hint for the consuming feature; the API must enforce authorization. */
  permission?: string;
  /** Minimum query length for remote lookup sources. */
  minQueryLength?: number;
  /** Stable cache identity for a remote source. */
  cacheKey?: string;
}

export type LovRegistry = Readonly<Record<string, LovSource>>;

/** Creates an immutable-by-contract registry with normalized source keys. */
export function defineLovRegistry<T extends Record<string, LovSource>>(sources: T): Readonly<T> {
  for (const [key, source] of Object.entries(sources)) {
    if (!key.trim()) throw new Error('LOV source keys cannot be empty');
    if (!source.options && !source.loadOptions) {
      throw new Error(`LOV source "${key}" must provide options or loadOptions`);
    }
    if (source.minQueryLength !== undefined && source.minQueryLength < 0) {
      throw new Error(`LOV source "${key}" has an invalid minQueryLength`);
    }
  }
  return Object.freeze({ ...sources });
}

export function resolveLovSource(registry: LovRegistry | undefined, key: string | undefined): LovSource | undefined {
  if (!key) return undefined;
  return registry?.[key];
}

/** Canonical keys used across SIS, HR, Finance, and academic setup forms. */
export const MANARA_LOV_KEYS = {
  students: 'sis.students',
  guardians: 'sis.guardians',
  branches: 'core.branches',
  academicYears: 'academics.years',
  terms: 'academics.terms',
  courses: 'academics.courses',
  employees: 'hr.employees',
  feeItems: 'finance.fee-items',
  accounts: 'finance.accounts',
  suppliers: 'procurement.suppliers',
} as const;
