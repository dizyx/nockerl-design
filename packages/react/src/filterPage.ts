/** filterPage.ts: where the page of a filter goes. For something new it goes to its top, and back to where it was as soon as nothing is chosen any more. */
import { isAll, textOf, type NockerlFilterValue } from './filter.js';

/**
 * Hears what is chosen, what somebody only tries, and where the page is. It answers with the place to which the page goes, and with nothing when it stays.
 * Whoever leaves "All" comes back to the place where he was in it, and whoever has only tried something, too.
 */
export function pagePlaces(): (value: NockerlFilterValue, tried: NockerlFilterValue | undefined, at: number) => number | undefined {
  let before: { value: string; tried: string | undefined } | undefined;
  /** Where he was in "All", and where he was before he has tried something. */
  let home: number | undefined;
  let back: number | undefined;
  return (value, tried, at) => {
    const now = { value: textOf(value), tried: tried && textOf(tried) };
    const was = before;
    before = now;
    if (!was || (was.value === now.value && was.tried === now.tried)) return;
    if (now.tried !== undefined) {
      back ??= at;
      return 0;
    }
    const from = back ?? at;
    back = undefined;
    if (was.value === now.value) return from;
    if (isAll(value)) {
      const to = home ?? from;
      home = undefined;
      return to;
    }
    if (was.value === textOf({})) home = from;
    return 0;
  };
}

/** From so many pixels down on, it falls off the page, and from so many up on it comes back. */
const DOWN = 10;
const UP = 6;
/** Near the top of the page it is always there. */
const TOP = 8;

/** Hears where the page is, each time that somebody has scrolled. It answers whether the pill goes, `true`, or comes back, `false`, and with nothing when it stays as it is. */
export function pillFalls(at: number): { scrolled: (to: number) => boolean | undefined; begins: (to: number) => void } {
  let [last, way] = [at, 0];
  return {
    scrolled(to) {
      const by = to - last;
      last = to;
      way = Math.sign(by) === Math.sign(way) ? way + by : by;
      if (to < TOP || way < -UP) return false;
      return way > DOWN ? true : undefined;
    },
    /** The page has moved by itself, so that says nothing. */
    begins(to) {
      [last, way] = [to, 0];
    },
  };
}
