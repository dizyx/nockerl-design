// An app with Tailwind 4 has all of its names beside ours. When a name means one thing here and another one there, only one of the two
// wins, and everything that expects the other one looks wrong.
import { Glob } from 'bun';
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const PARTS = join(ROOT, 'packages/react/src');

/** Every name in a style sheet, with the values that it has there. */
function valuesOf(sheet: string): Map<string, string> {
  const found = new Map<string, Set<string>>();
  for (const [, name, value] of readFileSync(sheet, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g))
    found.set(name!, (found.get(name!) ?? new Set()).add(value!.replace(/\s+/g, ' ').trim()));
  return new Map([...found].map(([name, values]) => [name, [...values].join(' | ')]));
}

const ours = valuesOf(join(ROOT, 'build/web/tokens.css'));
// The pictures need Tailwind as well, so it is installed there.
const theirs = valuesOf(Bun.resolveSync('tailwindcss/theme.css', join(ROOT, 'pictures')));
const other = [...ours.keys()].filter((name) => theirs.has(name) && theirs.get(name) !== ours.get(name)).sort();

test('only two of our names mean something else in Tailwind, and those go with 3.0', () => {
  // Both sheets were really read, and they have names in common.
  expect(ours.get('--font-weight-medium')).toBe('500');
  expect(theirs.get('--font-weight-medium')).toBe('500');
  expect(other).toEqual(['--font-weight-bold', '--font-weight-semibold']);
});

test('no part of ours uses one of them', () => {
  const files = [...new Glob('**/*.{ts,tsx}').scanSync(PARTS)];
  expect(files.length).toBeGreaterThan(100);
  const used = files.flatMap((file) => {
    const code = readFileSync(join(PARTS, file), 'utf8');
    return other.filter((name) => new RegExp(`${name}(?![\\w-])`).test(code)).map((name) => `${file} uses ${name}`);
  });
  expect(used).toEqual([]);
});
