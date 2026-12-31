import { describe, expect, test } from 'bun:test';
import { facesOf, lineAround, middlesOf, mountainOf, namesThere, namesWithRoom, slopeOf } from './mountains.js';

const DAYS = [31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 5, 52, 47, 90, 64, 73, 18, 11, 58, 96, 77, 69, 102, 34, 15, 81, 54];
const highsOf = (values: readonly number[], height: number): number[] => values.map((value) => mountainOf(value, Math.max(...values), height));

describe('the mountains of many values', () => {
  test('the highest one has room for its number above it, the smallest one is still a mountain, and a zero is none', () => {
    expect([mountainOf(102, 102, 132), mountainOf(0, 102, 132), mountainOf(0, 0, 132)]).toEqual([108, 0, 0]);
    expect(mountainOf(1, 1000, 132)).toBeCloseTo(5.1, 1);
    // a small one is as high as its drawing
    expect([mountainOf(52, 52, 26), mountainOf(0, 52, 26)]).toEqual([25.4, 0]);
    expect(mountainOf(1, 1000, 26)).toBeCloseTo(3, 1);
    // nothing is higher than the drawing, also with a `max` that is too small
    expect(mountainOf(300, 100, 132)).toBe(108);
  });

  test('the first one begins where the line begins, the last one ends where it ends, and all have the same distance', () => {
    const highs = highsOf(DAYS, 110);
    const middles = middlesOf(highs, 395, slopeOf(110, 395, 30));
    expect(middles[0]).toBeCloseTo(highs[0]! / 2, 5);
    expect(middles.at(-1)).toBeCloseTo(395 - highs.at(-1)! / 2, 5);
    const steps = middles.slice(1).map((x, i) => x - middles[i]!);
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(1e-9);
  });

  for (const wide of [168, 224, 395, 760]) {
    test(`in ${wide} no foot goes beyond the line`, () => {
      const sets = [DAYS, [1, 90, ...DAYS], [...DAYS, 100, 1], [102, ...DAYS, 102], [0, 0, 102, ...DAYS.map(() => 0)], DAYS.map(() => 7)];
      for (const values of sets) {
        const highs = highsOf(values, 96);
        const slope = slopeOf(96, wide, values.length);
        const over = middlesOf(highs, wide, slope).flatMap((x, i) => [highs[i]! * slope - x, x + highs[i]! * slope - wide]);
        expect(Math.max(...over)).toBeLessThan(0.01);
      }
    });
  }

  test('with a lot of them in little room all are steeper, so each one can still be seen', () => {
    expect([slopeOf(110, 395, 30), slopeOf(110, 395, 24), slopeOf(80, 171, 24), slopeOf(26, 132, 14)]).toEqual([0.5, 0.5, 0.5, 0.42]);
    expect(slopeOf(132, 168, 30)).toBeCloseTo(0.23, 2);
  });

  test('both faces meet a little behind the middle', () => {
    expect(facesOf(100, 80, 108, 0.5)).toEqual({ light: 'M60 108L100 28L110.4 108Z', shade: 'M100 108L100 28L140 108Z' });
    expect(lineAround(100, 80, 108, 0.5, 395)).toBe('M0 108L60 108L100 28L140 108L395 108');
    expect(lineAround(100, 0, 108, 0.5, 395)).toBe('M0 108L395 108');
  });

  test('the first and the last name are always there, and others as often as they have room', () => {
    const middles = (wide: number, many: number): number[] => Array.from({ length: many }, (_, i) => (i * wide) / (many - 1));
    const names = (wide: number, many: number, each: number): readonly number[] => {
      const there = namesThere(many, wide);
      return namesWithRoom(there, there.map(() => each), middles(wide, many), wide);
    };
    expect(names(395, 30, 38)).toEqual([0, 15, 29]);
    expect(names(395, 24, 38)).toEqual([0, 12, 23]);
    expect(names(168, 30, 38)).toEqual([0, 29]);
    expect(names(760, 30, 38)).toEqual([0, 7, 15, 22, 29]);
    expect(names(168, 30, 150)).toEqual([0, 29]);
  });
});
