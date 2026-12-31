/**
 * gridMovement.ts: moves the cards of a page with widgets. The page puts each one where it belongs, and from there it is only pushed: back to where it was a
 * moment ago, or to where somebody holds it. One that has another shape now grows to that, or shrinks. **One clock takes all of them to their places,** and lets them
 * come, go and lift. Each picture is written by hand onto what React has made once. So nothing is drawn anew meanwhile, and at rest nothing is written on any of them.
 */
import { wayIntoView } from './edgeScroll.js';
import { RUNS_ALONG, still } from './navPulled.js';
import { isStill, play, pull, rises, wantsLessMotion, type Moving } from './spring.js';
import { scrollerOf } from './unfolds.js';
import { gridRoom, placesIn, rowsFor, spanOf, type GridTakes, type NockerlWidgetShape } from './widgetGrid.js';

/** What goes is gone after so many milliseconds. What comes waits nearly as long, so nobody reads two cards at once, and then it needs a little longer. */
const GOES = 110;
const WAITS = 90;
const COMES = 180;
/** How much smaller it is at its beginning and at its end. */
const SMALLER = 0.06;
/** So long a card needs until it is up, or down again, and how much larger it is up there. */
const LIFTS = 180;
const LARGER = 0.03;

export interface GridCell extends GridTakes {
  id: string;
  /** Its number in the list of the app. In the page, the cards stand in the order that one sees. */
  at: number;
  /** It is on its way out, and has no place any more. */
  gone: boolean;
}

export interface GridSize {
  wide: number;
  /** How high one row is. That is a square, unless the letters are so large that it has to be higher. */
  high: number;
  /** It reads from right to left. */
  isMirrored: boolean;
}

/** The upper corner at which a card begins: how far along the row, and how far down. */
export interface GridCorner {
  x: number;
  y: number;
}

export interface GridMovement {
  /** These are on the page now, as it has them. What is new comes, what is gone goes, and all others go to their places. */
  show: (cells: readonly GridCell[]) => void;
  /** The grid has this size now. */
  fit: (size: GridSize) => void;
  /** Somebody holds this one, and in this `order` the others make room for it. Without a `corner` he does that with the keyboard, and it goes to its place, too. */
  hold: (id: string, order: readonly string[], corner: GridCorner | undefined) => void;
  /** He has let go. All go to their places in this `order`, and stay there when the app takes it. */
  letGo: (order: readonly string[] | undefined) => void;
  /** Where one is at this moment. */
  cornerOf: (id: string) => GridCorner;
  /** The page scrolls along until one sees all of this one there where it goes, or as much of it as has room. */
  reveal: (id: string) => void;
  stop: () => void;
}

/** Where a card is, and how large. */
interface GridBox extends GridCorner {
  wide: number;
  high: number;
}

/** One card. */
interface Stands {
  shape: NockerlWidgetShape;
  /** Where it belongs, and how far away from there it still is. */
  to: GridBox | undefined;
  x: Moving;
  y: Moving;
  /** How much larger it still is than it will be, and below 0 how much smaller. */
  wide: Moving;
  high: Moving;
  /** So many milliseconds it waits until it comes. */
  waits: number;
  /** How much of it is there, and how far it is up: both from 0 to 1. */
  seen: number;
  up: number;
}

const BEGINNING: GridBox = { x: 0, y: 0, wide: 0, high: 0 };

