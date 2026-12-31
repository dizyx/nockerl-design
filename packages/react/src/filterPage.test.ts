import { expect, test } from 'bun:test';
import type { NockerlFilterValue } from './filter.js';
import { pagePlaces, pillFalls } from './filterPage.js';

type Step = [value: NockerlFilterValue, tried: NockerlFilterValue | undefined, at: number, goes: number | undefined];
const go = (...steps: Step[]): void => {
  const goesTo = pagePlaces();
  steps.forEach(([value, tried, at, goes], i) => expect([i, goesTo(value, tried, at)]).toEqual([i, goes]));
};

test('something new begins at the top, and without a filter the page is where it was before', () => {
  go([{}, undefined, 0, undefined], [{ kind: 'code' }, undefined, 700, 0], [{ kind: 'web' }, undefined, 90, 0], [{}, undefined, 40, 700], [{ kind: 'web' }, undefined, 300, 0], [{}, undefined, 0, 300]);
});

test('whoever has only tried something comes back to where he was', () => {
  const [code, web] = [{ kind: 'code' }, { kind: 'web' }];
  go([{}, undefined, 700, undefined], [{}, code, 700, 0], [{}, web, 10, 0], [{}, undefined, 0, 700]);
  // And whoever keeps it, too, as soon as nothing is chosen any more.
  go([{}, undefined, 700, undefined], [{}, code, 700, 0], [code, undefined, 0, 0], [code, web, 50, 0], [code, undefined, 0, 50], [{}, undefined, 60, 700]);
});

test('nothing happens when it stays the same, or when a page begins with a filter', () => {
  go([{ kind: 'code' }, undefined, 0, undefined], [{ kind: 'code' }, undefined, 200, undefined], [{}, undefined, 200, 200]);
});

test('down it goes and up it comes back, and at the top it is always there', () => {
  const falls = pillFalls(100);
  const scrolled = (to: number): boolean | undefined => falls(to, true);
  expect([104, 108, 111].map(scrolled)).toEqual([undefined, undefined, true]);
  // Another direction counts from the beginning.
  expect([108, 106, 104].map(scrolled)).toEqual([undefined, undefined, false]);
  expect([40, 60, 7].map(scrolled)).toEqual([false, true, false]);
  // The page moves by itself, and that says nothing. Only at the top it is always there.
  expect([300, 500, 200].map((to) => falls(to, false))).toEqual([undefined, undefined, undefined]);
  expect([205, 212].map(scrolled)).toEqual([undefined, true]);
  expect(falls(0, false)).toBe(false);
});
