// What has changed in some files, as numbers and as words. The same table is in the tests of the part on Android.
import { expect, test } from 'bun:test';
import { fileSaid, linesSaid, mountainsOf, sumOf, type Mountain, type NockerlChangedFile } from './changes.js';
import { MOUNTAIN } from './taskRange.js';

/** Files with so many new and old lines, the newest first. The first ones are being written. */
const files = (lines: readonly (readonly [added?: number, removed?: number])[], writing = 0): NockerlChangedFile[] => lines.map(([added, removed], i) => ({ path: `${i}.ts`, added, removed, isWriting: i < writing }));
const round = (value: number): number => Math.round(value * 10) / 10;
const inShort = (all: readonly Mountain[]): (string | number)[] => all.flatMap(({ id, x, high }) => [id.replace('.ts', ''), round(x), round(high)]);
const SIX = [[124, 31], [18, 4], [96], [42, 6], [0, 58], [3, 1]] as const;

test.each<[string, NockerlChangedFile[], number, (string | number)[], (string | number)[]]>([
  ['six, and the newest one is being written', files(SIX, 1), 330, ['5', 26, 22, '4', 78, 49.9, '3', 130, 46.5, '2', 182, 60.8, '1', 234, 35.4], ['0', 295, 74]],
  ['the same six, and nobody writes any more', files(SIX), 330, ['5', 27.5, 22, '4', 79.6, 49.9, '3', 131.6, 46.5, '2', 183.7, 60.8, '1', 235.8, 35.4, '0', 287.8, 74], []],
  ['one', files([[96]]), 330, ['0', 165, 74], []],
  ['one that has only just begun', files([[1]], 1), 330, [], ['0', 295, 24.7]],
  ['two lines are no high mountain, also when there is nothing else', files([[2]]), 330, ['0', 165, 29.9], []],
  ['a picture has no lines', files([[], [40]]), 330, ['1', 82.5, 74, '0', 247.5, 12], []],
  ['two at once', files([[24], [6], [24]], 2), 330, ['2', 95, 74], ['1', 225, 43, '0', 295, 74]],
  ['there is no room for anything', files([[4], [4]], 1), 0, [], []],
])('%s', (_, all, width, done, writing) => {
  const line = mountainsOf(all, width);
  expect([inShort(line.done), inShort(line.writing)]).toEqual([done, writing]);
});

test('the oldest ones fall off at the left, and the sum still counts them', () => {
  const sixty = files(Array.from({ length: 60 }, () => [10, 2]));
  const { done } = mountainsOf(sixty, 330);
  expect([done.length, done[0]!.id, done.at(-1)!.id]).toEqual([23, '22.ts', '0.ts']);
  expect(sumOf(sixty)).toEqual({ files: 60, added: 600, removed: 120 });
  // Whoever writes has the end of the line, and at most so much of it.
  const writes = mountainsOf(files(Array.from({ length: 60 }, () => [10]), 40), 330);
  expect([writes.done.length, writes.writing.length, writes.writing[0]!.id, writes.writing.at(-1)!.id]).toEqual([9, 14, '13.ts', '0.ts']);
});

test('whatever has changed, all of it stands within the width and in its order', () => {
  let seed = 7;
  const upTo = (most: number): number => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * (most + 1));
  for (let round = 0; round < 400; round++) {
    const width = 200 + upTo(900);
    const { done, writing, slope } = mountainsOf(files(Array.from({ length: 1 + upTo(round % 2 ? 6 : 90) }, () => [upTo(round % 3 ? 40 : 4000), upTo(9)]), upTo(round % 4 ? 1 : 3)), width);
    const about = `${round}: ${width}`;
    const inside = [...done.map(({ x, high }) => [x - MOUNTAIN * high, x + MOUNTAIN * high]), ...writing.map(({ x, high }) => [x - slope * high, x + slope * high])] as [number, number][];
    expect([about, inside.filter(([left, right]) => left < -0.01 || right > width + 0.01)]).toEqual([about, []]);
    const places = [...done, ...writing].map(({ x }) => x);
    expect([about, [...places].sort((a, b) => a - b)]).toEqual([about, places]);
    expect([about, [...done, ...writing].filter(({ high }) => high < 12 || high > 74.01)]).toEqual([about, []]);
  }
});

test('in words', () => {
  expect([linesSaid({ added: 1240, removed: 1 }), linesSaid({ added: 0, removed: 2 }), linesSaid({})]).toEqual(['1,240 new lines, 1 old line', '2 old lines', '']);
  expect(
    [
      { path: 'src/pump/Pump.tsx', added: 12, removed: 1, isWriting: true },
      { path: 'src/pump/lid.ts', added: 1, state: 'new' as const },
      { path: 'LICENSE', removed: 21, state: 'gone' as const },
      { path: 'src/peak.ts', from: 'src/line.ts', added: 2 },
      { path: 'pictures/pump.png' },
    ].map(fileSaid),
  ).toEqual([
    'Pump.tsx, being written, 12 new lines, 1 old line, in src/pump',
    'lid.ts, new file, 1 new line, in src/pump',
    'LICENSE, gone, 21 old lines',
    'peak.ts, 2 new lines, it was src/line.ts before',
    'pump.png, in pictures',
  ]);
});
