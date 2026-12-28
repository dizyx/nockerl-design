// The logo beside text is worked out from the app icon. These are the numbers that were agreed on: the
// peaks keep the place and the size they always had, and the line lies below them.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PRODUCTS, markFiles, readArt } from './marks';
import { SIZES } from './marks-svg';

test('the peaks keep their grid, and the line comes with them', async () => {
  const { logo } = await readArt();
  expect(logo.box).toEqual({ x: 12, y: 20, width: 72, height: 56 });
  expect(logo.peaks).toEqual([
    [[20, 72], [36, 36], [52, 72]],
    [[32, 72], [48, 24], [64, 72]],
    [[44, 72], [60, 32], [76, 72]],
  ]);
  expect(logo.line).toEqual({ x1: 14.667, x2: 81.333, y: 73.154, width: 4.103 });
});

test('every product has a sign of one line around a drawing', async () => {
  const { signs } = await readArt();
  expect(signs.map(({ product, name, glyph }) => [product, name, glyph.paths.length])).toEqual([
    ['voice', 'Nockerl Voice', 4],
    ['security', 'Nockerl Security', 4],
    ['ctxms', 'Nockerl CtxMS', 5],
    ['design', 'Nockerl Design', 5],
  ]);
  for (const { outline, glyph } of signs) {
    expect([outline.width, glyph.width]).toEqual([2.5, 3.6]);
    // Shapes such as a rounded rectangle arrive as paths, and nothing in them went wrong.
    for (const path of glyph.paths) expect(path).toMatch(/^M[-\d.]+ [-\d.]+( ?[LAQZ][-\d. ]*)+$/);
  }
});

test('a drawing reaches every platform', async () => {
  const files = [...(await markFiles()).keys()];
  for (const product of PRODUCTS) expect(files.filter((file) => file.includes(`${product}.imageset`))).toHaveLength(3);
  expect(files).toContain('packages/react/src/marks.ts');
  expect(files).toContain('Sources/NockerlDesign/NockerlLogoDrawing.swift');
});

test('a name beside its sign is there for both surfaces, and its words are drawings', async () => {
  const files = await markFiles();
  const lockups = [...files].filter(([path]) => path.startsWith('logos/lockups/'));
  expect(lockups.map(([path]) => path.slice('logos/lockups/'.length)).sort()).toEqual(PRODUCTS.flatMap((product) => [`${product}-on-dark.svg`, `${product}.svg`]).sort());
  for (const [path, svg] of lockups) {
    expect(svg, path).not.toContain('<text');
    const [, name] = /aria-label="([^"]+)"/.exec(svg)!;
    const words = [...svg.matchAll(/<path d="([^"]+)" fill="(#[0-9a-f]{6})" \/>/g)];
    // Nothing is cut off, neither the end of a "y" nor the round part of a "g".
    const [x, y, width, height] = /viewBox="([^"]+)"/.exec(svg)![1]!.split(' ').map(Number) as [number, number, number, number];
    for (const [, d] of words) {
      const points = d!.match(/-?[\d.]+/g)!.map(Number);
      const inside = (from: number, to: number, axis: 0 | 1): boolean => points.every((value, i) => i % 2 !== axis || (value >= from && value <= to));
      expect([inside(x, x + width, 0), inside(y, y + height, 1)], path).toEqual([true, true]);
    }
    // One drawing for "Nockerl" and one for the word of the product, and each letter has one shape or more.
    expect(words, path).toHaveLength(name!.split(' ').length);
    words.forEach(([, d], i) => expect(d!.match(/M/g)!.length, path).toBeGreaterThanOrEqual(name!.split(' ')[i]!.length));
  }
  const colorsOf = (path: string): string[] => [...files.get(path)!.matchAll(/ fill="(#[0-9a-f]{6})" \/>/g)].map(([, color]) => color!);
  expect([colorsOf('logos/lockups/voice.svg'), colorsOf('logos/lockups/voice-on-dark.svg')]).toEqual([['#222222', '#0e7490'], ['#ffffff', '#0cc0df']]);
});

test('the files have the sizes and the gaps of the component', () => {
  const read = (path: string): string => readFileSync(join(import.meta.dir, '..', path), 'utf8');
  const component = read('packages/react/src/primitives/Lockup.tsx');
  const part = (rule: RegExp): number => Number(rule.exec(component)![1]);
  expect(SIZES.gap).toBe(part(/\.nk-lock \{[^}]*gap: calc\(var\(--nk-lock-size\) \* ([\d.]+)\)/));
  expect(SIZES.words).toBe(part(/font-size: calc\(var\(--nk-lock-size\) \* ([\d.]+)\)/));
  expect(SIZES.between).toBe(part(/\.nk-lock__words \{[^}]*gap: ([\d.]+)em/));
  const tracking = /letter-spacing: var\((--[\w-]+)\)/.exec(component)![1]!;
  expect(SIZES.tracking).toBe(Number(new RegExp(`${tracking}: (-?[\\d.]+)em`).exec(read('build/web/tokens.css'))![1]));
});
