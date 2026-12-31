import { expect, test } from 'bun:test';
import { haveRoom, highOf, namePlaces, peakPaths, THICK } from './peakLine.js';

const points = (path: string): [number, number][] => [...path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
/** How high one sees a peak: where the outer edges of its two sides meet. */
const seenHigh = ([x, y]: [number, number], [tipX, tipY]: [number, number]): number => y - tipY + (THICK / 2) * Math.hypot(1, (y - tipY) / (tipX - x));

test('a value is between 6 and what the number above it leaves over, and a zero is flat', () => {
  expect([0, -3, Number.NaN, 0.001, 50, 100, 300].map((value) => Math.round(highOf(value, 100, 132)))).toEqual([0, 0, 0, 6, 60, 114, 114]);
  expect(highOf(5, 0, 132)).toBe(0);
});

test('without words, the highest one takes all of the height', () => {
  const low = 22 - THICK / 2;
  const [foot, tip] = points(peakPaths([{ high: highOf(9, 9, 22), isCyan: false }], 200, low).gray).slice(1) as [[number, number], [number, number]];
  expect(low - seenHigh(foot, tip)).toBeCloseTo(0, 1);
});

test('one sees a steep peak as high as a flat one of the same value, and each stays in its room', () => {
  const highs = [6, 114, 60, 114, 20];
  const flat = (THICK / 2) * Math.hypot(1, 1 / 0.4);
  for (const wide of [1000, 224, 100, 40]) {
    const all = points(peakPaths(highs.map((high) => ({ high, isCyan: false })), wide, 132).gray);
    const room = wide / highs.length;
    for (const [i, high] of highs.entries()) {
      const [left, tip, right] = all.slice(1 + 3 * i) as [number, number][];
      expect([seenHigh(left!, tip!), tip![0], left![0] >= i * room, right![0] <= (i + 1) * room], `${wide} ${i}`).toEqual([expect.closeTo(high + flat, 1), expect.closeTo((i + 0.5) * room, 1), true, true]);
    }
  }
});

test('the line goes from one edge to the other, and only a piece of it is cyan', () => {
  const { gray, cyan } = peakPaths([{ high: 40, isCyan: false }, { high: 0, isCyan: false }, { high: 50, isCyan: true }], 300, 132);
  expect(gray).toBe('M0 132L34 132L50 92L66 132L230 132M270 132L300 132');
  expect(cyan).toBe('M229.5 132L230 132L250 82L270 132L270.5 132');
  expect(peakPaths([], 300, 132)).toEqual({ gray: 'M0 132L300 132', cyan: '' });
});

test('a number has room when it is no wider than the one of its peak, and the highest one only has to leave its neighbors alone', () => {
  expect(haveRoom([20, 20, 20], [10, 90, 40], 32)).toBe(true);
  expect(haveRoom([20, 20, 36], [10, 90, 40], 32)).toBe(false);
  // Far above the others there is nothing beside it.
  expect(haveRoom([20, 60, 20], [10, 90, 40], 32)).toBe(true);
  expect(haveRoom([20, 60, 20], [10, 90, 80], 32)).toBe(false);
  expect(haveRoom([], [], 32)).toBe(true);
});

/** From where to where each name goes, and in which line. One that is left out is not in it. */
const names = (wide: number, ...widths: number[]) => namePlaces(widths, wide)?.flatMap((one, i) => (one ? [{ i, line: one.line, left: one.left, right: one.left + widths[i]! }] : []));
/** Free between two that stand beside each other, and at both ends. */
const free = (all: NonNullable<ReturnType<typeof names>>, wide: number): number[] => [all[0]!.left, wide - all.at(-1)!.right, ...all.slice(1).map((one, i) => one.left - all[i]!.right)];

test('names stand in one line, or every other one stands lower, or a long one has to break', () => {
  expect(names(224, 38, 25, 45, 24, 28)!.map(({ line }) => line)).toEqual([0, 0, 0, 0, 0]);
  expect(names(168, 38, 25, 45, 24, 28)!.map(({ line }) => line)).toEqual([0, 1, 0, 1, 0]);
  expect([names(168, 120, 25, 45, 24, 28), names(40, 60)]).toEqual([undefined, undefined]);
});

test('of many without room, some are left out, and the first and the last never', () => {
  const HOURS = [28, 22, 24, 24, 24, 24, 24, 24, 24, 23];
  for (const [wide, count, there] of [
    [155, 10, [0, 3, 6, 9]],
    [130, 9, [0, 4, 8]],
    [100, 10, [0, 9]],
    [100, 8, [0, 7]],
  ] as const) {
    const all = names(wide, ...HOURS.slice(0, count))!;
    expect([wide, all.map(({ i }) => i), all.every(({ line }) => line === 0)]).toEqual([wide, [...there], true]);
    expect(free(all, wide).every((one, i) => one >= (i < 2 ? 0 : 6)), `${free(all, wide)}`).toBe(true);
  }
  // Not even two of them have room.
  expect(names(50, ...HOURS)).toBeUndefined();
});
