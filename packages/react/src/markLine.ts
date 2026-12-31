/**
 * markLine.ts: a line with a mark at each time when something was wrong, as numbers. A mark is a peak, and all of them are equally high. Two that are close to each
 * other are one ridge with two tips, so nothing lies on something else.
 */

/** So high is a mark, and so far does it go to each side for each pixel of that. */
export const [HIGH, SLOPE] = [34, 0.45];

export interface Mark {
  x: number;
  high: number;
}

/** Where a mark stands. `at` goes from 0 to 1, and no foot goes beyond an end of the line. */
export const placeOf = (at: number, wide: number, high: number): number => Math.max(SLOPE * high, Math.min(wide - SLOPE * high, at * wide));

/** Where its foot is, at the left with -1 and at the right with 1. */
const footOf = ({ x, high }: Mark, side: -1 | 1): number => x + side * SLOPE * high;
/** Whether one of them lies inside of the other, so nobody sees it. */
const covers = (one: Mark, other: Mark): boolean => footOf(one, -1) <= footOf(other, -1) && footOf(one, 1) >= footOf(other, 1);

/** The ones that somebody sees, from left to right. */
function seenOf(marks: readonly Mark[]): readonly Mark[] {
  const seen: Mark[] = [];
  for (const one of marks.filter(({ high }) => high > 0).sort((a, b) => a.x - b.x)) {
    while (seen.length > 0 && covers(one, seen.at(-1)!)) seen.pop();
    if (seen.length === 0 || !covers(seen.at(-1)!, one)) seen.push(one);
  }
  return seen;
}

/** The line as two paths, one for each color, from 0 to `wide`. `low` is where it is flat. The gray one has a gap where a mark stands. */
export function markPaths(marks: readonly Mark[], wide: number, low: number): { gray: string; red: string } {
  const at = (x: number, high = 0): string => `${Math.round(Math.max(0, Math.min(wide, x)) * 100) / 100} ${Math.round((low - high) * 100) / 100}`;
  const paths = { gray: `M${at(0)}`, red: '' };
  const seen = seenOf(marks);
  for (const [i, one] of seen.entries()) {
    const [from, to] = [footOf(one, -1), footOf(one, 1)];
    const end = i > 0 ? footOf(seen[i - 1]!, 1) : -Infinity;
    // Both sides meet halfway between their feet. A mark that stands alone has a little of the line at both feet, or there would be a notch in the corner.
    if (end > from) paths.red += `L${at((from + end) / 2, (end - from) / 2 / SLOPE)}`;
    else {
      paths.gray += `L${at(from)}`;
      paths.red += `M${at(from - 0.5)}L${at(from)}`;
    }
    paths.red += `L${at(one.x, one.high)}`;
    if (i + 1 < seen.length && footOf(seen[i + 1]!, -1) < to) continue;
    paths.red += `L${at(to)}L${at(to + 0.5)}`;
    paths.gray += `M${at(to)}`;
  }
  paths.gray += `L${at(wide)}`;
  return paths;
}

/**
 * Which mark is meant at the place `x`: the nearest one, and nobody when it is further away than `reach`. Of two at the same place, the first one is meant at their
 * left, and the last one at their right.
 */
export function nearest(places: readonly number[], x: number, reach: number): number | undefined {
  let best: number | undefined;
  let least = reach;
  for (const [i, place] of places.entries()) {
    const away = Math.abs(place - x);
    if (away > least || (best !== undefined && away === least && x <= place)) continue;
    [best, least] = [i, away];
  }
  return best;
}
