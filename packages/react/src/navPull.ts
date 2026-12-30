/**
 * navPull.ts: the line of an app at somebody's finger: how far its feet run apart, which sign the finger is at, how large each name is, and what it means
 * when he lets go. Only numbers, in pixels along the line and away from it. Android has the same ones, and both have the same tests.
 */
import { PEAK_DEEP, PEAK_HALF, type NavPeak } from './navShape.js';
import { rises } from './spring.js';

/** So far a finger goes until it is clear what it wants. Whoever goes at least so much away from the line as along it pulls it. */
export const DECIDES = 9;
export const PULLS = 0.8;

/** A finger that only slides along the line brings its tip out so far by itself: at the side, and across the top. */
export const slidesOut = (isSide: boolean): number => (isSide ? 320 : 158);

/** A shorter pull means nothing. Across the top nobody can read a long name before that. */
export const leastPull = (isSide: boolean): number => (isSide ? 40 : 56);

/** Whoever pushes the names back by so much wants them to go. */
export const LEAST_PUSH = 40;

/** Where a finger is: along the line, and away from it, toward the page. */
export interface NavFinger {
  along: number;
  away: number;
}

/** So far the feet are away from the tip at most, how far it is pulled then, and whether they run apart early. */
interface Feet {
  farthest: number;
  reach: number;
  sooner: number;
}
const AT_SIDE: Feet = { farthest: 1700, reach: 311, sooner: 1 };
/** Across the top a name stands in the peak, and has room there after a short pull already. */
const ACROSS: Feet = { farthest: 560, reach: 131, sooner: 0.45 };

/** How far the feet are away from a tip that is `pulled` so far. A small pull is a small peak, and a long one is the whole line. */
export function feetAt(pulled: number, isSide: boolean): number {
  const { farthest, reach, sooner } = isSide ? AT_SIDE : ACROSS;
  return PEAK_HALF * (farthest / PEAK_HALF) ** (Math.min(1, Math.max(0, pulled / reach)) ** sooner);
}
/** How far it is pulled when the feet are as far apart as they get. */
export const reachOf = (isSide: boolean): number => (isSide ? AT_SIDE : ACROSS).reach;

/**
 * The peak at the finger. Close to an end of the line across the top, one half of it is outside of the window. As long as it is small, the other half gets
 * what is missing there, so that a name has room in it.
 */
export function pulledPeak(at: number, pulled: number, feet: number, { isSide, width }: { isSide: boolean; width: number }): NavPeak {
  const gives = isSide ? 0 : 1 - rises(pulled, 60, ACROSS.reach);
  return { at, deep: PEAK_DEEP + pulled, before: feet + Math.max(0, feet - (width - at)) * gives, after: feet + Math.max(0, feet - at) * gives };
}

/** As far as this from the middle of a sign, a finger is at it. The next one has to be closer by so much, or it would flicker between two. */
const REACHES = 38;
const STAYS = 4;

/** The sign that a finger is at, or nothing. */
export function signAt(along: number, at: ReadonlyMap<string, number>, last: string | undefined): string | undefined {
  const far = (id: string): number => Math.abs(at.get(id)! - along);
  let closest: string | undefined;
  for (const id of at.keys()) if (closest === undefined || far(id) < far(closest)) closest = id;
  if (closest === undefined) return undefined;
  const sign = last !== undefined && at.has(last) && far(last) < far(closest) + STAYS ? last : closest;
  return Math.min(far(closest), far(sign)) <= REACHES ? sign : undefined;
}

/** A name in the peak across the top: how much smaller than it is written, where its middle and its upper edge are, and how much one sees of it. */
export interface NameInPeak {
  scale: number;
  middle: number;
  top: number;
  seen: number;
  /** The same for the organization below it. */
  groupSeen: number;
}

/** A name in the peak is written so large, and so high its line is. */
export const PEAK_NAME = 32;
export const PEAK_LINE = 38;
const BASELINE = 32;
const GROUP_LINE = 18;
const BESIDE_NAME = 7;
const TO_WINDOW = 14;
/** Below the smaller one of these sizes nobody can read it. */
const READ_FROM = 10;
const READ_ALL = 14;

/** It is as large as it has room in the peak, and stands above the finger, as far as it can. `name` and `group` say how wide they are when they are full. */
export function nameInPeak(peak: NavPeak, name: number, group: number, width: number): NameInPeak {
  const top = 7 + 19 * rises(peak.deep - PEAK_DEEP, 40, ACROSS.reach);
  /** From where to where there is room, so far below the line. */
  const roomAt = (depth: number): [number, number] => {
    const left = Math.max(0, 1 - depth / peak.deep);
    return [Math.max(TO_WINDOW, peak.at - peak.before * left + BESIDE_NAME), Math.min(width - TO_WINDOW, peak.at + peak.after * left - BESIDE_NAME)];
  };
  const footOf = (scale: number): [number, number] => roomAt(top + BASELINE * scale);
  let [scale, tooLarge] = [0, 1];
  for (let i = 0; i < 12; i++) {
    const next = (scale + tooLarge) / 2;
    const [from, to] = footOf(next);
    if (name * next <= to - from) scale = next;
    else tooLarge = next;
  }
  const [from, to] = footOf(scale);
  const half = (name * scale) / 2;
  const middle = Math.max(from + half, Math.min(to - half, peak.at));
  const [groupFrom, groupTo] = roomAt(top + PEAK_LINE * scale + GROUP_LINE);
  const isBelow = Math.abs(middle - peak.at) < 4 || (groupTo > middle + group / 2 && groupFrom < middle - group / 2);
  return { scale, middle, top, seen: rises(PEAK_NAME * scale, READ_FROM, READ_ALL), groupSeen: isBelow ? rises(groupTo - groupFrom - group, 0, 16) : 0 };
}

/** What somebody wants who lets go of the line. */
export type NavLetsGo = 'nothing' | 'names' | 'sign';

/** Whether he goes to the sign at his finger, wants all names, or nothing. Whoever only slides along the line has not pulled the names out. */
export function letsGoAt({ away }: NavFinger, sign: string | undefined, open: readonly (string | undefined)[], { isSide, slides }: { isSide: boolean; slides: boolean }): NavLetsGo {
  if (!slides && away < leastPull(isSide)) return 'nothing';
  if (sign !== undefined && !open.includes(sign)) return 'sign';
  return slides ? 'nothing' : 'names';
}

/** A name at the side is as large as in a list, and twice as large at the finger. From this part on it is written with the thin letters of a large one. */
export const nameSize = (part: number): number => 16 + 16 * part;
export const LARGE_FROM = 0.6;
