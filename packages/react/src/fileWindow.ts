/**
 * fileWindow.ts: the numbers behind the window for a file. How much room it takes, and how it looks on its way from the name of the file until it stands
 * there. Nothing here knows of the page.
 */
import { between, type Box, type Room } from './photoZoom.js';
import { rises } from './spring.js';

/** With so much room, the page behind it is seen on every side. With less, the window takes all of it. */
export const WIDE = 600;
/** How much of the page is seen on every side, and how wide the window gets at most. */
const [FREE, WIDEST] = [24, 1280];
/** The same for the styles. What stands in the window has its last size from the beginning, so no line of a text breaks anew on the way. The line around it takes one pixel on every side. */
export const IF_WIDE = `@container nk-fv (width >= ${WIDE}px)`;
export const [PAGE_WIDTH, PAGE_HEIGHT] = [`min(${WIDEST - 2}px, 100cqw - ${2 * FREE + 2}px)`, `calc(100cqh - ${2 * FREE + 2}px)`];

/** Where it stands. */
export function placeIn({ width, height }: Room): Box {
  if (width < WIDE) return { x: 0, y: 0, width, height };
  const wide = Math.min(WIDEST, width - 2 * FREE);
  // On a whole pixel, or its letters are not sharp.
  return { x: Math.floor((width - wide) / 2), y: FREE, width: wide, height: height - 2 * FREE };
}

/** The box around the name, out of which it grows: so much is free on every side, and so round are its corners. */
const [AROUND, ROUND] = [3, 8];
/** The corners of the window. */
const ROUND_WINDOW = 16;
/** So far a finger has to pull it down until its edge and its corners are there. */
const PULLED = 40;

const upTo1 = (value: number): number => Math.min(1, Math.max(0, value));

/** How it looks in one moment. All but the box and the corners are parts, from 0 to 1. */
export interface WindowLook {
  box: Box;
  round: number;
  /** How much one sees of its ground, of its cyan edge, of its head and of the page in it. */
  ground: number;
  edge: number;
  head: number;
  page: number;
  /** How dark the page behind it is. */
  dark: number;
}

/**
 * On its way from the box of the name to where it stands: 0 is the name, and 1 is the window. `down` is how far a finger has pulled it, in pixels.
 *
 * Its ground comes first, so that the name does not vanish at once. Then come its head and the page in it. The cyan edge is there as long as it moves.
 */
export function onItsWay(part: number, name: Box, place: Box, down = 0): WindowLook {
  const isWhole = place.y === 0;
  const pulled = upTo1(down / PULLED);
  const box = between({ x: name.x - AROUND, y: name.y - AROUND, width: name.width + 2 * AROUND, height: name.height + 2 * AROUND }, { ...place, y: place.y + down }, part);
  const grows = ROUND + (ROUND_WINDOW - ROUND) * upTo1(part);
  return {
    box,
    // A window that takes all of the room has no corners in the end.
    round: isWhole ? Math.max(Math.min(grows, 10 * ROUND_WINDOW * upTo1(1 - part)), pulled * ROUND_WINDOW) : grows,
    ground: rises(part, 0, 0.2),
    edge: rises(part, 0, 0.04) * Math.max(1 - rises(part, 0.9, 1), pulled),
    head: rises(part, 0.3, 0.55),
    page: upTo1(2 * part - 1),
    dark: upTo1(1.4 * part) * (1 - upTo1(down / place.height)),
  };
}

/** Without a name that one can see, it comes and goes where it stands: a little smaller, and clear. */
export const inItsPlace = (part: number): { scale: number; seen: number } => ({ scale: 0.96 + 0.04 * part, seen: rises(part, 0, 0.6) });
