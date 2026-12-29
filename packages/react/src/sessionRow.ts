/** sessionRow.ts: where the sessions of a row are, when there are more than have room. Only numbers, in pixels from where the row begins. */

/** From where to where something is in a row. The same says how much of the row one sees. */
export interface RowPiece {
  from: number;
  to: number;
}

/** The beginning or the end of a row, as one reads it. */
export type RowEnd = 'start' | 'end';

export const wideOf = ({ from, to }: RowPiece): number => to - from;

/** At which edge the browser holds the open one, or nothing when it stands where it belongs. Less than a pixel is only rounded. */
export function heldAt(open: RowPiece, seen: RowPiece): RowEnd | undefined {
  if (seen.from - open.from >= 1) return 'start';
  return open.to - seen.to >= 1 && wideOf(open) <= wideOf(seen) ? 'end' : undefined;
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
export function outOfView({ from }: RowPiece, open: RowPiece | undefined, seen: RowPiece, sign: number): RowEnd | undefined {
  const held = open && heldAt(open, seen);
  if (from + sign > seen.to - (held === 'end' ? wideOf(open!) : 0)) return 'end';
  return from + sign < seen.from + (held === 'start' ? wideOf(open!) : 0) ? 'start' : undefined;
}
