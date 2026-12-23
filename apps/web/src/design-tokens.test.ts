import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const stylesheet = readFileSync('apps/web/src/index.css', 'utf8');

function readRule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = stylesheet.match(new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`));
  return match?.[1] ?? '';
}

describe('Manara semantic design token contract', () => {
  it('defines the core semantic tokens for light and dark themes', () => {
    const requiredTokens = [
      '--background',
      '--foreground',
      '--card',
      '--card-foreground',
      '--surface',
      '--surface-foreground',
      '--surface-subtle',
      '--surface-elevated',
      '--primary',
      '--primary-foreground',
      '--muted',
      '--muted-foreground',
      '--border',
      '--input',
      '--ring',
      '--focus-ring',
      '--success',
      '--warning',
      '--danger',
      '--info',
    ];

    for (const token of requiredTokens) {
      expect(readRule(':root'), `missing light token ${token}`).toMatch(new RegExp(`^${token}:\\s*[^;]+;`, 'm'));
      expect(readRule('.dark'), `missing dark token ${token}`).toMatch(new RegExp(`^${token}:\\s*[^;]+;`, 'm'));
    }
  });

  it('maps semantic surface and focus tokens into Tailwind theme colors', () => {
    const theme = readRule('@theme inline');
    expect(theme).toContain('--color-surface: var(--surface);');
    expect(theme).toContain('--color-surface-foreground: var(--surface-foreground);');
    expect(theme).toContain('--color-surface-subtle: var(--surface-subtle);');
    expect(theme).toContain('--color-surface-elevated: var(--surface-elevated);');
    expect(theme).toContain('--color-focus-ring: var(--focus-ring);');
  });

  it('retains all named theme presets and both direction-specific font stacks', () => {
    for (const preset of ['fiori-horizon', 'corporate-slate', 'royal-emerald', 'deep-sapphire', 'warm-amber']) {
      expect(stylesheet).toContain(`[data-theme-preset="${preset}"]`);
    }

    expect(stylesheet).toContain('html[dir="rtl"] body');
    expect(stylesheet).toContain('html[dir="ltr"] body');
    expect(stylesheet).toContain('--font-ibm-arabic');
    expect(stylesheet).toContain('--font-plus-jakarta');
  });
});
