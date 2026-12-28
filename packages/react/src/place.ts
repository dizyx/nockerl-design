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

export function place(button: Box, part: Size, room: Size, wish: Wish): { side: Side; left: number; top: number; beak: number } {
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
  return { side, left, top, beak };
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

/** Where the button is in the window, as one text. Undefined while it is hidden, because a hidden thing is nowhere. */
function whereabouts(button: Element): string | undefined {
  const { left, top, width, height } = button.getBoundingClientRect();
  return width === 0 && height === 0 ? undefined : [left, top, width, height, window.innerWidth, window.innerHeight].join();
}

/**
 * Calls `moved` whenever the button is somewhere else, or the window has another size. It looks once in each frame,
 * because there are too many reasons for that: a reply above it grows, a column opens, somebody scrolls. A tab in the
 * background has no frames. When the button leaves the page it calls `gone`, once. What it returns ends it.
 */
export function follow(button: Element, moved: () => void, gone: () => void): () => void {
  let before = whereabouts(button);
  let frame = requestAnimationFrame(function look() {
    if (!button.isConnected) return gone();
    const now = whereabouts(button) ?? before;
    if (now !== before) moved();
    before = now;
    frame = requestAnimationFrame(look);
  });
  return () => cancelAnimationFrame(frame);
}
