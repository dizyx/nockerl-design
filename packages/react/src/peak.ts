/**
 * peak.ts: how the message box opens. The tag in its edge pulls the cyan line up into a peak with straight sides, as in
 * the logo. The shoulders follow, the peak gets wider, and at the end it is the upper edge of the box.
 *
 * Here is only the movement, and the outline of one moment. lineMoment.ts draws it. Android has the same few lines with the
 * same numbers, and both have the same test.
 */
import { pull, rises, type Moving, type Spring } from './spring.js';

/** Three heights, each from 0, closed, to 1, open. */
export interface Peak {
  tag: Moving;
  /** The left shoulder of the box, and the right one. */
  left: Moving;
  right: Moving;
}

export const peakAt = (at: 0 | 1): Peak => ({ tag: { at, speed: 0 }, left: { at, speed: 0 }, right: { at, speed: 0 } });

const RISES = { tag: { stiffness: 260, damping: 0.86 }, left: { stiffness: 700, damping: 0.95 }, right: { stiffness: 330, damping: 0.95 } };
const FALLS: Spring = { stiffness: 420, damping: 0.95 };

/**
 * One thousandth of a second further. Only one of them is pulled to where it has to go, and it pulls the others along.
 * So nothing has a delay, and all of it can turn around in the middle.
 */
export function movePeak({ tag, left, right }: Peak, open: boolean): void {
  if (open) {
    pull(tag, 1, RISES.tag);
    pull(left, tag.at, RISES.left);
    pull(right, tag.at, RISES.right);
  } else {
    pull(right, 0, FALLS);
    pull(left, 0, FALLS);
    pull(tag, Math.min(left.at, right.at), FALLS);
  }
}

/** How round the upper corners of the open box are: as round as the ends of the closed one with one line of text. */
const ROUND = 31;

export interface BoxSize {
  width: number;
  /** Of the row where somebody writes. */
  height: number;
  /** How much higher the open box is. */
  lift: number;
  /** Where the tag begins, and how wide it is. */
  tagLeft: number;
  tagWidth: number;
}

/** How round both upper corners are. Closed, their ends are half circles, however many lines somebody has written. Open, they are the ones of one line. */
const cornerOf = ({ tag }: Peak, { height }: BoxSize): number => height / 2 + (Math.min(height / 2, ROUND) - height / 2) * rises(tag.at, 0, 0.3);

/**
 * Where the summit begins and ends. It begins at the tag, but not before the edge is straight, so no corner jumps when it begins to rise. It is as wide as
 * the tag at first, and becomes the whole upper edge while the right shoulder arrives.
 */
function summitOf(peak: Peak, size: BoxSize, inset = 0): [from: number, to: number] {
  const corner = cornerOf(peak, size);
  const from = Math.max(size.tagLeft, corner);
  const beside = Math.max(from, size.tagLeft + size.tagWidth);
  return [from, beside + (size.width - inset - corner - beside) * rises(peak.right.at)];
}

/**
 * How high the line is at one place, `x` from the left end of the box. What stands on the line rides along with it: level on
 * the summit, and on the slopes that lead down to the shoulders.
 */
export function heightAt(x: number, peak: Peak, size: BoxSize): number {
  const { tag, left, right } = peak;
  const [from, to] = summitOf(peak, size);
  const slope = (one: number, other: number, part: number): number => size.lift * (one + (other - one) * Math.min(1, Math.max(0, part)));
  if (x < from) return slope(left.at, tag.at, x / from);
  return x <= to ? size.lift * tag.at : slope(tag.at, right.at, (x - to) / (size.width - to));
}

/**
 * The outline of one moment, as the path of an svg. 0 is the upper edge of the closed box, and what lies above it is
 * negative. `inset` moves all of it inwards, like by half of its line, and `down` moves it down.
 */
export function outline(peak: Peak, size: BoxSize, inset: number, down = 0): string {
  const { tag, left, right } = peak;
  const { width, height, lift } = size;
  const above = (at: number): number => -lift * at + inset + down;
  const [from, to, bottom] = [inset, width - inset, height - inset + down];
  // Only the upper corners change, and only while it opens.
  const [below, corner] = [height / 2 - inset, cornerOf(peak, size) - inset];
  const summit = summitOf(peak, size, inset);
  return polygon([
    { x: from, y: bottom, round: below },
    { x: from, y: above(left.at), round: corner },
    { x: summit[0], y: above(tag.at), round: 7 },
    { x: summit[1], y: above(tag.at), round: 14 },
    { x: to, y: above(right.at), round: corner },
    { x: to, y: bottom, round: below },
  ]);
}

interface Corner {
  x: number;
  y: number;
  round: number;
}

/** Closed, the points of the summit lie on the straight upper edge. There is no corner to be round. */
const isFlat = (angle: number): boolean => Math.PI - angle <= 0.002;
const short = (value: number): string => (Math.round(value * 100) / 100).toString();

/** A polygon with round corners. When two of them have no room beside each other, both get smaller. */
function polygon(corners: Corner[]): string {
  const all = corners.map((corner, i) => {
    const [before, after] = [corners.at(i - 1)!, corners[(i + 1) % corners.length]!];
    const way = (to: Corner) => {
      const length = Math.hypot(to.x - corner.x, to.y - corner.y) || 1;
      return { x: (to.x - corner.x) / length, y: (to.y - corner.y) / length, length };
    };
    const [back, on] = [way(before), way(after)];
    const angle = Math.acos(Math.min(1, Math.max(-1, back.x * on.x + back.y * on.y)));
    const half = Math.tan(angle / 2);
    // `cut` is how much of both edges the corner takes away.
    return { corner, back, on, half, flat: isFlat(angle), cut: isFlat(angle) ? 0 : corner.round / half };
  });
  const turns = all.filter((one) => !one.flat);
  /** From one corner to the next one that is not flat. */
  const room = (one: (typeof all)[number]): number => {
    let length = 0;
    for (let i = all.indexOf(one); ; i++) {
      length += all[i % all.length]!.on.length;
      if (!all[(i + 1) % all.length]!.flat) return length;
    }
  };
  turns.forEach((one, i) => {
    const next = turns[(i + 1) % turns.length]!;
    const tooMuch = (one.cut + next.cut) / room(one);
    if (tooMuch <= 1) return;
    one.cut /= tooMuch;
    next.cut /= tooMuch;
  });
  /** Whether a flat point lies in the curve of the corner before or after it. */
  const isTaken = (flat: (typeof all)[number]): boolean =>
    turns.some((one) => {
      const [x, y] = [flat.corner.x - one.corner.x, flat.corner.y - one.corner.y];
      const along = (way: { x: number; y: number }): boolean => Math.abs(way.x * y - way.y * x) < 0.01 && way.x * x + way.y * y > 0;
      return Math.hypot(x, y) < one.cut && (along(one.back) || along(one.on));
    });
  return `${all
    .filter((one) => !one.flat || !isTaken(one))
    .map(({ corner, back, on, half, cut }, i) => {
      const line = `${i ? 'L' : 'M'}${short(corner.x + back.x * cut)} ${short(corner.y + back.y * cut)}`;
      if (cut <= 0.05) return line;
      const radius = short(cut * half);
      return `${line}A${radius} ${radius} 0 0 ${back.x * on.y - back.y * on.x < 0 ? 1 : 0} ${short(corner.x + on.x * cut)} ${short(corner.y + on.y * cut)}`;
    })
    .join('')}Z`;
}
