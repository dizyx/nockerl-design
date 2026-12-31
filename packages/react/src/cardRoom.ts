/**
 * cardRoom.ts: how many rows of a list have room in a card, and whether they begin at its top. Only numbers, in pixels. Android has the same ones, and both have
 * the same tests.
 */

/** At least so far are two rows from each other, and so far are they in a tall card with only a few. */
export const [LEAST, APART] = [4, 22];
/** From so many rows on, they share all of its height. */
const ENOUGH = 5;
/** A card is tall when the room for its list is so much higher than it is wide. */
const TALL = 1.2;
/** The browser rounds, and nobody sees half a pixel. */
const ROUNDED = 0.5;

export interface CardRoom {
  /** So many rows have room, from the first one on. Is there one more, a line behind them says how many. */
  shown: number;
  /** They begin at the top, and do not share the height. */
  isFew: boolean;
}

/** `rows` says how high each row is, with the least room around it. `more` is the same for the line that says how many more there are. */
export function roomFor(rows: readonly number[], more: number, high: number, wide: number): CardRoom {
  let used = rows.reduce((sum, row) => sum + row, 0);
  let shown = rows.length;
  if (used > high + ROUNDED) {
    used += more;
    // One is there in any case, or nobody would know what the others are.
    while (shown > 1 && used > high + ROUNDED) used -= rows[--shown]!;
  }
  // The room between them, when they share the height.
  const between = (high - used) / (shown + 1);
  return { shown, isFew: shown === rows.length && shown < ENOUGH && high > wide * TALL && between > APART - LEAST };
}
