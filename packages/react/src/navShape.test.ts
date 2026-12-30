import { expect, test } from 'bun:test';
import { largeAt, lineWithPeaks, peakAt, peakBeside, seenAt, straightPieces, type NavPiece } from './navShape.js';
import { feetAt, pulledPeak } from './navPull.js';

const gapsOf = (...gaps: [number, number][]): NavPiece[] => gaps.map(([from, to]) => ({ from, to }));
const pieces = (...gaps: [number, number][]): number[][] => straightPieces(200, gapsOf(...gaps)).map(({ from, to }) => [from, to]);
const line = (peaks: number[], ...gaps: [number, number][]) => lineWithPeaks(200, gapsOf(...gaps), peaks.map(peakAt)).map((piece) => piece.map(([along, away]) => [along, away]));

test('the line has a gap for each sign', () => {
  expect(pieces()).toEqual([[0, 200]]);
  expect(pieces([19, 49], [85, 115])).toEqual([[0, 19], [49, 85], [115, 200]]);
  expect(pieces([85, 115], [30, 170])).toEqual([[0, 30], [170, 200]]); // in any order, and one inside of another one
  expect(pieces([-300, 500])).toEqual([]);
  expect(pieces([-300, 50])).toEqual([[50, 200]]);
});

test('what a peak comes out of is one piece with it', () => {
  const peak = [[76, 0], [100, 27], [124, 0]];
  expect(line([100])).toEqual([[[0, 0], ...peak, [200, 0]]]);
  // Between two signs.
  expect(line([100], [19, 49], [85, 115], [151, 181])).toEqual([[[0, 0], [19, 0]], [[49, 0], ...peak, [151, 0]], [[181, 0], [200, 0]]]);
  // On its way, a foot can be where the line has its gap for another sign.
  expect(line([100], [60, 90])).toEqual([[[0, 0], [60, 0]], [...peak, [200, 0]]]);
  expect(line([10])).toEqual([[[-14, 0], [10, 27], [34, 0], [200, 0]]]);
  // Two peaks are two pages, also right beside each other.
  expect(line([122, 50])).toEqual([[[0, 0], [26, 0], [50, 27], [74, 0], [98, 0], [122, 27], [146, 0], [200, 0]]]);
  expect(line([50, 98])).toEqual([[[0, 0], [26, 0], [50, 27], [74, 0], [98, 27], [122, 0], [200, 0]]]);
});

test('a sign gets large when the mouse comes, and its neighbors a little', () => {
  const table = [[0, 1], [12, 0.883], [24, 0.625], [36, 0.367], [48, 0.25], [72, 0.125], [96, 0], [500, 0]] as const;
  for (const [away, part] of table) expect(largeAt(away)).toBeCloseTo(part, 3);
  expect(largeAt(-20)).toBe(largeAt(20));
  const all = Array.from({ length: 100 }, (_, i) => largeAt(i));
  expect(all.slice(1).every((one, i) => one <= all[i]! && all[i]! - one < 0.03)).toBe(true); // it only gets smaller, and never at once
});

test('what was there before goes first', () => {
  const seen = (out: number, isSide: boolean, isBeside: boolean): number[] => {
    const { solid, ground, gaps, names, ends, signs } = seenAt(out, 0, { isSide, isBeside });
    return [solid, ground, gaps, names, ends, signs].map((one) => Math.round(one * 100));
  };
  const table: [number, boolean, boolean, number[]][] = [
    // Beside the page one sees through it.
    [0, true, true, [0, 0, 100, 0, 0, 100]],
    [0.06, true, true, [0, 10, 50, 0, 0, 100]],
    [0.5, true, true, [0, 100, 0, 14, 0, 100]],
    [1, true, true, [0, 100, 0, 100, 100, 100]],
    // Above it one does not.
    [0.2, true, false, [50, 0, 0, 0, 0, 100]],
    [1, true, false, [100, 0, 0, 100, 100, 100]],
    // Across the top there is no gap, and the signs go before the list comes.
    [0, false, false, [100, 0, 0, 0, 0, 100]],
    [0.2, false, false, [100, 0, 0, 0, 0, 39]],
    [1, false, false, [100, 0, 0, 100, 100, 0]],
  ];
  for (const [out, isSide, isBeside, expected] of table) expect([out, ...seen(out, isSide, isBeside)]).toEqual([out, ...expected]);
});

