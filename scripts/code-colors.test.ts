// The words of code can be read in the box that code stands in, in both themes, and on every line that has
// a wash of its own.
import { expect, test } from 'bun:test';
import { THEMES, contrast } from './contrast';

const WORDS = ['keyword', 'function', 'string', 'number', 'type', 'comment'];
const wash = (color: string, share: number): string => `color-mix(in srgb, var(--color-${color}) ${share}%, transparent)`;
const LINES = {
  'a plain line': 'transparent',
  'a highlighted line': wash('accent-primary', 12),
  'an added line': wash('status-success', 14),
  'a removed line': wash('status-error', 14),
};

test.each(Object.entries(LINES))('%s', (_line, background) => {
  for (const theme of THEMES) {
    for (const word of WORDS) {
      const reached = contrast(`var(--color-code-${word})`, background, 'color-canvas-alt', theme);
      expect(reached, `${word} in the ${theme} theme`).toBeGreaterThan(4.5);
    }
  }
});
