import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const primitives = readFileSync('packages/ui/src/components/primitives.tsx', 'utf8');

describe('Manara shared primitive accessibility contract', () => {
  it('uses the semantic focus token for keyboard-visible control focus', () => {
    expect(primitives).toContain('focus-visible:ring-focus-ring');
    expect(primitives).not.toContain('focus-visible:ring-ring');
  });

  it('uses logical positioning for the shared drawer edges', () => {
    expect(primitives).toContain("side === 'end' ? 'end-0 border-s' : 'start-0 border-e'");
  });

  it('keeps reduced-motion preferences enabled for animated tab transitions', () => {
    expect(primitives).toContain('<MotionConfig reducedMotion="user">');
  });

  it('visually communicates invalid state on every shared form control', () => {
    const invalidState = 'aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20';
    for (const control of ['export const Input', 'export const Textarea', 'export const NativeSelect']) {
      const start = primitives.indexOf(control);
      expect(start, control).toBeGreaterThanOrEqual(0);
      const end = primitives.indexOf(');', start);
      expect(primitives.slice(start, end)).toContain(invalidState);
    }
  });
});
