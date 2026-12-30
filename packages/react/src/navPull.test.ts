// The line of an app at a finger: how far its feet run apart, where a name has room in its peak, and what it means to let go. The numbers are the ones of
// Android.
import { expect, test } from 'bun:test';
import { feetAt, letsGoAt, nameInPeak, nameSize, pulledPeak, signAt } from './navPull';
import { largeAt, PEAK_DEEP } from './navShape';

const close = (is: number, to: number, by = 0.06): void => expect(Math.abs(is - to)).toBeLessThan(by);

test('the feet run apart, and across the top sooner than at the side', () => {
  for (const [away, side, across] of [[27, 24, 24], [40, 28.7, 73.1], [56, 35.7, 118.6], [86, 53.9, 216.6], [120, 85.8, 357.1], [158, 144.4, 560], [338, 1700, 560]] as const) {
    close(feetAt(away - PEAK_DEEP, true), side);
    close(feetAt(away - PEAK_DEEP, false), across);
  }
});

test('at an end of the line across the top, the other half of the peak gets what is outside of the window', () => {
  const both = (at: number, away: number): [number, number] => {
    const { before, after } = pulledPeak(at, away - PEAK_DEEP, feetAt(away - PEAK_DEEP, false), { isSide: false, width: 443 });
    return [before, after];
  };
  for (const [at, away, before, after] of [[30, 56, 118.6, 207.3], [30, 86, 216.6, 403.2], [30, 158, 560, 560], [139, 56, 118.6, 118.6], [139, 86, 216.6, 294.2], [358, 56, 152.3, 118.6], [358, 86, 348.2, 216.6], [413, 56, 207.3, 118.6]] as const) {
    const [one, other] = both(at, away);
    close(one, before);
    close(other, after);
  }
  // At the side, both halves are the same everywhere.
  expect(pulledPeak(30, 59, 54, { isSide: true, width: 443 })).toEqual({ at: 30, deep: 86, before: 54, after: 54 });
});

test('a name in the peak is as large as it has room there, and never sticks out of it', () => {
  for (const [at, away, name, size, middle, top, seen] of [
    [30, 40, 90, 18.3, 39.8, 7, 1],
    [30, 40, 305, 8.4, 54.2, 7, 0],
    [30, 56, 305, 14.4, 82.5, 7, 1],
    [30, 86, 305, 26, 137.8, 9.1, 1],
    [30, 158, 305, 32, 166.5, 26, 1],
    [221, 56, 90, 27.5, 221, 7, 1],
    [221, 56, 305, 14.1, 221, 7, 1],
    [221, 86, 305, 25.6, 221, 9.1, 1],
    [358, 56, 90, 29.2, 352, 7, 1],
    [358, 86, 305, 27.6, 297.3, 9.1, 1],
    [358, 158, 305, 32, 276.5, 26, 1],
  ] as const) {
    const pulled = away - PEAK_DEEP;
    const its = nameInPeak(pulledPeak(at, pulled, feetAt(pulled, false), { isSide: false, width: 443 }), name, 60, 443);
    close(its.scale * 32, size);
    close(its.middle, middle, 0.12);
    close(its.top, top);
    close(its.seen, seen);
    // 14 stay free to both edges of the window.
    expect(its.middle - (name * its.scale) / 2).toBeGreaterThan(13.9);
    expect(its.middle + (name * its.scale) / 2).toBeLessThan(429.1);
  }
});

test('the closest name is the largest, and its neighbors a little', () => {
  for (const [away, part, size] of [[0, 1, 32], [12, 0.883, 30.1], [24, 0.625, 26], [36, 0.367, 21.9], [48, 0.25, 20], [72, 0.125, 18], [96, 0, 16]] as const) {
    close(largeAt(away), part, 0.001);
    close(nameSize(largeAt(away)), size);
  }
});

test('a finger is at the closest sign, and the next one has to be closer by 4', () => {
  const at = new Map([['one', 84], ['two', 132], ['three', 180]]);
  expect([signAt(84, at, undefined), signAt(107, at, 'one'), signAt(109, at, undefined)]).toEqual(['one', 'one', 'two']);
  // In the middle of the two it stays at the one where it was.
  expect([signAt(109, at, 'one'), signAt(107, at, 'two'), signAt(111, at, 'one')]).toEqual(['one', 'two', 'two']);
  // Behind the last one there is nothing, and one that has gone does not count.
  expect([signAt(218, at, 'three'), signAt(219, at, 'three'), signAt(45, at, undefined), signAt(180, at, 'gone'), signAt(84, new Map(), 'one')]).toEqual(['three', undefined, undefined, 'three', undefined]);
});

test('letting go is a sign, all names, or nothing', () => {
  const at = (away: number, sign?: string, slides = false, isSide = true): string => letsGoAt({ along: 100, away }, sign, ['open', 'beside'], { isSide, slides });
  expect([at(39, 'one'), at(40, 'one'), at(300, 'one')]).toEqual(['nothing', 'sign', 'sign']);
  expect([at(55, 'one', false, false), at(56, 'one', false, false)]).toEqual(['nothing', 'sign']);
  expect([at(80, 'open'), at(80, 'beside'), at(80)]).toEqual(['names', 'names', 'names']);
  // Whoever only slides stays close to the line.
  expect([at(4, 'one', true), at(4, 'open', true), at(4, undefined, true)]).toEqual(['sign', 'nothing', 'nothing']);
});
