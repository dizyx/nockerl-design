// Four sessions in a row, each of them 100 wide with nothing between them, and one sees 200 of it. The same numbers as in the tests of the Kotlin package.
import { expect, test } from 'bun:test';
import { comesInto, heldAt, outOfView, type RowPiece } from './sessionRow.js';

const [first, second, third, last] = [0, 1, 2, 3].map((i) => ({ from: i * 100, to: i * 100 + 100 })) as [RowPiece, RowPiece, RowPiece, RowPiece];
const seenFrom = (from: number): RowPiece => ({ from, to: from + 200 });

test('it says at which edge the open one is held', () => {
  expect([seenFrom(0), seenFrom(100), seenFrom(101)].map((seen) => heldAt(second, seen))).toEqual([undefined, undefined, 'start']);
  expect(heldAt(last, seenFrom(199))).toBe('end');
  expect(heldAt(last, seenFrom(199.6))).toBeUndefined();
});

test('one that is wider than what one sees is never held at the end', () => {
  expect(heldAt({ from: 100, to: 400 }, seenFrom(50))).toBeUndefined();
});

test('whoever gets opened comes into view, with something of whoever stands next to it', () => {
  expect(comesInto(first, seenFrom(0), 30)).toBe(0); // nothing has to move
  expect(comesInto(third, seenFrom(0), 30)).toBe(130);
  expect(comesInto(last, seenFrom(0), 30)).toBe(230);
  expect(comesInto(second, seenFrom(200), 30)).toBe(70);
  expect(comesInto(first, seenFrom(200), 30)).toBe(0);
  expect(comesInto({ from: 100, to: 400 }, seenFrom(0), 30)).toBe(100); // too wide, so one sees its beginning
});

test('one is out of view when one does not see the sign in front of its name', () => {
  expect([0, 20, 30].map((from) => outOfView(third, undefined, seenFrom(from), 28))).toEqual(['end', 'end', undefined]);
  expect([0, 20, 40].map((from) => outOfView(first, undefined, seenFrom(from), 28))).toEqual([undefined, undefined, 'start']);
});

test('it is out of view, too, when the open one stands in front of it', () => {
  // The open one is held at the beginning, from 100 to 200, and hides the second one. At the end, from 200 to 300, it hides the third one.
  expect([second, third].map((one) => outOfView(one, first, seenFrom(100), 28))).toEqual(['start', undefined]);
  expect([second, third].map((one) => outOfView(one, last, seenFrom(100), 28))).toEqual([undefined, 'end']);
});
