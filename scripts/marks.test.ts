// The logo beside text is worked out from the app icon. These are the numbers that were agreed on: the
// peaks keep the place and the size they always had, and the line lies below them.
import { expect, test } from 'bun:test';
import { PRODUCTS, markFiles, readArt } from './marks';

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
