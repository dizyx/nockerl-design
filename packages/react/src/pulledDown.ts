/**
 * pulledDown.ts: a hand that pulls something down, and when that closes it. It is the same for the filter of a page, a sheet and a window: far enough down, or
 * thrown.
 */

/** It closes after so many pixels, or when the hand is that fast, in pixels for each thousandth of a second. */
const FAR = 80;
const FAST = 0.5;
/** Whoever has stopped before he lets go has not thrown it. */
const RESTS = 80;

export interface Hand {
  /** Where it was a moment ago, and how fast it is. */
  y: number;
  when: number;
  speed: number;
}

export const handAt = (y: number, when: number): Hand => ({ y, when, speed: 0 });

export function moveHand(hand: Hand, y: number, when: number): void {
  if (when > hand.when) hand.speed = (y - hand.y) / (when - hand.when);
  [hand.y, hand.when] = [y, when];
}

/** Whether it closes when he lets go now, so many pixels below the place where he has taken it. */
export const closesIt = (hand: Hand, down: number, when: number): boolean => down > FAR || (hand.speed > FAST && when - hand.when < RESTS);