export function gridMovement(list: HTMLElement, onGone: (id: string) => void): GridMovement {
  let cells: readonly GridCell[] = [];
  let size: GridSize | undefined;
  const stands = new Map<string, Stands>();
  /** Where the page itself puts each one, as long as somebody wants another order than the app has. */
  let base: ReadonlyMap<string, GridBox> | undefined;
  /** The height goes along, or the page would scroll away at once when there are fewer rows. */
  const height = { rows: 0, to: 0, off: still(0) };
  /** The page scrolls along: how much of the way is left, how far it goes, and where it ends. `at` is where the page was after the last picture. */
  let scrolls: { page: Element; left: Moving; by: number; to: number; at: number } | undefined;
  let moves: Moving[] = [];
  let held: { id: string; corner: GridCorner | undefined } | undefined;
  /** It comes to the finger, and does not jump there: how much of the way is left, and how far that was in the first moment. */
  const comes = { left: still(0), x: 0, y: 0 };
  /** Who lies above the others until he is at his place: the one that somebody has held, or one that has another shape now. */
  const above = new Set<string>();
  /** The order that somebody wants, until the app has it. */
  let order: readonly string[] | undefined;
  let stopClock: (() => void) | undefined;

  const inOrder = (those: readonly GridCell[]): readonly GridCell[] => those.filter(({ gone }) => !gone).sort((one, other) => one.at - other.at);
  /** The same ones in the order that somebody wants. Who is not in it stays behind them, such as the place with the plus. */
  const areWanted = (): readonly GridCell[] => {
    const at = new Map(order?.map((id, i) => [id, i]));
    return order ? [...inOrder(cells)].sort((one, other) => (at.get(one.id) ?? at.size) - (at.get(other.id) ?? at.size)) : inOrder(cells);
  };
  const boxesOf = (those: readonly GridCell[], { wide, high }: GridSize): Map<string, GridBox> => {
    const { many, gap, side } = gridRoom(wide);
    return new Map(
      placesIn(those, many).map(({ across, down }, i) => {
        const [{ id, shape }, step] = [those[i]!, { x: side + gap, y: high + gap }];
        const span = spanOf(shape, many);
        return [id, { x: across * step.x, y: down * step.y, wide: span.across * step.x - gap, high: span.down * step.y - gap }];
      }),
    );
  };
  const cornerOf = (id: string): GridCorner => {
    const one = stands.get(id);
    return one?.to ? { x: one.to.x + one.x.at, y: one.to.y + one.y.at } : BEGINNING;
  };

  /** The one that somebody holds is where his finger is. */
  function follow(): void {
    const one = held?.corner && stands.get(held.id);
    if (!held?.corner || !one?.to) return;
    one.x = still(held.corner.x + comes.left.at * comes.x - one.to.x);
    one.y = still(held.corner.y + comes.left.at * comes.y - one.to.y);
  }

  /** Where everybody belongs now. Who `glides` begins where he is, and nobody else moves in the window. */
  function aim(its: GridSize, glides: boolean): void {
    const wanted = areWanted();
    base = order && boxesOf(inOrder(cells), its);
    moves = [];
    const boxes = boxesOf(wanted, its);
    for (const { id, shape } of wanted) {
      const [one, to] = [stands.get(id)!, boxes.get(id)!];
      if (one.to && glides) {
        one.x.at += one.to.x - to.x;
        one.y.at += one.to.y - to.y;
        if (one.shape !== shape) [one.wide.at, one.high.at] = [one.wide.at + one.to.wide - to.wide, one.high.at + one.to.high - to.high];
      }
      Object.assign(one, { to, shape });
      moves.push(one.wide, one.high);
      if (held?.id !== id || !held.corner) moves.push(one.x, one.y);
    }
    moves.push(comes.left, ...(scrolls ? [scrolls.left] : []));
    follow();
    const { many, gap } = gridRoom(its.wide);
    const rows = rowsFor(wanted, many);
    // As long as somebody holds one, the page does not get lower. It would scroll away below his finger.
    height.rows = held ? Math.max(height.rows, rows) : rows;
    const to = Math.max(0, height.rows * (its.high + gap) - gap);
    if (glides) height.off.at += height.to - to;
    height.to = to;
    moves.push(height.off);
  }

  function draw(): void {
    const way = size?.isMirrored ? -1 : 1;
    cells.forEach(({ id, gone }, i) => {
      const cell = list.children[i] as HTMLElement;
      const { to = BEGINNING, seen, up, wide, high } = stands.get(id)!;
      const [now, from] = [cornerOf(id), gone ? BEGINNING : (base?.get(id) ?? to)];
      const [x, y] = [now.x - from.x, now.y - from.y];
      const large = (1 - SMALLER * (1 - seen) ** 2) * (1 + LARGER * rises(up));
      cell.style.translate = x === 0 && y === 0 ? '' : `${(way * x).toFixed(2)}px ${y.toFixed(2)}px`;
      cell.style.scale = large === 1 ? '' : large.toFixed(4);
      cell.style.opacity = seen === 1 ? '' : seen.toFixed(3);
      cell.style.setProperty('--nk-wg-up', up === 0 ? '' : rises(up).toFixed(3));
      const grows = wide.at !== 0 || high.at !== 0;
      cell.style.width = grows ? `${(to.wide + wide.at).toFixed(2)}px` : '';
      cell.style.height = grows ? `${(to.high + high.at).toFixed(2)}px` : '';
      cell.toggleAttribute('data-grows', grows);
      // Only now it gives its place back. A moment ago the height was not written yet, and the browser would have scrolled a page that got lower.
      cell.toggleAttribute('data-gone', gone);
      cell.toggleAttribute('data-lifted', held?.id === id);
      cell.toggleAttribute('data-above', above.has(id));
    });
    list.style.height = height.off.at === 0 && !base ? '' : `${(height.to + height.off.at).toFixed(2)}px`;
    list.toggleAttribute('data-moves', stopClock !== undefined);
    scroll();
  }

  /** The page goes with it. As soon as somebody scrolls by himself, it is his. */
  function scroll(): void {
    if (!scrolls) return;
    const { page, left, by, to, at } = scrolls;
    // A page that gets lower goes back to its end by itself.
    const isHis = Math.abs(page.scrollTop - at) > 1.5 && page.scrollTop + page.clientHeight < page.scrollHeight - 1.5;
    if (isHis) return void (scrolls = undefined);
    page.scrollTo({ top: to - by * left.at, behavior: 'instant' });
    // At its end a page can't go farther, and in the next picture it can, because the grid is still getting higher. So what counts is where it really is.
    scrolls.at = page.scrollTop;
    if (left.at === 0) scrolls = undefined;
  }

  const isUp = (id: string): number => (held?.id === id ? 1 : 0);
  const isThere = (): boolean =>
    moves.every((one) => isStill(one, 0, one === comes.left ? Math.hypot(comes.x, comes.y) : one === scrolls?.left ? scrolls.by : 1)) &&
    cells.every(({ id, gone }) => stands.get(id)!.seen === (gone ? 0 : 1) && stands.get(id)!.up === isUp(id));

  /** For a thousandth of a second. */
  function step(): boolean {
    for (const one of moves) pull(one, 0, RUNS_ALONG);
    for (const { id, gone } of cells) {
      const one = stands.get(id)!;
      one.up = Math.min(1, Math.max(0, one.up + (isUp(id) ? 1 : -1) / LIFTS));
      if (gone && one.seen > 0) {
        one.seen = Math.max(0, one.seen - 1 / GOES);
        if (one.seen === 0) onGone(id);
      } else if (!gone && one.waits > 0) one.waits--;
      else if (!gone) one.seen = Math.min(1, one.seen + 1 / COMES);
    }
    follow();
    return isThere();
  }

  /** Everything is where it belongs. */
  function rest(): void {
    stopClock?.();
    stopClock = undefined;
    for (const one of moves) Object.assign(one, still(0));
    for (const { id, gone } of cells) {
      const one = stands.get(id)!;
      if (gone && one.seen > 0) onGone(id);
      Object.assign(one, { waits: 0, seen: gone ? 0 : 1, up: isUp(id) });
    }
    follow();
    if (held) return draw();
    if (order) {
      // The app has not taken the order that somebody wanted, so all of them go back.
      order = undefined;
      return go();
    }
    above.clear();
    draw();
  }

  function go(glides = true): void {
    if (!size) return;
    aim(size, glides);
    if (wantsLessMotion() || isThere()) return rest();
    stopClock ??= play(step, draw, rest);
    draw();
  }

  return {
    show(next) {
      const before = new Map(cells.map((one) => [one.id, one]));
      const [had, has] = [inOrder(cells), inOrder(next)];
      cells = next;
      if (held && !has.some(({ id }) => id === held!.id)) held = order = undefined;
      // The app has an order of its own now. When it has taken the one that somebody wanted, nobody moves.
      if (!held && had.map(({ id }) => id).join('\n') !== has.map(({ id }) => id).join('\n')) order = undefined;
      for (const { id, gone, shape } of next) {
        const [was, one] = [before.get(id), stands.get(id)];
        if (!one) stands.set(id, { shape, to: undefined, x: still(0), y: still(0), wide: still(0), high: still(0), waits: WAITS, seen: size ? 0 : 1, up: 0 });
        else if (gone && !was?.gone) Object.assign(one, { to: { ...one.to, ...cornerOf(id) }, x: still(0), y: still(0), wide: still(one.wide.at), high: still(one.high.at) });
        else if (!gone && was?.gone) one.waits = 0;
        else if (!gone && was && was.shape !== shape && !held) above.add(id);
        // Nobody sees the page, or this one has not begun to come yet. So nobody waits until it is gone.
        if (gone && (!size || stands.get(id)!.seen === 0)) onGone(id);
      }
      const ids = new Set(next.map(({ id }) => id));
      for (const id of stands.keys()) if (!ids.has(id)) stands.delete(id);
      go();
    },
    fit(next) {
      const before = size;
      if (before && before.wide === next.wide && before.high === next.high && before.isMirrored === next.isMirrored) return;
      size = next.wide > 0 && next.high > 0 ? next : undefined;
      if (size) return go(before !== undefined && gridRoom(before.wide).many !== gridRoom(size.wide).many);
      // Nobody sees it, such as on a page that is behind another one.
      held = order = base = scrolls = undefined;
      moves = [];
      for (const one of stands.values()) Object.assign(one, { to: undefined, x: still(0), y: still(0), wide: still(0), high: still(0) });
      Object.assign(height, { rows: 0, to: 0, off: still(0) });
      rest();
    },
    hold(id, next, corner) {
      if (corner && held?.id !== id) {
        const at = cornerOf(id);
        Object.assign(comes, { left: still(1), x: at.x - corner.x, y: at.y - corner.y });
        scrolls = undefined;
      }
      held = { id, corner };
      above.add(id);
      order = next;
      go();
    },
    letGo(next) {
      held = undefined;
      order = next;
      go();
    },
    cornerOf,
    reveal(id) {
      const to = stands.get(id)?.to;
      if (!to) return;
      // A page that has nothing to scroll yet can have that as soon as the grid is higher.
      if (height.off.at < 0) list.style.height = `${height.to}px`;
      const page = scrollerOf(list);
      const top = list.getBoundingClientRect().top + to.y;
      const [by, at] = [wayIntoView(page, top, top + to.high), page.scrollTop];
      scrolls = by === 0 ? undefined : { page, left: still(1), by, to: at + by, at };
      go();
    },
    stop() {
      stopClock?.();
      stopClock = undefined;
    },
  };
}
