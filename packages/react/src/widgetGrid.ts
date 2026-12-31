/**
 * widgetGrid.ts: the places on a page with widgets: how many stand beside each other, where each one stands, and in which order they are after
 * somebody has moved one. Only numbers, and the same on every platform.
 */

/** A square, or as high as two of them with what is between them. */
export type NockerlWidgetShape = 'square' | 'tall';

/** One widget of a page. */
export interface NockerlWidgetGridItem {
  id: string;
  /** What it is called, for a screen reader and for the menu. */
  name: string;
  shape: NockerlWidgetShape;
}

/** A grid that is narrower than this is on a phone. There, always two stand beside each other, and a little closer. */
export const WIDE_FROM = 560;
/** Below this, two would be too narrow to read. Then they stand one below the other. */
export const TWO_FROM = 252;
/** Everywhere else, as many as have so much room. */
export const LEAST = 200;
export const BETWEEN = { phone: 12, wide: 16 };
/** So many at most, on the widest screen. */
export const MOST = 16;

/** From this width on, so many stand beside each other. */
export const wideFor = (many: number): number => many * LEAST + (many - 1) * BETWEEN.wide;

export interface GridRoom {
  /** So many stand beside each other. */
  many: number;
  /** So much is between two of them, also between one row and the next. */
  gap: number;
  /** How wide one is. */
  side: number;
}

/** What a grid of this width has room for. */
export function gridRoom(wide: number): GridRoom {
  const isPhone = wide < WIDE_FROM;
  const gap = isPhone ? BETWEEN.phone : BETWEEN.wide;
  const most = Math.max(2, Math.min(MOST, Math.floor((wide + gap) / (LEAST + gap))));
  const many = isPhone ? (wide < TWO_FROM ? 1 : 2) : most;
  return { many, gap, side: (wide - (many - 1) * gap) / many };
}

/** Which column and which row, both from 0. Between two of them there are numbers between, such as 1.4. */
export interface GridPlace {
  across: number;
  down: number;
}

/**
 * Where they stand, in this order. Each one goes to the first place that is free, from the beginning of a row to its end, and then to the next row. So
 * there is never a hole, and the order of the list is the one that somebody sees.
 */
export function placesIn(shapes: readonly NockerlWidgetShape[], many: number): GridPlace[] {
  const high = new Array<number>(many).fill(0);
  return shapes.map((shape) => {
    const down = Math.min(...high);
    const across = high.indexOf(down);
    high[across] = down + (shape === 'tall' ? 2 : 1);
    return { across, down };
  });
}

/** How many rows they need. */
export const rowsFor = (shapes: readonly NockerlWidgetShape[], many: number): number =>
  Math.max(0, ...placesIn(shapes, many).map(({ down }, i) => down + (shapes[i] === 'tall' ? 2 : 1)));

/** All places that one more can have among these: in front of the first one, in front of the second one, and so on, and behind the last one. */
const placesAmong = (others: readonly NockerlWidgetShape[], many: number): GridPlace[] => placesIn([...others, 'square'], many);

/** Which of those is the closest one, for a card whose corner somebody holds `at` this place. */
export function closestAmong(others: readonly NockerlWidgetShape[], many: number, at: GridPlace): number {
  const far = placesAmong(others, many).map(({ across, down }) => Math.hypot(across - at.across, down - at.down));
  return far.indexOf(Math.min(...far));
}

/** A step with the keyboard. `back` is the one before it, and that is on the left when a page reads from left to right. */
export type GridStep = 'back' | 'on' | 'up' | 'down' | 'first' | 'last';

/** Which of those places comes next, for a card that is at place `from` of them. At an edge, it stays. */
export function stepAmong(others: readonly NockerlWidgetShape[], many: number, from: number, step: GridStep): number {
  const places = placesAmong(others, many);
  const last = places.length - 1;
  if (step === 'first' || step === 'last') return step === 'first' ? 0 : last;
  if (step === 'back' || step === 'on') return Math.max(0, Math.min(last, step === 'on' ? from + 1 : from - 1));
  const now = places[from]!;
  const isBeyond = ({ down }: GridPlace): boolean => (step === 'up' ? down < now.down : down > now.down);
  // In its own column if there is one, and as close as it gets.
  const far = places.map((place) => (isBeyond(place) ? Math.abs(place.across - now.across) * places.length + Math.abs(place.down - now.down) : Infinity));
  const least = Math.min(...far);
  return least === Infinity ? from : far.indexOf(least);
}

/**
 * All of them after this one has gone to place `to` of those that are `shown`. It stands right behind the one that is before it on the page. So whoever a
 * filter hides stays where he is. When nothing changes, it is the same list.
 */
export function orderAfter(all: readonly string[], shown: readonly string[], id: string, to: number): readonly string[] {
  const from = shown.indexOf(id);
  if (from < 0 || from === to) return all;
  const others = shown.filter((one) => one !== id);
  const rest = all.filter((one) => one !== id);
  const before = others[to - 1];
  const at = before === undefined ? rest.indexOf(others[0]!) : rest.indexOf(before) + 1;
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}
