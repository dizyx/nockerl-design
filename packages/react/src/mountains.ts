/**
 * mountains.ts: many values as the mountains of the logo, as numbers. All of them stand on one line, in front of each other, and each one has a light face and a
 * shaded one.
 */
import { WITH_WORDS } from './peakLine.js';

/** How thick the line below them is, with words and without. */
export const [LINE, SMALL_LINE] = [1.8, 1.2];
/** The free room between two names is at least this wide. */
const BETWEEN = 64;
/** The light face goes this far beyond the middle, as a part of half of its foot. */
const LIT = 0.26;

/** So far a mountain goes to each side for each pixel of its height. */
const slopeOf = (height: number): number => (height < WITH_WORDS ? 0.42 : 0.5);

/** How high the mountain of a value is. A zero has none. */
export function mountainOf(value: number, top: number, height: number): number {
  if (!(value > 0 && top > 0)) return 0;
  const [least, most] = height < WITH_WORDS ? [3, height - SMALL_LINE / 2] : [5, height - 24];
  return least + (most - least) * Math.min(1, value / top);
}

/**
 * The middles of all mountains, at the same distance from each other. The first one begins where the line begins, and the last one ends where it ends. No other
 * one goes beyond the line either: a high one beside a low first one moves all of them a little.
 */
export function middlesOf(highs: readonly number[], wide: number, height: number): readonly number[] {
  const slope = slopeOf(height);
  const last = highs.length - 1;
  let [left, right] = [0, 0];
  // Both ends depend on each other, but only a little. So after a few times nothing changes any more.
  for (let again = 0; again < 6; again++) {
    for (const [i, high] of highs.entries()) {
      const [half, part] = [slope * high, i / last];
      if (i < last) left = Math.max(left, (half - (wide - right) * part) / (1 - part));
      if (i > 0) right = Math.max(right, (half - (wide - left) * (1 - part)) / part);
    }
  }
  const step = Math.max(0, wide - left - right) / last;
  return highs.map((_, i) => left + step * i);
}

/** Both faces of a mountain. The shaded one goes a little below the light one, so there is no gap between them. */
export function facesOf(x: number, high: number, low: number, height: number): { light: string; shade: string } {
  const half = slopeOf(height) * high;
  const at = (dx: number, up = 0): string => `${Math.round((x + dx) * 100) / 100} ${Math.round((low - up) * 100) / 100}`;
  return { light: `M${at(-half)}L${at(0, high)}L${at(LIT * half)}Z`, shade: `M${at(0)}L${at(0, high)}L${at(half)}Z` };
}

/** The line, with a peak around one of the mountains. */
export function lineAround(x: number, high: number, low: number, height: number, wide: number): string {
  const half = slopeOf(height) * high;
  const at = (to: number, up = 0): string => `${Math.round(to * 100) / 100} ${Math.round((low - up) * 100) / 100}`;
  return `M${at(0)}${high > 0 ? `L${at(x - half)}L${at(x, high)}L${at(x + half)}` : ''}L${at(wide)}`;
}

/** Which names have room. The first and the last one always, then the one in the middle, and then the ones in the middle between those. */
export function namesWithRoom(widths: readonly number[], middles: readonly number[], wide: number): readonly number[] {
  const last = widths.length - 1;
  const from = (i: number): number => (i === 0 ? 0 : i === last ? wide - widths[i]! : middles[i]! - widths[i]! / 2);
  let fit: readonly number[] = [0, last];
  for (let parts = 2; parts <= last; parts *= 2) {
    const next = Array.from({ length: parts + 1 }, (_, i) => Math.round((i * last) / parts));
    if (!next.every((i, at) => at === 0 || from(i) - from(next[at - 1]!) - widths[next[at - 1]!]! >= BETWEEN)) break;
    fit = next;
  }
  return fit;
}
