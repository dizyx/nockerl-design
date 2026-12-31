/**
 * widgetGrid.ts: the places on a page with widgets: how many stand beside each other, where each one stands, and in which order they are after
 * somebody has moved one. Only numbers, and the same on every platform.
 */

/** A square, or as high as two of them with what is between them, or as wide as two of them, or both. Where only one stands beside each other, nobody is wider than that. */
export type NockerlWidgetShape = 'square' | 'tall' | 'wide' | 'large';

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

/** How many columns and how many rows it takes. */
export const spanOf = (shape: NockerlWidgetShape, many: number): GridPlace => ({
  across: shape === 'wide' || shape === 'large' ? Math.min(2, many) : 1,
  down: shape === 'tall' || shape === 'large' ? 2 : 1,
});

/** A page that fills up. Its fields have numbers, along the rows. */
function filling(many: number) {
  const taken = new Set<number>();
  /** The first one that is free. */
  let first = 0;
  const fields = ({ across, down }: GridPlace, span: GridPlace): number[] =>
    Array.from({ length: span.across * span.down }, (_, i) => (down + Math.floor(i / span.across)) * many + across + (i % span.across));
  /** The first place that has room for it. */
  const roomFor = (shape: NockerlWidgetShape): GridPlace => {
    const span = spanOf(shape, many);
    for (let one = first; ; one++) {
      const place = { across: one % many, down: Math.floor(one / many) };
      if (place.across + span.across <= many && fields(place, span).every((field) => !taken.has(field))) return place;
    }
  };
  const put = (shape: NockerlWidgetShape): GridPlace => {
    const place = roomFor(shape);
    for (const field of fields(place, spanOf(shape, many))) taken.add(field);
    while (taken.has(first)) first++;
    return place;
  };
  return { roomFor, put };
}

/**
 * Where they stand, in this order. Each one goes to the first place that has room for it, from the beginning of a row to its end, and then to the next row. So
 * a small one goes up into what a wide one before it has left free, and there is a hole only when nobody behind it fits in there.
 */
export function placesIn(shapes: readonly NockerlWidgetShape[], many: number): GridPlace[] {
  const { put } = filling(many);
  return shapes.map((shape) => put(shape));
}

/** How many rows they need. */
export const rowsFor = (shapes: readonly NockerlWidgetShape[], many: number): number => Math.max(0, ...placesIn(shapes, many).map(({ down }, i) => down + spanOf(shapes[i]!, many).down));

/** Below 0 when somebody who reads the page comes to `one` first. */
const reads = (one: GridPlace, other: GridPlace): number => one.down - other.down || one.across - other.across;

/** Their numbers in the list, in the order that one sees. It is another order than the one of the list when a small one has gone up. */
export function seenOrder(shapes: readonly NockerlWidgetShape[], many: number): number[] {
  const places = placesIn(shapes, many);
  return shapes.map((_, i) => i).sort((one, other) => reads(places[one]!, places[other]!));
}

/** Where one more of this shape would stand: in front of the first one, in front of the second one, and so on, and behind the last one. */
export function placesAmong(others: readonly NockerlWidgetShape[], shape: NockerlWidgetShape, many: number): GridPlace[] {
  const { roomFor, put } = filling(many);
  const places = others.map((other) => {
    const place = roomFor(shape);
    put(other);
    return place;
  });
  return [...places, roomFor(shape)];
}

/** The first of them after `before` has sorted them. It is often at the same place in several orders, and then the others move least in the one that is closest to `now`. */
const firstOf = (those: readonly number[], now: number, before: (one: number, other: number) => number): number | undefined =>
  [...those].sort((one, other) => before(one, other) || Math.abs(one - now) - Math.abs(other - now))[0];

/** Which of these `places` is the closest one, for a card whose corner somebody holds `at` this place. Until `now` it was at that one. */
export function closestAmong(places: readonly GridPlace[], at: GridPlace, now: number): number {
  const far = places.map(({ across, down }) => Math.hypot(across - at.across, down - at.down));
  return firstOf([...far.keys()], now, (one, other) => far[one]! - far[other]!)!;
}

/** A step with the keyboard. `back` is the one before it, and that is on the left when a page reads from left to right. */
export type GridStep = 'back' | 'on' | 'up' | 'down' | 'first' | 'last';

/** Which of these `places` comes next, for a card that is at number `now` of them. At an edge, it stays. */
export function stepAmong(places: readonly GridPlace[], now: number, step: GridStep): number {
  const from = places[now]!;
  const isBack = step === 'back' || step === 'up' || step === 'first';
  const isInColumn = step === 'up' || step === 'down';
  const isFar = step === 'first' || step === 'last';
  /** How far it is in this direction, and below 0 in the other one. */
  const ahead = (i: number): number => (isBack ? -1 : 1) * (isInColumn ? places[i]!.down - from.down : reads(places[i]!, from));
  const beside = (i: number): number => Math.abs(places[i]!.across - from.across);
  const next = [...places.keys()].filter((i) => ahead(i) > 0);
  // Up and down in its own column if there is one, and as close as it gets. Else to the next one that somebody reads, or to the last one of those.
  const comesFirst = (one: number, other: number): number =>
    isInColumn ? beside(one) - beside(other) || ahead(one) - ahead(other) : (isBack === isFar ? 1 : -1) * reads(places[one]!, places[other]!);
  return firstOf(next, now, comesFirst) ?? now;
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
