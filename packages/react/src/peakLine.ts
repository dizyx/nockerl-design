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
export function highOf(value: number, top: number, height: number): number {
  if (!(value > 0 && top > 0)) return 0;
  const most = height < WITH_WORDS ? height - THICK / 2 - TIP : height - NUMBER;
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
