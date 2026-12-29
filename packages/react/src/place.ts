/**
 * Where a part goes that belongs to a button, like a tooltip. It turns to another side when there is no room, slides
 * along the button until it is inside, and says where its beak has to stand.
 *
 * The room is the window, or the element that somebody gave as a stage. These are only numbers, so a test needs no browser.
 */
export type Side = 'top' | 'bottom' | 'left' | 'right';

export interface Size {
  width: number;
  height: number;
}

/** Where something stands in its room, and how large it is. */
export interface Box extends Size {
  left: number;
  top: number;
}

export interface Wish {
  side: Side;
  /** What stays free between the button and the part. The beak stands in it. */
  gap: number;
  /** What stays free at each edge of the room. */
  edge: number;
  /** How near the beak may come to a corner of the part. */
  corner: number;
  /** In a stage, a part only turns to the opposite side. In the window it takes every side that has room. */
  inStage: boolean;
}

const OPPOSITE: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
const within = (low: number, wanted: number, high: number): number => Math.min(Math.max(low, wanted), high);

export interface Place {
  side: Side;
  left: number;
  top: number;
  beak: number;
  /** The most that the part can have there. One that is higher gets lower, and scrolls. */
  high: number;
}

export function place(button: Box, part: Size, room: Size, wish: Wish): Place {
  const { side: wished, gap, edge, corner, inStage } = wish;
  // What is left over on each side. Below zero, there is no room for it.
  const over: Record<Side, number> = {
    top: button.top - gap - part.height - edge,
    bottom: room.height - edge - (button.top + button.height + gap + part.height),
    left: button.left - gap - part.width - edge,
    right: room.width - edge - (button.left + button.width + gap + part.width),
  };
  const other = OPPOSITE[wished];
  const turns: Side[] = inStage ? [wished, other] : [wished, other, 'bottom', 'top', 'right', 'left'];
  const side = turns.find((one) => over[one] >= 0) ?? (inStage || over[wished] >= over[other] ? wished : other);

  const across = side === 'top' || side === 'bottom';
  const middle = across ? button.left + button.width / 2 : button.top + button.height / 2;
  const beside = {
    top: button.top - gap - part.height,
    bottom: button.top + button.height + gap,
    left: button.left - gap - part.width,
    right: button.left + button.width + gap,
  }[side];
  const left = within(edge, across ? middle - part.width / 2 : beside, room.width - part.width - edge);
  const top = within(edge, across ? beside : middle - part.height / 2, room.height - part.height - edge);
  // The beak points at the middle of the button, also when the part had to slide.
  const beak = across ? within(corner, middle - left, part.width - corner) : within(corner, middle - top, part.height - corner);
  const most = room.height - 2 * edge;
  return { side, left, top, beak, high: across ? Math.min(part.height + over[side], most) : most };
}

/** Where a list opens: below its button, or above it when it has more room there. */
export interface Dropdown {
  side: 'bottom' | 'top';
  /** Where the list begins, measured from the top of the room. When it stands above the button, that is its lower edge. */
  from: number;
  /** The most that it can have there. A list that is higher gets lower, and scrolls. */
  high: number;
}

export function dropdown(button: Pick<Box, 'top' | 'height'>, list: number, room: number, { gap, edge }: Pick<Wish, 'gap' | 'edge'>): Dropdown {
  // When the button is outside of the window, the list still stands inside.
  const below = within(edge, button.top + button.height + gap, room - edge);
  const above = within(edge, button.top - gap, room - edge);
  const under = room - edge - below;
  const over = above - edge;
  return list <= under || under >= over ? { side: 'bottom', from: below, high: under } : { side: 'top', from: above, high: over };
}

/**
 * Where a menu begins from the left: in line with its button, or with both of their right edges in line when it would
 * leave the room. In a stage, that may be nearer to its edge.
 */
export function alongside(button: Pick<Box, 'left' | 'width'>, menu: number, room: number, edge: number, inStage: boolean): number {
  const left = button.left + menu + edge > room ? button.left + button.width - menu : button.left;
  return Math.max(edge, Math.min(left, room - menu - (inStage ? 0 : edge)));
}

/**
 * Where the list of an entry stands: 10 beside its menu, and 5 below the top of the entry. It takes the left side when there
 * is no room at the right, and lies over its menu when there is none at the left either.
 */
export function besideMenu(menu: Pick<Box, 'left' | 'width'>, entry: number, list: Size, room: Size, edge: number): { left: number; top: number } {
  const [right, left] = [menu.left + menu.width + 10, menu.left - 10 - list.width];
  const over = room.width - edge - right - list.width;
  return {
    left: Math.max(edge, Math.min(over >= 0 || over >= left - edge ? right : left, room.width - edge - list.width)),
    top: Math.max(edge, Math.min(entry + 5, room.height - edge - list.height)),
  };
}

export interface Point {
  x: number;
  y: number;
}

/** A hand is not a ruler. */
const TREMBLE = 5;

/**
 * Whether the mouse is on its way to the list beside an entry: between the place where it left the entry and the two near
 * corners of the list, and not going back. The entries that it crosses on that way don't count.
 */
export function isOnTheWay(left: Point, before: Point, now: Point, list: Record<'left' | 'right' | 'top' | 'bottom', number>): boolean {
  const near = list.left > left.x ? list.left : list.right < left.x ? list.right : null;
  if (near === null || Math.abs(near - now.x) > Math.abs(near - before.x)) return false;
  // 0 is where it left the entry, and 1 is the edge of the list.
  const gone = (now.x - left.x) / (near - left.x);
  const between = (corner: number): number => left.y + (corner - left.y) * gone;
  return gone >= 0 && gone <= 1 && now.y >= between(list.top) - TREMBLE && now.y <= between(list.bottom) + TREMBLE;
}

/** Where the button is and how large its part is, as one text. Undefined while the button is hidden, because a hidden thing is nowhere. */
function whereabouts(button: Element, part: HTMLElement): string | undefined {
  const { left, top, width, height } = button.getBoundingClientRect();
  return width === 0 && height === 0 ? undefined : [left, top, width, height, window.innerWidth, window.innerHeight, part.offsetWidth, part.offsetHeight].join();
}

/**
 * Calls `moved` whenever the button is somewhere else, or when its part or the window has another size. It looks once in
 * each frame, because there are too many reasons for that: a reply above it grows, a column opens, somebody scrolls. A tab
 * in the background has no frames. When the button leaves the page it calls `gone`, once. What it returns ends it.
 */
export function follow(button: Element, part: HTMLElement, moved: () => void, gone: () => void): () => void {
  let before = whereabouts(button, part);
  let frame = requestAnimationFrame(function look() {
    if (!button.isConnected) return gone();
    const now = whereabouts(button, part) ?? before;
    if (now !== before) moved();
    before = now;
    frame = requestAnimationFrame(look);
  });
  return () => cancelAnimationFrame(frame);
}
