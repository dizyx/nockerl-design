/**
 * navShape.ts: what the line at the side of an app looks like in each moment. It is a string: at the open page it goes in a peak with straight sides that
 * points at the page, and at each sign it has a gap.
 *
 * Everything here is in pixels, along the line and away from it, toward the page. So it is the same for a line at the side of a wide window and for one
 * across the top of a small one. Android has the same numbers, and both have the same tests.
 */
import { NAV_PITCH } from './navRoom.js';
import { rises } from './spring.js';

/** The peak at rest: how far its tip is away from the line, and how far its feet are away from the tip, along the line. */
export const PEAK_DEEP = 27;
export const PEAK_HALF = 24;

/** A piece of the line, from where to where. */
export interface NavPiece {
  from: number;
  to: number;
}

/** What is left of a line that is `length` long, when there is a gap for each sign. */
export function straightPieces(length: number, gaps: readonly NavPiece[]): NavPiece[] {
  const pieces: NavPiece[] = [];
  let from = 0;
  for (const gap of [...gaps].sort((one, other) => one.from - other.from)) {
    if (gap.from > from) pieces.push({ from, to: Math.min(gap.from, length) });
    from = Math.max(from, gap.to);
    if (from >= length) return pieces;
  }
  return [...pieces, { from, to: length }];
}

/** A point of the line: how far along it, and how far away from it, toward the page. */
export type NavPoint = readonly [along: number, away: number];

/** A peak of the line: where its tip is, how far that is away, and how far the foot in front of the tip and the one behind it are away from that. */
export interface NavPeak {
  at: number;
  deep: number;
  before: number;
  after: number;
}

export const peakAt = (at: number): NavPeak => ({ at, deep: PEAK_DEEP, before: PEAK_HALF, after: PEAK_HALF });

/**
 * The line from point to point, in as many pieces as it has. What it goes out of and into beside a peak is one piece with it, so that its feet are corners,
 * too.
 */
export function lineWithPeaks(length: number, gaps: readonly NavPiece[], peaks: readonly NavPeak[]): NavPoint[][] {
  const spans = peaks.map(({ at, before, after }) => ({ at, from: at - before, to: at + after }));
  // Two that come close share a foot, or the line would go back along itself there.
  [...spans].sort((one, other) => one.at - other.at).forEach((next, i, all) => {
    const last = all[i - 1];
    if (last && next.from < last.to) next.from = last.to = (next.from + last.to) / 2;
  });
  const straight = straightPieces(length, [...gaps, ...spans]).map(({ from, to }): NavPoint[] => [[from, 0], [to, 0]]);
  const pointed = peaks.map(({ at, deep }, i): NavPoint[] => [[spans[i]!.from, 0], [at, deep], [spans[i]!.to, 0]]);
  const pieces: NavPoint[][] = [];
  for (const next of [...straight, ...pointed].sort((one, other) => one[0]![0] - other[0]![0])) {
    const [last, first] = [pieces.at(-1), next[0]!];
    const end = last?.at(-1);
    if (last && end && end[0] === first[0] && end[1] === first[1]) last.push(...next.slice(1));
    else pieces.push([...next]);
  }
  return pieces;
}

/**
 * What is left of a peak when another one is close, like the one of a second page when the first one comes by. It makes room for that, and grows again
 * behind it. `part` says how much of it there is anyway.
 */
export function peakBeside(peak: NavPeak, other: NavPeak, part: number): NavPeak {
  const foot = peak.at < other.at ? other.before : other.after;
  const isThere = Math.min(1, Math.max(0, other.deep) / PEAK_DEEP);
  const left = part * (1 - isThere * (1 - rises(Math.abs(peak.at - other.at), foot, foot + PEAK_HALF)));
  return { at: peak.at, deep: peak.deep * left, before: peak.before * left, after: peak.after * left };
}

/** The neighbors of what the mouse is at are larger than the other signs, so that one sees where it goes. */
const NEIGHBOR = 0.25;

/** How large something is, from 0, as in a list, to 1, when the mouse is right at it. Its neighbors are a quarter of the way. */
export function largeAt(away: number): number {
  const steps = Math.abs(away) / NAV_PITCH;
  return steps < 1 ? 1 - (1 - NEIGHBOR) * rises(steps, 0, 1) : NEIGHBOR * (1 - rises(steps, 1, 2));
}

/** How much one sees of what, each from 0 to 1. */
export interface NavSeen {
  /** Of the solid ground with the names. Beside the page, the triangles go through. */
  solid: number;
  /** Of the ground that lets them through. */
  ground: number;
  /** Of the gap at each sign. As soon as the line leaves the signs, it needs no room for them any more. */
  gaps: number;
  /** Of what comes with the names: their organizations, and at the end of a row what goes on there. Across the top, all of the list. */
  names: number;
  ends: number;
  /** Of the names beside their signs, and of the list with all projects, which takes their place. */
  beside: number;
  all: number;
  /** Of the x at the end of a row. The line has to be beyond it before. */
  crosses: number;
  /** Of the signs across the top. They go before their names come. */
  signs: number;
}

/**
 * How much one sees of what when the line is so far `out`, from 0, at rest, to 1, with all names, and so far on its way to the list with `all` projects.
 * What was there before goes first. When somebody has `pulled` the line, also from 0 to 1, the names lie above the page.
 */
export function seenAt(out: number, all: number, { isSide, isBeside }: { isSide: boolean; isBeside: boolean }, pulled = 0): NavSeen {
  const [far, beside] = [Math.max(out, all), 1 - rises(all, 0, 0.35)];
  return {
    solid: !isSide ? 1 : Math.max(pulled, rises(isBeside ? all : far, 0, 0.4)),
    ground: isBeside ? rises(out, 0, 0.3) : 0,
    gaps: isSide ? 1 - rises(far, 0, 0.12) : 0,
    names: rises(out, 0.35, 1) * beside,
    ends: rises(out, 0.6, 1) * beside,
    beside,
    all: rises(all, 0.35, 1),
    crosses: rises(out, 0.95, 1) * beside,
    signs: isSide ? 1 : 1 - rises(far, 0, 0.35),
  };
}
