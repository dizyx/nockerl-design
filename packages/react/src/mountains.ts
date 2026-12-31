/**
 * mountains.ts: many values as the mountains of the logo, as numbers. All of them stand on one line, in front of each other, and each one has a light face and a
 * shaded one.
 */
import { WITH_WORDS } from './peakLine.js';

/** How thick the line below them is, with words and without. */
export const [LINE, SMALL_LINE] = [1.8, 1.2];
/** The free room between two names is at least this wide, and in a card a little less. */
export const [BETWEEN, BETWEEN_IN_A_CARD] = [64, 44];
/** The light face goes this far beyond the middle, as a part of half of its foot. */
const LIT = 0.26;

/** What the number above the highest one needs of the height. */
const NUMBER = 24;
/** Half of the highest one reaches over this many others. With more of them, nobody could tell one from the next. */
const OVER = 4.5;

/** So far a mountain goes to each side for each pixel of its height. Where many of them share little room, all are steeper. */
export const slopeOf = (height: number, wide: number, many: number, hasWords = height >= WITH_WORDS): number =>
  hasWords ? Math.min(0.5, (OVER * wide) / many / (height - NUMBER)) : Math.min(0.42, (OVER * wide) / many / height);

/** How high the mountain of a value is. A zero has none. */
export function mountainOf(value: number, top: number, height: number, hasWords = height >= WITH_WORDS): number {
  if (!(value > 0 && top > 0)) return 0;
  const [least, most] = hasWords ? [5, height - NUMBER] : [3, height - SMALL_LINE / 2];
  return least + (most - least) * Math.min(1, value / top);
}

/**
 * The middles of all mountains, at the same distance from each other. The first one begins where the line begins, and the last one ends where it ends. No other
 * one goes beyond the line either: a high one beside a low first one moves all of them a little. With `least`, the first and the last middle are at least so far
 * from the ends.
 */
export function middlesOf(highs: readonly number[], wide: number, slope: number, least = 0): readonly number[] {
  const last = highs.length - 1;
  if (last === 0) return [wide / 2];
  let [left, right] = [least, least];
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
export function facesOf(x: number, high: number, low: number, slope: number): { light: string; shade: string } {
  const half = slope * high;
  const at = (dx: number, up = 0): string => `${Math.round((x + dx) * 100) / 100} ${Math.round((low - up) * 100) / 100}`;
  return { light: `M${at(-half)}L${at(0, high)}L${at(LIT * half)}Z`, shade: `M${at(0)}L${at(0, high)}L${at(half)}Z` };
}

/** The line, with a peak around one of the mountains. */
export function lineAround(x: number, high: number, low: number, slope: number, wide: number): string {
  const half = slope * high;
  const at = (to: number, up = 0): string => `${Math.round(to * 100) / 100} ${Math.round((low - up) * 100) / 100}`;
  return `M${at(0)}${high > 0 ? `L${at(x - half)}L${at(x, high)}L${at(x + half)}` : ''}L${at(wide)}`;
}

/** The names at the ends of so many equal parts. */
export const namesOf = (many: number, parts: number): readonly number[] => Array.from({ length: parts + 1 }, (_, at) => Math.round((at * (many - 1)) / parts));

/** The names that may have room: the first and the last one, the one in the middle, the ones in the middle between those, and so on. */
export function namesThere(many: number, wide: number, between = BETWEEN): readonly number[] {
  let parts = 1;
  while (parts * 2 < many && parts * 2 * between < wide) parts *= 2;
  return namesOf(many, parts);
}

/** Which of them really have it. The first and the last one always. `widths` belong to the names of `there`. */
export function namesWithRoom(there: readonly number[], widths: readonly number[], middles: readonly number[], wide: number, between = BETWEEN): readonly number[] {
  const last = there.length - 1;
  const from = (at: number): number => (at === 0 ? 0 : at === last ? wide - widths[at]! : middles[there[at]!]! - widths[at]! / 2);
  for (let every = 1; every < last; every *= 2) {
    const some = there.map((_, at) => at).filter((at) => at % every === 0);
    if (some.slice(1).every((at) => from(at) - from(at - every) - widths[at - every]! >= between)) return some.map((at) => there[at]!);
  }
  return [there[0]!, there[last]!];
}
