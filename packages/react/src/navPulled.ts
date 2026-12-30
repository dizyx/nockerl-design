/**
 * navPulled.ts: the tip of the line of an app at somebody's finger, and right after that, when it swings back like a string. navMovement.ts asks it for
 * each picture where the tip is, and moves it with its one clock.
 */
import { feetAt, reachOf, type NavFinger } from './navPull.js';
import { PEAK_DEEP, PEAK_HALF } from './navShape.js';
import type { Moving, Spring } from './spring.js';

/** One that moves, where to, how, and how many pixels that is from 0 to 1. */
export type Move = [one: Moving, to: number, spring: Spring, pixels: number];
export const still = (at: number): Moving => ({ at, speed: 0 });

/** The peak runs along the line to another sign, and the signs make room. The line goes out with the names. */
export const RUNS_ALONG: Spring = { stiffness: 420, damping: 0.9 };
export const STAYS_OUT: Spring = { stiffness: 380, damping: 0.9 };
/** The line swings back a little too far, and its feet run together meanwhile. */
const SNAPS: Spring = { stiffness: 666, damping: 0.58 };
const FEET: Spring = { stiffness: 900, damping: 1 };

/** Where the tip is, how far it is pulled from where it is at rest, and how far its feet are away from it. */
export interface NavTip {
  along: number;
  pulled: number;
  feet: number;
}

export function navPulled() {
  let finger: NavFinger | undefined;
  /** In the first moment the tip is somewhere else, and catches up with the finger. */
  const behind = { along: still(0), away: still(0) };
  /** After he has let go: how far it still is pulled, and how much of the way its feet are apart. */
  const [back, apart] = [still(0), still(0)];
  let stays = false;
  /** The peak never gets flatter than it is at rest, also when the finger is closer to the line than its tip. */
  const pulledAt = ({ away }: NavFinger): number => Math.max(0, away - PEAK_DEEP);
  /** Without a finger, the peak stands at `peak`. */
  const now = (peak: number, isSide: boolean): NavTip => {
    if (!finger) return { along: peak, pulled: back.at, feet: apart.at === 0 ? PEAK_HALF : feetAt(apart.at * reachOf(isSide), isSide) };
    const pulled = pulledAt(finger) + behind.away.at;
    return { along: finger.along + behind.along.at, pulled, feet: feetAt(pulled, isSide) };
  };
  return {
    now,
    isHeld: (): boolean => !!finger,
    /** The finger is there. */
    to(at: NavFinger, peak: number, isSide: boolean): void {
      if (!finger) {
        const { along, pulled } = now(peak, isSide);
        Object.assign(behind, { along: still(along - at.along), away: still(pulled - pulledAt(at)) });
      }
      finger = at;
    },
    /** It has let go. With `isOut`, all names stay, and the line goes to where they end. */
    letGo(isOut: boolean, peak: number, isSide: boolean): void {
      const { pulled } = now(peak, isSide);
      Object.assign(back, still(pulled));
      Object.assign(apart, still(Math.min(1, Math.max(0, pulled / reachOf(isSide)))));
      stays = isOut;
      finger = undefined;
    },
    moves: (): Move[] =>
      finger
        ? [[behind.along, 0, RUNS_ALONG, 1], [behind.away, 0, RUNS_ALONG, 1]]
        : [[back, 0, stays ? STAYS_OUT : SNAPS, 1], [apart, 0, stays ? STAYS_OUT : FEET, 48]],
  };
}
