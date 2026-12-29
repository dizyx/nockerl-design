/**
 * taskSign.ts: the sign of a task, as numbers from 0 to 1. Each state is a few of them, and between two states they move. So the line
 * really rises to a peak, and nothing fades into something else.
 */
import { rises } from './spring.js';
import { riseOf, type NockerlTaskState, type NockerlTaskSteps } from './tasks.js';
import type { Wishes } from './follows.js';

/** The box in which it is drawn. */
export const [SIGN_WIDE, SIGN_HIGH] = [36, 28];
const BASE = 24;
const MIDDLE = SIGN_WIDE / 2;

export interface SignShape {
  /** How high the line stands. */
  rise: number;
  /** The dot in a peak that somebody looks at. */
  dot: number;
  /** How far the line is broken into pieces. */
  gaps: number;
  /** The x above the line. */
  cross: number;
  /** How far the mountain is filled, from the ground on. */
  filled: number;
}

export const signOf = (state: NockerlTaskState, steps?: NockerlTaskSteps): Wishes & Record<keyof SignShape, { at: number }> => ({
  rise: { at: riseOf(state, steps) },
  dot: { at: state === 'inReview' ? 1 : 0 },
  gaps: { at: state === 'backlog' ? 1 : 0 },
  cross: { at: state === 'cancelled' ? 1 : 0 },
  filled: { at: state === 'done' ? 1 : 0 },
});

const short = (value: number): number => Math.round(value * 100) / 100;
const path = (...points: [number, number][]): string => points.map(([x, y], i) => `${i ? 'L' : 'M'}${short(x)} ${short(y)}`).join('');

export interface SignDrawing {
  /** The line with its peak, and the flat one below a mountain. */
  line: { path: string; opacity: number; pieces: string | undefined };
  ground: { path: string; opacity: number } | undefined;
  /** Both sides of the mountain. */
  sides: [string, string] | undefined;
  dot: { x: number; y: number; radius: number } | undefined;
  cross: string | undefined;
}

/** What there is to draw. Whatever nobody would see is left out. */
export function drawSign({ rise, dot, gaps, cross, filled }: SignShape): SignDrawing {
  const [high, half] = [20 * rise, 11.5 * rise];
  const flat = path([1, BASE], [SIGN_WIDE - 1, BASE]);
  const line = high < 0.05 ? flat : path([1, BASE], [MIDDLE - half, BASE], [MIDDLE, BASE - high], [MIDDLE + half, BASE], [SIGN_WIDE - 1, BASE]);
  const gap = 3.2 * Math.min(1, Math.max(0, gaps));
  const radius = 2.2 * dot * rises(rise, 0.5, 1);
  // The x has room only when the peak has gone down.
  const arm = 4 * cross * Math.min(1, Math.max(0, 1 - rise));
  const left = Math.min(1, Math.max(0, 1 - filled));
  // Where the light side ends and the dark one begins, on the ground.
  const ridge = 3 * rise;
  const top = BASE - high * (1 - left);
  return {
    line: { path: line, opacity: short(Math.min(1, 2 * left)), pieces: gap > 0.02 ? `${short(6.2 - gap)} ${short(gap)}` : undefined },
    ground: left < 1 ? { path: flat, opacity: short(Math.min(1, 2 - 2 * left)) } : undefined,
    sides:
      left < 1 && high > 0.05
        ? [
            `${path([MIDDLE - half, BASE], [MIDDLE - half * left, top], [MIDDLE + ridge * left, top], [MIDDLE + ridge, BASE])}Z`,
            `${path([MIDDLE + ridge, BASE], [MIDDLE + ridge * left, top], [MIDDLE + half * left, top], [MIDDLE + half, BASE])}Z`,
          ]
        : undefined,
    dot: radius > 0.05 ? { x: MIDDLE, y: BASE - 6, radius: short(radius) } : undefined,
    cross: arm > 0.05 ? path([MIDDLE - arm, 15.5 - arm], [MIDDLE + arm, 15.5 + arm]) + path([MIDDLE + arm, 15.5 - arm], [MIDDLE - arm, 15.5 + arm]) : undefined,
  };
}
