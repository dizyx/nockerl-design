import { expect, test } from 'bun:test';
import { pageHand } from './pageHand.js';

/** When the page moves, and whether somebody was it. */
const askAt = ({ isHis }: ReturnType<typeof pageHand>, ...times: number[]): boolean[] => times.map((now) => isHis(now));

test('nobody has done anything, so the page moves by itself', () => {
  expect(askAt(pageHand(), 0, 500)).toEqual([false, false]);
});

test('after a wheel or a key it is his for as long as the page goes on', () => {
  const hand = pageHand();
  hand.moves(1000);
  // It glides on for longer than the wheel counts, and then it rests.
  expect(askAt(hand, 1010, 1200, 1400, 1650, 1951)).toEqual([true, true, true, true, false]);
});

test('a finger holds it until it lets go, and throws it', () => {
  const hand = pageHand();
  hand.moves(1000, true);
  expect(askAt(hand, 1010, 4000)).toEqual([true, true]);
  hand.letsGo(5000);
  expect(askAt(hand, 5016, 5300, 5700)).toEqual([true, true, false]);
  // Whoever has only tapped has nothing that he lets go.
  hand.letsGo(6000);
  expect(askAt(hand, 6010)).toEqual([false]);
});

test('whoever presses something gets the answer of the app', () => {
  const hand = pageHand();
  hand.moves(1000, true);
  hand.presses();
  expect(askAt(hand, 1010)).toEqual([false]);
});
