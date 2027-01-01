// Four sessions in a row, each of them 100 wide with nothing between them, and one sees 200 of it. The same numbers as in the tests of the Kotlin package.
import { expect, test } from 'bun:test';
import { comesInto, heldAt, heldWide, mostHeld, outOfView, type RowPiece } from './sessionRow.js';

const [first, second, third, last] = [0, 1, 2, 3].map((i) => ({ from: i * 100, to: i * 100 + 100 })) as [RowPiece, RowPiece, RowPiece, RowPiece];
const seenFrom = (from: number, wide = 200): RowPiece => ({ from, to: from + wide });

test('it says at which edge the open one is held', () => {
  expect([seenFrom(0), seenFrom(100), seenFrom(101)].map((seen) => heldAt(second, seen))).toEqual([undefined, undefined, 'start']);
  expect(heldAt(last, seenFrom(199))).toBe('end');
  expect(heldAt(last, seenFrom(199.6))).toBeUndefined();
});

test('held at an edge, it takes 40 percent of what one sees, and never less than one needs to know it', () => {
  expect([300, 200, 180, 120].map((wide) => mostHeld(seenFrom(0, wide), 72))).toEqual([120, 80, 72, 72]);
});

test('the edge pushes it together, one pixel for each pixel of the row, until it has its least width', () => {
  // It is 180 wide, and one sees 250 of the row. So 100 are left of it.
  const [atStart, atEnd] = [{ from: 100, to: 280 }, { from: 300, to: 480 }];
  expect([100, 130, 180, 240].map((from) => heldWide(atStart, seenFrom(from, 250), 72))).toEqual([180, 150, 100, 100]);
  expect([230, 200, 150, 50].map((from) => heldWide(atEnd, seenFrom(from, 250), 72))).toEqual([180, 150, 100, 100]);
});

test('a short one keeps its width at both edges', () => {
  expect([140, 250].map((from) => heldWide({ from: 100, to: 180 }, seenFrom(from, 250), 72))).toEqual([80, 80]);
  expect([100, 0].map((from) => heldWide({ from: 300, to: 380 }, seenFrom(from, 250), 72))).toEqual([80, 80]);
});

test('one that is wider than what one sees is never held at the end', () => {
  const wide: RowPiece = { from: 100, to: 400 };
  expect(heldAt(wide, seenFrom(50))).toBeUndefined();
  expect([50, 150].map((from) => heldWide(wide, seenFrom(from), 72))).toEqual([300, 250]);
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
  expect([0, 20, 30].map((from) => outOfView(third, undefined, seenFrom(from), 28, 72))).toEqual(['end', 'end', undefined]);
  expect([0, 20, 40].map((from) => outOfView(first, undefined, seenFrom(from), 28, 72))).toEqual([undefined, undefined, 'start']);
});

test('it is out of view, too, when the open one stands in front of it', () => {
  // The open one is held at the beginning and takes 80 there, from 100 to 180. At the end it takes them from 220 to 300.
  expect([second, third].map((one) => outOfView(one, first, seenFrom(100), 28, 72))).toEqual(['start', undefined]);
  expect([second, third].map((one) => outOfView(one, last, seenFrom(100), 28, 72))).toEqual([undefined, 'end']);
  // The sign of one begins 28 further on, so it stands beside the open one or behind it.
  expect([160, 150].map((from) => outOfView({ from, to: 240 }, first, seenFrom(100), 28, 72))).toEqual([undefined, 'start']);
  expect([190, 195].map((from) => outOfView({ from, to: 260 }, last, seenFrom(100), 28, 72))).toEqual([undefined, 'end']);
});