test('the names go before the list with all projects comes, and one never sees through that', () => {
  const seen = (out: number, all: number, isSide: boolean, isBeside: boolean): number[] => {
    const { solid, ground, gaps, names, ends, crosses, beside, all: list, signs } = seenAt(out, all, { isSide, isBeside });
    return [solid, ground, gaps, names, ends, crosses, beside, list, signs].map((one) => Math.round(one * 100));
  };
  const table: [number, number, boolean, boolean, number[]][] = [
    // From the page, with room for the names or without it.
    [0, 0, true, true, [0, 0, 100, 0, 0, 0, 100, 0, 100]],
    [0, 0.06, true, true, [6, 0, 50, 0, 0, 0, 92, 0, 100]],
    [0, 0.35, true, true, [96, 0, 0, 0, 0, 0, 0, 0, 100]],
    [0, 1, true, false, [100, 0, 0, 0, 0, 0, 0, 100, 100]],
    // From the names beside the page. They keep the room that they have there.
    [1, 0, true, true, [0, 100, 0, 100, 100, 100, 100, 0, 100]],
    [1, 0.35, true, true, [96, 100, 0, 0, 0, 0, 0, 0, 100]],
    [1, 1, true, true, [100, 100, 0, 0, 0, 0, 0, 100, 100]],
    // Across the top the signs stay away.
    [1, 0.35, false, false, [100, 0, 0, 0, 0, 0, 0, 0, 0]],
    [0, 1, false, false, [100, 0, 0, 0, 0, 0, 0, 100, 0]],
  ];
  for (const [out, all, isSide, isBeside, expected] of table) expect([out, all, ...seen(out, all, isSide, isBeside)]).toEqual([out, all, ...expected]);
  // The x comes last, when the line is beyond it.
  expect([0.9, 0.95, 1].map((out) => seenAt(out, 0, { isSide: true, isBeside: true }).crosses)).toEqual([0, 0, 1]);
});

test('a second peak makes room when the first one comes by, and grows again behind it', () => {
  const second = peakAt(300);
  const left = (first: number, part = 1): number => Math.round(peakBeside(second, peakAt(first), part).deep * 10) / 10;
  expect([100, 252, 264, 276, 300, 336, 400].map((first) => left(first))).toEqual([27, 27, 13.5, 0, 0, 13.5, 27]);
  expect(left(100, 0.5)).toBe(13.5); // while it comes
  // Only the foot on its side counts.
  const leaning = { at: 100, deep: 60, before: 30, after: 190 };
  expect([302, 46].map((at) => Math.round(peakBeside(peakAt(at), leaning, 1).deep * 10) / 10)).toEqual([13.5, 27]);
  // One that is flat needs no room.
  expect(peakBeside(second, { ...peakAt(300), deep: 0 }, 1)).toEqual(second);
});

test('two peaks that come close to each other stay one line, also when somebody pulls one of them', () => {
  for (const pulled of [0, 60, 300]) {
    const first = pulledPeak(300, pulled, feetAt(pulled, true), { isSide: true, width: 800 });
    for (let at = 0; at <= 800; at += 0.5) {
      const pieces = lineWithPeaks(800, [], [first, peakBeside(peakAt(at), first, 1)].filter(({ deep }) => deep > 0.3));
      expect([pulled, at, pieces.length]).toEqual([pulled, at, 1]);
      // And it never goes back along itself.
      const along = pieces[0]!.map(([one]) => one);
      expect(along.every((one, i) => i === 0 || one >= along[i - 1]!)).toBe(true);
    }
  }
});
