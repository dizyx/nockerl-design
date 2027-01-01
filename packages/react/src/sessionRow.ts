/** sessionRow.ts: where the sessions of a row are, when there are more than have room. Only numbers, in pixels from where the row begins. */

/** From where to where something is in a row. The same says how much of the row one sees. */
export interface RowPiece {
  from: number;
  to: number;
}

/** The beginning or the end of a row, as one reads it. */
export type RowEnd = 'start' | 'end';

/** The largest part of the visible row that a held open chip may take. */
const HELD_PART = 0.4;

export const wideOf = ({ from, to }: RowPiece): number => to - from;

/** At which edge the browser holds the open one, or nothing when it stands where it belongs. Less than a pixel is only rounded. */
export function heldAt(open: RowPiece, seen: RowPiece): RowEnd | undefined {
  if (seen.from - open.from >= 1) return 'start';
  return open.to - seen.to >= 1 && wideOf(open) <= wideOf(seen) ? 'end' : undefined;
}

/** How wide a held open chip may stay at an edge: forty percent of what one sees of the row, and at least `least`. */
export function mostHeld(seen: RowPiece, least: number): number {
  return Math.max(least, Math.round(wideOf(seen) * HELD_PART));
}

/** How wide one sees the open chip: its full width at rest, and pushed narrower by the edge down to `mostHeld`. */
export function heldWide(open: RowPiece, seen: RowPiece, least: number): number {
  const wide = wideOf(open);
  const held = heldAt(open, seen);
  if (!held) return wide;
  const most = Math.min(wide, mostHeld(seen, least));
  const room = held === 'start' ? open.to - seen.from : seen.to - open.from;
  return Math.min(wide, Math.max(most, room));
}

/** Where the open chip stands, and how wide one sees it. At an edge it gets narrower down to `mostHeld`, and never jumps. */
export function staysIn(open: RowPiece, seen: RowPiece, least: number): RowPiece {
  const shown = heldWide(open, seen, least);
  const held = heldAt(open, seen);
  const at =
    held === 'start'
      ? seen.from
      : held === 'end'
        ? seen.to - shown
        : Math.max(seen.from, Math.min(open.from, Math.max(seen.from, seen.to - shown)));
  return { from: at, to: at + shown };
}

/** How far the row has to go, so that one sees all of this one, and `beside` of whoever stands next to it. */
export function comesInto({ from, to }: RowPiece, seen: RowPiece, beside: number): number {
  if (from - beside < seen.from) return Math.max(0, from - beside);
  if (to + beside > seen.to) return Math.max(0, Math.min(from, to + beside - wideOf(seen)));
  return seen.from;
}

/**
 * At which edge this one is out of view, or nothing when one sees it. The open one hides whoever is behind it when it is held at an edge. So much
 * of one has to be seen that one sees the `sign` in front of its name.
 */
export function outOfView({ from }: RowPiece, open: RowPiece | undefined, seen: RowPiece, sign: number, least: number): RowEnd | undefined {
  const held = open && heldAt(open, seen);
  const takes = held ? heldWide(open!, seen, least) : 0;
  if (from + sign > seen.to - (held === 'end' ? takes : 0)) return 'end';
  return from + sign < seen.from + (held === 'start' ? takes : 0) ? 'start' : undefined;
}
