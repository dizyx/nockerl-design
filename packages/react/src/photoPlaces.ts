/**
 * photoPlaces.ts: where each photo of a strip stands. What has no room there becomes a thin edge: at the left what has gone by, at the
 * right what is still to come, like in a stack of cards. So one always sees how many there are.
 *
 * Here are only numbers. Android has the same few lines, and both have the same table as their test.
 */

/** How high all photos of a strip are, and how far they are apart. */
export const [PHOTO_HIGH, BETWEEN] = [132, 6];
/** No place is wider than that, no photo alone is higher, and each place is at least so large that a finger hits it. */
const [WIDEST, HIGHEST, LEAST] = [288, 256, 44];
/** How wide the edge of a photo without room is, and how far it is away from the next one. */
const [EDGE, NEAR] = [7, 3];
const STEP = EDGE + NEAR;

interface Size {
  width: number;
  height: number;
}
/** How large the place of a photo is, and how large the photo itself is in the middle of it. */
export interface PhotoRoom extends Size {
  photo: Size;
}

/**
 * The place of a photo in a strip, or of one alone. It keeps its shape and is never cut off, so a very wide one has free room above and below
 * it, and a very narrow one at both sides. In a strip, a small one gets as high as the others.
 */
export function roomFor({ width, height }: Size, isAlone: boolean): PhotoRoom {
  const high = isAlone ? HIGHEST : PHOTO_HIGH;
  const part = Math.min(isAlone ? 1 : Infinity, WIDEST / width, high / height);
  const photo = { width: width * part, height: height * part };
  return { width: Math.max(LEAST, photo.width), height: isAlone ? Math.max(LEAST, photo.height) : high, photo };
}

export interface PhotoPlace {
  /** Where the piece of it that one sees begins and ends, from the left end of the strip. */
  from: number;
  to: number;
  /** How far the photo is moved to the left in that piece. */
  shift: number;
}

/** Where all of them stand in a strip that is `room` wide, when it has moved on by `by`. */
export function places(widths: number[], room: number, by: number): PhotoPlace[] {
  let next = -by;
  return widths.map((width, i) => {
    const [left, right] = [next, next + width];
    next = right + BETWEEN;
    // At the left it stands behind the edges of all that have gone, and at the right before the edges of all that come.
    const [first, last] = [i * STEP, room - (widths.length - 1 - i) * STEP];
    const from = Math.min(Math.max(left, first), last - EDGE);
    const to = Math.max(Math.min(right, last), first + EDGE);
    return { from, to, shift: Math.min(0, Math.max(left - from, to - from - width)) };
  });
}

/** How wide all of them are beside each other. */
export const together = (widths: number[]): number => widths.reduce((sum, width) => sum + width + BETWEEN, -BETWEEN);

/** How far the strip can move: until the last photo stands at its right end. */
export const mostOf = (widths: number[], room: number): number => Math.max(0, together(widths) - room);

/** How far it has to move until this photo is the first whole one. Nobody notices less than a few pixels, so the last step goes to the end at once. */
export function stopAt(widths: number[], room: number, i: number): number {
  const most = mostOf(widths, room);
  const stop = Math.max(0, widths.slice(0, i).reduce((sum, width) => sum + width + BETWEEN, 0) - i * STEP);
  return stop > most - 24 && stop > 0 ? most : stop;
}

/**
 * How many photos one doesn't see at each side, or less than half of them. That is the number on the two buttons. As long as the strip can move on, the last
 * photo there is not whole, so the number is at least 1.
 */
export function hiddenAt(widths: number[], room: number, by: number): { before: number; after: number } {
  const seen = places(widths, room, by).map(({ from, to }, i) => (to - from) / widths[i]!);
  // In very little room it may be less than half of every one. Then one sees the one of which there is the most.
  const isSeen = seen.map((part) => part >= Math.min(0.5, Math.max(...seen)));
  const least = (way: number): number => (way > 1 ? 1 : 0);
  return { before: Math.max(least(by), isSeen.indexOf(true)), after: Math.max(least(mostOf(widths, room) - by), widths.length - 1 - isSeen.lastIndexOf(true)) };
}

/** Where the strip goes from here, on by what one sees now: 1 to the right, and -1 to the left. There is always a whole photo at its left end. */
export function onward(widths: number[], room: number, by: number, way: 1 | -1): number {
  const whole = places(widths, room, by).map(({ from, to }, i) => to - from > widths[i]! - 1);
  const stops = widths.map((_, i) => stopAt(widths, room, i));
  // The first one that one does not see whole is the first one then. When not even one alone has room, it goes on with the next.
  if (way === 1) return stops.find((stop, i) => i > whole.lastIndexOf(true) && stop > by + 1) ?? mostOf(widths, room);
  // The last one that has gone stands at the right end then, and before it as many as there is room for.
  const last = (whole.includes(true) ? whole.indexOf(true) : widths.length) - 1;
  const least = together(widths.slice(0, last + 1)) - room + (widths.length - 1 - last) * STEP;
  const back = stops.filter((stop) => stop < by - 1);
  return back.find((stop) => stop >= least - 1) ?? back.at(-1) ?? 0;
}
