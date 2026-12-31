import { expect, test } from 'bun:test';
import { nextStop, type KeyBox } from './filterKeys.js';

/** Things of 40 by 20, each at its column and its line. */
const at = (...places: [column: number, line: number][]): KeyBox[] => places.map(([x, y]) => ({ left: x * 50, right: x * 50 + 40, top: y * 30, bottom: y * 30 + 20 }));
const goes = (boxes: KeyBox[], from: number, ...keys: string[]): (number | undefined)[] => keys.map((key) => nextStop(boxes, from, key));
const ALL = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];

test('the arrows go to whoever is nearest there', () => {
  // 0 1 2
  // 3 4
  const two = at([0, 0], [1, 0], [2, 0], [0, 1], [1, 1]);
  expect(goes(two, 1, ...ALL)).toEqual([0, 2, undefined, 4, 0, 4]);
  expect(goes(two, 2, ...ALL)).toEqual([1, 3, undefined, 4, 0, 4]);
  expect(goes(two, 3, ...ALL)).toEqual([2, 4, 0, undefined, 0, 4]);
});

test('from group to group they go on beside each other, although all of one group come first', () => {
  // 0 1   4 5
  // 2 3   6
  const groups = at([0, 0], [1, 0], [0, 1], [1, 1], [4, 0], [5, 0], [4, 1]);
  expect(goes(groups, 1, 'ArrowRight', 'ArrowDown')).toEqual([4, 3]);
  expect(goes(groups, 6, 'ArrowLeft', 'ArrowUp', 'ArrowRight')).toEqual([3, 4, undefined]);
});

test('from right to left, the end of a line is at its left', () => {
  // 2 1 0
  //   4 3
  const boxes = at([2, 0], [1, 0], [0, 0], [2, 1], [1, 1]);
  expect(nextStop(boxes, 2, 'ArrowLeft', true)).toBe(3);
  expect(nextStop(boxes, 3, 'ArrowRight', true)).toBe(2);
  expect(nextStop(boxes, 0, 'ArrowLeft', true)).toBe(1);
});

test('any other key is not for them', () => expect(goes(at([0, 0], [1, 0]), 0, 'a', 'Enter', 'Tab')).toEqual([undefined, undefined, undefined]));
