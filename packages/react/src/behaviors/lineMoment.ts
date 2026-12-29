/**
 * lineMoment.ts: what moves on the cyan line of the message box, and how it goes on from one moment to the next. The tags on the
 * line come and go, the line opens into a box, and what stands in the box comes, goes and gets higher. lineDrawing.ts draws a
 * moment, and lineRoom.ts knows how much room everything needs. Nothing here knows of React or of the page.
 */
import { movePeak, peakAt, type Peak } from '../peak.js';
import { isStill, pull, type Moving, type Spring } from '../spring.js';

/** Something that can come and go. */
export interface Kept<T> {
  item: T;
  /** It is no longer wanted, and is on its way out. */
  gone: boolean;
}

/** What is seen after a change. What is gone keeps its place until it has really gone. */
export function keepGone<T extends { id: string }>(seen: Kept<T>[], wanted: T[]): Kept<T>[] {
  const next: Kept<T>[] = wanted.map((item) => ({ item, gone: false }));
  const at = (id: string): number => next.findIndex(({ item }) => item.id === id);
  seen.forEach(({ item }, i) => {
    if (at(item.id) >= 0) return;
    const before = seen.slice(0, i).reverse().find((one) => at(one.item.id) >= 0);
    next.splice(before ? at(before.item.id) + 1 : 0, 0, { item, gone: true });
  });
  return next;
}

/** What it is on its way to. */
export interface Wanted {
  /** The tag for which the box is open. */
  open: string | undefined;
  tags: Kept<{ id: string; words?: string | undefined; time?: string | undefined }>[];
  /** What stands in the box, by the name of its tag. While one takes the place of another one, both are there. */
  contents: Kept<{ id: string }>[];
  /** What they consist of. `of` says to which of them it belongs. */
  rows: Kept<{ id: string; of: string }>[];
}

/** How much of its height a row has. One that comes or goes fades, and one that only gets higher does not. */
export type Part = Moving & { fades: boolean };

/** How wide a tag is: with its words alone, and what the time behind them adds. */
export interface Width<T> {
  words: T;
  time: T;
}

export interface Moment {
  peak: Peak;
  /** The tag for which the box is open, or was open last. */
  puller: string | undefined;
  /** How much each tag pulls the line up, and how much one sees of its content. Empty while one of them has all of it. */
  shares: Map<string, Moving>;
  /** How much of each tag has come out of the line, and how much of its height each row has. Only of the ones that move. */
  tags: Map<string, Moving>;
  rows: Map<string, Part>;
  /** How wide each tag is right now. So "Stop" grows when it becomes "Stopping", and does not jump. */
  widths: Map<string, Width<Moving>>;
}

export const momentAt = ({ open }: Wanted): Moment => ({ peak: peakAt(open ? 1 : 0), puller: open, shares: new Map(), tags: new Map(), rows: new Map(), widths: new Map() });

/** What was drawn, as far as the next moment has to know it. */
export interface Drawn {
  /** How high the open box is above the row. */
  lift: number;
  /** How wide each tag has to be for what it says now, and whether it has room at all. */
  tags: Map<string, Width<number> & { hasRoom: boolean }>;
  /** How high each row wants to be. */
  rows: Map<string, number>;
}

/** A row, or a tag, comes and goes. */
const COMES: Spring = { stiffness: 300, damping: 0.92 };
const GOES: Spring = { stiffness: 420, damping: 1 };
/** Below this, the line lies nearly flat. */
const FLAT = 0.05;
/** It moves until nobody can see that any more. Something counts as at least so high for that, like one row of the list. */
const SEEN = 44;

/** From now on the box is open for this tag. Closed, the tag pulls the line up alone. Open, it takes over from the one before, and nothing jumps. */
export function openFor(moment: Moment, id: string): void {
  const { peak, puller, shares } = moment;
  if (puller !== undefined && puller !== id && peak.tag.at >= FLAT) {
    if (!shares.has(puller)) shares.set(puller, { at: 1, speed: 0 });
    if (!shares.has(id)) shares.set(id, { at: 0, speed: 0 });
  }
  moment.puller = id;
}

/** One thousandth of a second further, from what was drawn last. It says whether everything has come to rest. */
export function moveOn(moment: Moment, { open, tags, rows }: Wanted, drawn: Drawn): boolean {
  const { peak, puller } = moment;
  movePeak(peak, open !== undefined);
  const high = Math.max(drawn.lift, SEEN);
  const still = [peak.tag, peak.left, peak.right].map((one) => isStill(one, open ? 1 : 0, high));
  const move = (one: Moving | undefined, to: number, pixels: number, spring = to ? COMES : GOES): void => {
    if (!one) return;
    pull(one, to, spring);
    still.push(isStill(one, to, pixels));
  };
  // The one that takes over and the one before it move alike, so both together are always one.
  for (const [id, one] of moment.shares) move(one, id === puller ? 1 : 0, high, COMES);
  for (const { item, gone } of rows) move(moment.rows.get(item.id), gone ? 0 : 1, Math.max(drawn.rows.get(item.id) ?? 0, SEEN));
  // When the tag goes for which the box is open, the box closes first, and the tag goes after it. So long the others have no more room than before.
  const waits = peak.tag.at >= FLAT && tags.some(({ item, gone }) => gone && item.id === puller);
  for (const { item, gone } of tags) {
    const [now, to] = [moment.widths.get(item.id), drawn.tags.get(item.id)];
    if (!now || !to) continue;
    if (!waits || item.id !== puller) move(moment.tags.get(item.id), !gone && to.hasRoom ? 1 : 0, Math.max(to.words, SEEN));
    if (waits && to.words + to.time > now.words.at + now.time.at) continue;
    move(now.words, to.words, 1, COMES);
    move(now.time, to.time, 1, COMES);
  }
  return still.every(Boolean);
}
