/**
 * inboxEach.ts: what one sees of the messages that share a row, and the line above them. That goes from the first of them to now, and where some have
 * come, there is a peak. The more at once, the higher.
 */
import type { NockerlInboxOne } from './inbox.js';

/** So many stand there. The rest is behind "Show all". */
const MOST = 8;

/** What stays as it was while the row is open. */
export interface Known {
  ones: readonly NockerlInboxOne[];
  /** The ones that were new when the row was opened, and each one that has come since then. The app may have marked them as read in between. */
  fresh: ReadonlySet<string>;
  /** So many of them stand there before "Show all". */
  many: number;
}

/** One that comes adds itself to the ones that stand there, and none of those goes behind "Show all". */
export function knownOf(ones: readonly NockerlInboxOne[], before?: Known): Known {
  const fresh = new Set([...(before?.fresh ?? []), ...ones.flatMap(({ id, isNew }) => (isNew ? [id] : []))]);
  const stood = new Set(before?.ones.slice(0, before.many).map(({ id }) => id));
  const last = Math.max(0, ...ones.map(({ id }, at) => (stood.has(id) ? at + 1 : 0)));
  const hadMore = before !== undefined && before.many < before.ones.length;
  return { ones, fresh, many: hadMore && last > 0 ? last : Math.max(MOST, last) };
}

/** The line has so many parts of the same length, whether it is about an hour or a week. */
export const PARTS = 24;
/** Fewer messages than that say nothing that the list below does not say. */
export const ENOUGH = 5;
/** The highest peak. */
export const HIGH = 40;
/** A peak is so wide at each side of its foot, for each pixel that it is high. */
const SLOPE = 0.45;
/** So far the middle of the outermost peak is away from the end of the line. The highest one begins right where the line begins, and none of them sticks out. */
const ENDS = HIGH * SLOPE;

/** What has come in one part of the time. */
export interface DayPart {
  many: number;
  /** One of them is new. */
  isNew: boolean;
}
export interface Peak {
  x: number;
  high: number;
  isNew: boolean;
}

export const highOf = (many: number): number => Math.min(HIGH, 12 + 9 * many);
export const placeOf = (part: number, wide: number): number => ENDS + (part / (PARTS - 1)) * (wide - 2 * ENDS);

/** What has come when, by the parts of the line: the first one is in part 0, and now is part 23. Nothing, when there is no line worth looking at. */
export function dayOf(ones: readonly Pick<NockerlInboxOne, 'id' | 'when'>[], fresh: ReadonlySet<string>, now: number): ReadonlyMap<number, DayPart> | undefined {
  const moments = ones.map(({ when }) => (when === undefined ? NaN : Number(when)));
  const [first, last] = [Math.min(...moments), Math.max(now, ...moments)];
  // A line that knows only some of them would say something wrong.
  if (ones.length < ENOUGH || !(last > first)) return undefined;
  const parts = new Map<number, DayPart>();
  for (const [at, { id }] of ones.entries()) {
    const part = Math.min(PARTS - 1, Math.floor(((moments[at]! - first) / (last - first)) * PARTS));
    const there = parts.get(part);
    parts.set(part, { many: (there?.many ?? 0) + 1, isNew: fresh.has(id) || (there?.isNew ?? false) });
  }
  return parts.size > 1 ? parts : undefined;
}

type Point = readonly [x: number, y: number];

/**
 * The line as two paths, one for each color. Where peaks lie on each other, one sees the higher one, and its color. All sides are equally steep, so a peak
 * is either in another one, or it meets the next one at one place between them. `low` is where the flat line is.
 */
export function pathsOf(peaks: readonly Peak[], wide: number, low: number): { gray: string; cyan: string } {
  const foot = ({ high }: Peak): number => high * SLOPE;
  const isIn = (one: Peak, other: Peak): boolean => foot(other) - Math.abs(one.x - other.x) >= foot(one);
  const seen = [...peaks].sort((one, other) => one.x - other.x).filter((one, at, all) => one.high > 0 && !all.some((other, place) => place !== at && isIn(one, other) && (other.high > one.high || place < at)));
  const paths = { gray: '', cyan: '' };
  let [end, color]: [Point | undefined, keyof typeof paths | undefined] = [undefined, undefined];
  const go = ([x, y]: Point, to: keyof typeof paths): void => {
    if (color !== to) paths[to] += `M${end![0]} ${end![1]}`;
    paths[to] += `L${x} ${y}`;
    [end, color] = [[x, y], to];
  };
  const at = (x: number, high = 0): Point => [Math.round(x * 100) / 100, Math.round((low - high) * 100) / 100];
  end = at(0);
  for (const [place, peak] of seen.entries()) {
    const to = peak.isNew ? 'cyan' : 'gray';
    const [before, next] = [seen[place - 1], seen[place + 1]];
    const meets = (one: Peak, other: Peak): boolean => one.x + foot(one) > other.x - foot(other);
    if (!before || !meets(before, peak)) go(at(peak.x - foot(peak)), 'gray');
    go(at(peak.x, peak.high), to);
    if (next && meets(peak, next)) {
      const x = (peak.x + foot(peak) + next.x - foot(next)) / 2;
      go(at(x, (peak.x + foot(peak) - x) / SLOPE), to);
    } else go(at(peak.x + foot(peak)), to);
  }
  go(at(wide), 'gray');
  return paths;
}
