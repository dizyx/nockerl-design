import { expect, test } from 'bun:test';
import { closesIt, handAt, moveHand } from './pulledDown.js';

/** A hand that goes to each of these places, 10 thousandths of a second after the one before. */
function pulled(...places: number[]): (rests?: number) => boolean {
  const hand = handAt(0, 0);
  places.forEach((y, n) => moveHand(hand, y, 10 * (n + 1)));
  return (rests = 0) => closesIt(hand, places.at(-1)!, 10 * places.length + rests);
}

test('far down closes it, however slowly', () => {
  const slowly = (far: number): number[] => Array.from({ length: far }, (_, n) => n + 1);
  expect([pulled(...slowly(80))(), pulled(...slowly(81))()]).toEqual([false, true]);
  expect(pulled(...slowly(81))(5000)).toBe(true);
});

test('a throw closes it, however short', () => {
  expect(pulled(2, 12, 24)()).toBe(true);
  expect(pulled(2, 6, 10)()).toBe(false);
  // He has pulled it quickly, and then held it.
  expect([pulled(2, 12, 24)(79), pulled(2, 12, 24)(80)]).toEqual([true, false]);
  // Back up again, he keeps it.
  expect(pulled(20, 40, 30, 20)()).toBe(false);
});
