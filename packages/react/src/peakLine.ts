/**
 * peakLine.ts: a line with one peak for each value, as numbers. Every peak has the same room and stands in the middle of it. A high one is steep, and a low one
 * is flat.
 */

/** How thick the line is. */
export const THICK = 1.8;
/** With a height below this, it has no words. */
export const WITH_WORDS = 48;
/** So many peaks have a name and a number each. */
export const FEW = 10;
/** How high a line of words is. */
export const WORDS = 20;

/** So far a peak goes to each side for each pixel of its height. */
const SLOPE = 0.4;
/** The smallest one is still a peak. */
const LEAST = 6;
/** What the number above the highest one needs of the height. */
const NUMBER = 18;
/** So far the tip stands above the place where the middle of both sides meets, at that slope. */
const TIP = (THICK / 2) * Math.hypot(1, 1 / SLOPE);

/** How high the peak of a value is, without its tip. With a zero, the line stays flat. */
export function highOf(value: number, top: number, height: number, hasWords = height >= WITH_WORDS): number {
  if (!(value > 0 && top > 0)) return 0;
  const most = hasWords ? height - NUMBER : height - THICK / 2 - TIP;
  const least = Math.min(LEAST, most);
  return least + (most - least) * Math.min(1, value / top);
}

/** Half of its width at its foot. It stays in its room, so between two of them there is always a piece of the line. */
const footOf = (high: number, room: number): number => Math.min(Math.max(1, room / 2 - 1), high * SLOPE);

/** The steeper a peak is, the longer is its tip, and it would look higher than its value. So the place where its sides meet is lower then, and what one sees is right. */
function apexOf(high: number, foot: number): number {
  if (foot >= high * SLOPE) return high;
  const [half, seen] = [THICK / 2, high + TIP];
  return (foot * (foot * seen - half * Math.sqrt(foot ** 2 + seen ** 2 - half ** 2))) / (foot ** 2 - half ** 2);
}

export interface PeakAt {
  high: number;
  isCyan: boolean;
}

/** The line as two paths, one for each color, from 0 to `wide`. `low` is where it is flat. */
export function peakPaths(peaks: readonly PeakAt[], wide: number, low: number): { gray: string; cyan: string } {
  const room = wide / peaks.length;
  const at = (x: number, high = 0): string => `${Math.round(x * 100) / 100} ${Math.round((low - high) * 100) / 100}`;
  const paths = { gray: `M${at(0)}`, cyan: '' };
  for (const [i, { high, isCyan }] of peaks.entries()) {
    if (high <= 0) continue;
    const [x, foot] = [(i + 0.5) * room, footOf(high, room)];
    const peak = `L${at(x - foot)}L${at(x, apexOf(high, foot))}L${at(x + foot)}`;
    // A cyan one has a little of the line at both feet, or there would be a notch in the corner.
    if (isCyan) paths.cyan += `M${at(x - foot - 0.5)}${peak}L${at(x + foot + 0.5)}`;
    paths.gray += isCyan ? `L${at(x - foot)}M${at(x + foot)}` : peak;
  }
  paths.gray += `L${at(wide)}`;
  return paths;
}

/**
 * Whether every number has its room. One is as wide as the room of its peak, because the sides of the next one may be there. The highest one stands above all
 * of them, so only the number beside it can be in its way.
 */
export function haveRoom(widths: readonly number[], highs: readonly number[], room: number): boolean {
  const best = highs.indexOf(Math.max(...highs));
  const touch = (one: number, other: number): boolean => Math.abs(highs[one]! - highs[other]!) < WORDS && (widths[one]! + widths[other]!) / 2 > room;
  return widths.every((wide, i) => (i === best ? ![i - 1, i + 1].some((next) => next in widths && touch(i, next)) : wide <= room));
}

/** The `translate` of words that stand above the place `x`, and never beyond an end of the line. It knows how wide they are. */
export const within = (x: number, wide: number): string => (wide > 0 ? `clamp(${-x}px, -50%, calc(${wide - x}px - 100%))` : '-50%');

/** The left edges of words that stand in one line, each as near to its middle as the others let it. Nothing, when one would have to move further than `most`. */
function inOneLine(widths: readonly number[], middles: readonly number[], wide: number, gap: number, most: number): readonly number[] | undefined {
  const pushed = (sizes: readonly number[], places: readonly number[]): readonly number[] => {
    const lefts: number[] = [];
    for (const [i, x] of places.entries()) lefts.push(Math.max(i ? lefts[i - 1]! + sizes[i - 1]! + gap : 0, x - sizes[i]! / 2));
    for (let i = lefts.length - 1; i >= 0; i--) lefts[i] = Math.min(lefts[i]!, (i + 1 < lefts.length ? lefts[i + 1]! - gap : wide) - sizes[i]!);
    return lefts;
  };
  // Once from the left and once from the right. In the middle of both, each of two that are in each other's way moves by half.
  const fromLeft = pushed(widths, middles);
  const fromRight = pushed([...widths].reverse(), middles.map((x) => wide - x).reverse()).map((left, i) => wide - left - widths[widths.length - 1 - i]!).reverse();
  const lefts = fromLeft.map((left, i) => (left + fromRight[i]!) / 2);
  return fromLeft.every((left) => left >= 0) && lefts.every((left, i) => Math.abs(left + widths[i]! / 2 - middles[i]!) <= most) ? lefts : undefined;
}

/** With less room than this for each name, a word that breaks would fall apart into its letters. */
const LETTERS = 24;

/**
 * Where the names of all peaks stand. In one line, exactly below their peaks, also with very little between them. With more between them, they may give way to each
 * other. Otherwise every other one stands a line lower, so each has twice as much room. When that is not enough either, only every second, third or fourth is there,
 * and always the first and the last. Nothing, when there are only a few: then each has room for a long word that breaks.
 */
export function namePlaces(widths: readonly number[], wide: number): readonly ({ left: number; line: number } | undefined)[] | undefined {
  const [last, room] = [widths.length - 1, wide / widths.length];
  const every = (step: number, from = 0): number[] => widths.map((_, i) => i).filter((i) => i % step === from);
  const placed = (lines: readonly (readonly number[])[], gap: number, most: number): ({ left: number; line: number } | undefined)[] | undefined => {
    const places: ({ left: number; line: number } | undefined)[] = widths.map(() => undefined);
    for (const [line, some] of lines.entries()) {
      const lefts = inOneLine(some.map((i) => widths[i]!), some.map((i) => (i + 0.5) * room), wide, gap, most);
      if (!lefts) return undefined;
      for (const [at, i] of some.entries()) places[i] = { left: lefts[at]!, line };
    }
    return places;
  };
  const all = placed([every(1)], 2, 2) ?? placed([every(1)], 6, room / 3) ?? placed([every(2), every(2, 1)], 6, room / 3);
  if (all || room >= LETTERS) return all;
  for (let step = 2; step <= last; step++) {
    const some = last % step === 0 ? placed([every(step)], 6, Infinity) : undefined;
    if (some) return some;
  }
  return undefined;
}
