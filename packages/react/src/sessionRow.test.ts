// Four sessions in a row, each of them 100 wide with nothing between them, and one sees 200 of it. The same numbers as in the tests of the Kotlin package.
import { expect, test } from 'bun:test';
import { comesInto, heldAt, heldWide, mostHeld, outOfView, staysIn, type RowPiece } from './sessionRow.js';

const [first, second, third, last] = [0, 1, 2, 3].map((i) => ({ from: i * 100, to: i * 100 + 100 })) as [RowPiece, RowPiece, RowPiece, RowPiece];
const seenFrom = (from: number, wide = 200): RowPiece => ({ from, to: from + wide });

test('it says at which edge the open one is held', () => {
  expect([seenFrom(0), seenFrom(100), seenFrom(101)].map((seen) => heldAt(second, seen))).toEqual([undefined, undefined, 'start']);
  expect(heldAt(last, seenFrom(199))).toBe('end');
  expect(heldAt(last, seenFrom(199.6))).toBeUndefined();
});

test('mostHeld is forty percent of what one sees, and at least least', () => {
  expect(mostHeld(seenFrom(0, 300), 72)).toBe(120);
  expect(mostHeld(seenFrom(0, 200), 72)).toBe(80);
  expect(mostHeld(seenFrom(0, 180), 72)).toBe(72);
  expect(mostHeld(seenFrom(0, 120), 72)).toBe(72);
});

test('a held chip gets narrower smoothly at the start edge down to mostHeld, and never jumps', () => {
  // Chip is 180 wide at [100, 280], seen is 250 wide so mostHeld = 100.
  const long: RowPiece = { from: 100, to: 280 };
  expect(heldWide(long, seenFrom(100, 250), 72)).toBe(180);
  expect(staysIn(long, seenFrom(100, 250), 72)).toEqual({ from: 100, to: 280 });
  expect(heldWide(long, seenFrom(130, 250), 72)).toBe(150);
  expect(staysIn(long, seenFrom(130, 250), 72)).toEqual({ from: 130, to: 280 });
  expect(heldWide(long, seenFrom(180, 250), 72)).toBe(100);
  expect(staysIn(long, seenFrom(180, 250), 72)).toEqual({ from: 180, to: 280 });
  expect(heldWide(long, seenFrom(240, 250), 72)).toBe(100);
  expect(staysIn(long, seenFrom(240, 250), 72)).toEqual({ from: 240, to: 340 });
});

test('a held chip gets narrower smoothly at the end edge down to mostHeld, and never jumps', () => {
  // Chip is 180 wide at [300, 480], seen is 250 wide so mostHeld = 100.
  const long: RowPiece = { from: 300, to: 480 };
  expect(heldWide(long, seenFrom(230, 250), 72)).toBe(180);
  expect(staysIn(long, seenFrom(230, 250), 72)).toEqual({ from: 300, to: 480 });
  expect(heldWide(long, seenFrom(200, 250), 72)).toBe(150);
  expect(staysIn(long, seenFrom(200, 250), 72)).toEqual({ from: 300, to: 450 });
  expect(heldWide(long, seenFrom(150, 250), 72)).toBe(100);
  expect(staysIn(long, seenFrom(150, 250), 72)).toEqual({ from: 300, to: 400 });
  expect(heldWide(long, seenFrom(50, 250), 72)).toBe(100);
  expect(staysIn(long, seenFrom(50, 250), 72)).toEqual({ from: 200, to: 300 });
});

test('a chip not wider than mostHeld keeps its full width at both edges', () => {
  // Seen is 250 wide so mostHeld = 100; chip is 80 wide.
  const small: RowPiece = { from: 100, to: 180 };
  expect(heldWide(small, seenFrom(140, 250), 72)).toBe(80);
  expect(staysIn(small, seenFrom(140, 250), 72)).toEqual({ from: 140, to: 220 });
  expect(heldWide(small, seenFrom(250, 250), 72)).toBe(80);
  expect(staysIn(small, seenFrom(250, 250), 72)).toEqual({ from: 250, to: 330 });
  const endSmall: RowPiece = { from: 300, to: 380 };
  expect(heldWide(endSmall, seenFrom(100, 250), 72)).toBe(80);
  expect(staysIn(endSmall, seenFrom(100, 250), 72)).toEqual({ from: 270, to: 350 });
  expect(heldWide(endSmall, seenFrom(0, 250), 72)).toBe(80);
  expect(staysIn(endSmall, seenFrom(0, 250), 72)).toEqual({ from: 170, to: 250 });
});

test('one that is wider than what one sees is never held at the end', () => {
  const wide: RowPiece = { from: 100, to: 400 };
  expect(heldAt(wide, seenFrom(50))).toBeUndefined();
  expect(staysIn(wide, seenFrom(50), 72)).toEqual({ from: 50, to: 350 });
  expect(staysIn(wide, seenFrom(150), 72)).toEqual({ from: 150, to: 400 });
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

test('it is out of view, too, when the open one stands in front of it, using the narrowed width', () => {
  // Seen is 200 wide so mostHeld = 80. Open chip at [0, 100] held at start from 100 takes [100, 180].
  expect([second, third].map((one) => outOfView(one, first, seenFrom(100), 28, 72))).toEqual(['start', undefined]);
  // A chip at [160, 240] has its sign at 188 >= 180, so it is in view behind the narrowed 80-wide open chip (would have been hidden by 100).
  expect(outOfView({ from: 160, to: 240 }, first, seenFrom(100), 28, 72)).toBeUndefined();
  expect(outOfView({ from: 150, to: 240 }, first, seenFrom(100), 28, 72)).toBe('start');
  // At the end, open chip at [300, 400] held at end from 100 takes [220, 300].
  expect([second, third].map((one) => outOfView(one, last, seenFrom(100), 28, 72))).toEqual([undefined, 'end']);
  // A chip at [190, 260] has its sign at 218 <= 220, so it is in view ahead of the narrowed 80-wide open chip.
  expect(outOfView({ from: 190, to: 260 }, last, seenFrom(100), 28, 72)).toBeUndefined();
  expect(outOfView({ from: 195, to: 260 }, last, seenFrom(100), 28, 72)).toBe('end');
});
