import { describe, expect, it, vi } from 'vitest';
import { defineLovRegistry, MANARA_LOV_KEYS, resolveLovSource } from '@manara/ui';

describe('Manara LOV registry', () => {
  it('registers and resolves canonical record-group keys', () => {
    const loader = vi.fn(async () => []);
    const registry = defineLovRegistry({
      [MANARA_LOV_KEYS.students]: {
        permission: 'students.read',
        loadOptions: loader,
        minQueryLength: 2,
        cacheKey: 'sis-students',
      },
    });

    expect(resolveLovSource(registry, MANARA_LOV_KEYS.students)?.permission).toBe('students.read');
    expect(resolveLovSource(registry, MANARA_LOV_KEYS.students)?.loadOptions).toBe(loader);
    expect(resolveLovSource(registry, 'unknown.source')).toBeUndefined();
    expect(Object.isFrozen(registry)).toBe(true);
  });

  it('rejects incomplete or invalid source definitions', () => {
    expect(() => defineLovRegistry({ 'broken.source': {} })).toThrow('must provide options or loadOptions');
    expect(() => defineLovRegistry({ 'broken.source': { options: [], minQueryLength: -1 } })).toThrow('invalid minQueryLength');
  });
});
