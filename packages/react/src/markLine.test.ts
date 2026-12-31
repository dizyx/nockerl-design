import { describe, expect, test } from 'bun:test';
import { HIGH, markPaths, nearest, placeOf, SLOPE } from './markLine.js';

const FOOT = HIGH * SLOPE;
const marks = (...places: number[]) => places.map((x) => ({ x, high: HIGH }));
/** The numbers of each piece of a path. */
const pieces = (path: string): number[][][] => path.split('M').slice(1).map((piece) => piece.split('L').map((point) => point.split(' ').map(Number)));
/** Every piece of the line on its ground, from left to right. */
const flat = (path: string, low: number): number[][] => pieces(path).flatMap((points) => points.slice(1).flatMap(([x, y], i) => (y === low && points[i]![1] === low ? [[points[i]![0]!, x!]] : []))).filter(([from, to]) => to! - from! > 0.6);

describe('the line with marks', () => {
  test('without a mark it is only a line', () => {
    expect(markPaths([], 171, 40)).toEqual({ gray: 'M0 40L171 40', red: '' });
    expect(markPaths([{ x: 40, high: 0 }], 171, 40)).toEqual({ gray: 'M0 40L171 40', red: '' });
  });

  test('a mark is a peak, and the line has a gap there', () => {
    const { gray, red } = markPaths(marks(60, 120), 171, 40);
    expect(flat(gray, 40)).toEqual([[0, 60 - FOOT], [60 + FOOT, 120 - FOOT], [120 + FOOT, 171]]);
    expect(pieces(red).map((points) => points[2])).toEqual([[60, 6], [120, 6]]);
  });

  test('two that are close to each other are one ridge: the sides meet, and nothing lies on something else', () => {
    const { gray, red } = markPaths(marks(80, 60), 171, 40);
    expect(flat(gray, 40)).toEqual([[0, 60 - FOOT], [80 + FOOT, 171]]);
    expect(pieces(red)).toHaveLength(1);
    const [, , first, between, second] = pieces(red)[0]!;
    expect([first, second]).toEqual([[60, 6], [80, 6]]);
    expect(between![0]).toBe(70);
    expect(between![1]).toBeCloseTo(6 + 10 / SLOPE, 1);
  });

  test('many at the same time are one, and a low one inside of a high one is not there', () => {
    expect(markPaths(marks(60, 60, 60), 171, 40)).toEqual(markPaths(marks(60), 171, 40));
    expect(markPaths([...marks(60), { x: 62, high: 4 }, { x: 57, high: 3 }], 171, 40)).toEqual(markPaths(marks(60), 171, 40));
  });

  test('the first and the last one stand on the line, too', () => {
    expect([placeOf(0, 171, HIGH), placeOf(1, 171, HIGH), placeOf(0.5, 171, HIGH)]).toEqual([FOOT, 171 - FOOT, 85.5]);
    const every = pieces(markPaths(marks(placeOf(0, 171, HIGH), placeOf(1, 171, HIGH)), 171, 40).red).flat().map(([x]) => x!);
    expect([Math.min(...every), Math.max(...every)]).toEqual([0, 171]);
  });

  test('whoever points at the line means the nearest mark, and nobody when it is far away', () => {
    expect([nearest([20, 60, 140], 45, 24), nearest([20, 60, 140], 100, 24), nearest([], 5, 24), nearest([20, 60], 40, 24)]).toEqual([1, undefined, undefined, 0]);
  });

  test('of a few at the same place, each side means another one', () => {
    expect([19, 20, 21].map((x) => nearest([20, 20, 20], x, 24))).toEqual([0, 0, 2]);
  });

  for (const many of [2, 7, 40, 200]) {
    test(`with ${many} of them, the line is either gray or red, and never both`, () => {
      const { gray, red } = markPaths(marks(...Array.from({ length: many }, (_, i) => placeOf(((i * 37) % many) / many, 171, HIGH))), 171, 40);
      const [lines, ridges] = [flat(gray, 40), pieces(red).map((points) => [points[1]![0]!, points.at(-2)![0]!])];
      for (const [from, to] of lines) for (const [left, right] of ridges) expect(Math.min(to!, right!) - Math.max(from!, left!)).toBeLessThanOrEqual(0.011);
      const all = [...lines, ...ridges].reduce((sum, [from, to]) => sum + to! - from!, 0);
      expect(all).toBeCloseTo(171, 0);
    });
  }
});
