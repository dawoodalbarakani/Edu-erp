import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('apps/web/src/index.css', 'utf8');
const primitives = readFileSync('packages/ui/src/components/primitives.tsx', 'utf8');

describe('Manara typography and direction foundations', () => {
  it('keeps Arabic and English font stacks mapped to document direction', () => {
    expect(css).toContain('html[dir="rtl"] body');
    expect(css).toContain('font-family: var(--font-ibm-arabic), var(--font-plus-jakarta)');
    expect(css).toContain('html[dir="ltr"] body');
    expect(css).toContain('font-family: var(--font-plus-jakarta), var(--font-ibm-arabic)');
  });

  it('uses balanced heading wrapping and tabular numerals for ERP values', () => {
    expect(css).toContain('h1,');
    expect(css).toContain('text-wrap: balance');
    expect(css).toContain('.tabular-nums');
    expect(css).toContain('font-variant-numeric: tabular-nums');
  });

  it('keeps shared labels and status text aligned to the logical start edge', () => {
    expect(primitives).toContain("'block text-start text-xs font-medium text-foreground mb-1.5'");
    expect(primitives).toContain("'inline-flex items-center gap-1.5 text-start text-xs font-medium'");
  });
});
