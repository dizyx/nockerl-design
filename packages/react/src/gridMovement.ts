/**
 * gridMovement.ts: moves the cards of a page with widgets. The page puts each one where it belongs, and from there it is only pushed: back to where it was a
 * moment ago, or to where somebody holds it. **One clock takes all of them to their places,** and each picture is written by hand onto what React has made
 * once. So nothing is drawn anew meanwhile, at rest nothing is written on any of them, and in another window everything is there at once.
 */
import { RUNS_ALONG, still } from './navPulled.js';
import { isStill, play, pull, wantsLessMotion, type Moving } from './spring.js';
import { gridRoom, placesIn, rowsFor, type NockerlWidgetShape } from './widgetGrid.js';

/** So long somebody still sees one that is gone, in milliseconds. */
export const FADES = 180;

export interface GridCell {
  id: string;
  shape: NockerlWidgetShape;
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
  /** These are on the page now. What is new comes, what is gone goes, and all others go to their places. */
  show: (cells: readonly GridCell[]) => void;
  /** The grid has this size now. */
  fit: (size: GridSize) => void;
  /** Somebody holds this one, and in this `order` the others make room for it. Without a `corner` he does that with the keyboard, and it goes to its place, too. */
  hold: (id: string, order: readonly string[], corner: GridCorner | undefined) => void;
  /** He has let go. All go to their places in this `order`, and stay there when the app takes it. */
  letGo: (order: readonly string[] | undefined) => void;
  /** Where one is at this moment. */
  cornerOf: (id: string) => GridCorner;
  stop: () => void;
}

/** Where one belongs, and how far away from there it still is. */
interface Stands {
  to: GridCorner;
  x: Moving;
  y: Moving;
}

const BEGINNING: GridCorner = { x: 0, y: 0 };

export function gridMovement(list: HTMLElement, onGone: (id: string) => void): GridMovement {
  let cells: readonly GridCell[] = [];
  let isFirst = true;
  let size: GridSize | undefined;
  const stands = new Map<string, Stands>();
  /** Where the page itself puts each one, as long as somebody wants another order than the app has. */
  let base: ReadonlyMap<string, GridCorner> | undefined;
  /** The height goes along, or the page would scroll away at once when there are fewer rows. */
  const height = { rows: 0, to: 0, off: still(0) };
  let moves: Moving[] = [];
  let held: { id: string; corner: GridCorner | undefined } | undefined;
  /** It comes to the finger, and does not jump there: how much of the way is left, and how far that was in the first moment. */
  const comes = { left: still(0), x: 0, y: 0 };
  /** Who has been held lies above the others until he is at his place. */
  let above: string | undefined;
  /** The order that somebody wants, until the app has it. */
  let order: readonly string[] | undefined;
  const leaves = new Map<string, ReturnType<typeof setTimeout>>();
  let stopClock: (() => void) | undefined;

  const areHere = (): readonly GridCell[] => cells.filter(({ gone }) => !gone);
  /** The same ones in the order that somebody wants. Who is not in it stays behind them, such as the place with the plus. */
  const areWanted = (): readonly GridCell[] => {
    const at = new Map(order?.map((id, i) => [id, i]));
    return order ? [...areHere()].sort((one, other) => (at.get(one.id) ?? at.size) - (at.get(other.id) ?? at.size)) : areHere();
  };
  const cornersOf = (those: readonly GridCell[], { wide, high }: GridSize): Map<string, GridCorner> => {
    const { many, gap, side } = gridRoom(wide);
    const places = placesIn(those.map(({ shape }) => shape), many);
    return new Map(places.map(({ across, down }, i) => [those[i]!.id, { x: across * (side + gap), y: down * (high + gap) }]));
  };
  const cornerOf = (id: string): GridCorner => {
    const { to, x, y } = stands.get(id) ?? { to: BEGINNING, x: still(0), y: still(0) };
    return { x: to.x + x.at, y: to.y + y.at };
  };

  /** The one that somebody holds is where his finger is. */
  function follow(): void {
    const one = held?.corner && stands.get(held.id);
    if (!held?.corner || !one) return;
    one.x = still(held.corner.x + comes.left.at * comes.x - one.to.x);
    one.y = still(held.corner.y + comes.left.at * comes.y - one.to.y);
  }

  /** Where everybody belongs now. Who `glides` begins where he is, and nobody else moves in the window. */
  function aim(its: GridSize, glides: boolean): void {
    const wanted = areWanted();
    base = order && cornersOf(areHere(), its);
    moves = [];
    for (const [id, to] of cornersOf(wanted, its)) {
      const one = stands.get(id);
      if (!one) {
        stands.set(id, { to, x: still(0), y: still(0) });
        continue;
      }
      if (glides) [one.x.at, one.y.at] = [one.x.at + one.to.x - to.x, one.y.at + one.to.y - to.y];
      one.to = to;
      if (held?.id !== id || !held.corner) moves.push(one.x, one.y);
    }
    moves.push(comes.left);
    follow();
    const { many, gap } = gridRoom(its.wide);
    const rows = rowsFor(wanted.map(({ shape }) => shape), many);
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
      const one = list.children[i] as HTMLElement;
      const [now, from] = [cornerOf(id), gone ? BEGINNING : (base?.get(id) ?? stands.get(id)?.to ?? BEGINNING)];
      const [x, y] = [now.x - from.x, now.y - from.y];
      one.style.translate = x === 0 && y === 0 ? '' : `${(way * x).toFixed(2)}px ${y.toFixed(2)}px`;
      // Only now it gives its place back. A moment ago the height was not written yet, and the browser would have scrolled a page that got lower.
      one.toggleAttribute('data-gone', gone);
      one.toggleAttribute('data-lifted', held?.id === id);
      one.toggleAttribute('data-above', above === id);
    });
    list.style.height = height.off.at === 0 && !base ? '' : `${(height.to + height.off.at).toFixed(2)}px`;
    list.toggleAttribute('data-moves', stopClock !== undefined);
  }

  const isThere = (): boolean => moves.every((one) => isStill(one, 0, one === comes.left ? Math.hypot(comes.x, comes.y) : 1));

  /** Everything is where it belongs. */
  function rest(): void {
    stopClock?.();
    stopClock = undefined;
    for (const one of moves) Object.assign(one, still(0));
    follow();
    if (held) return draw();
    if (order) {
      // The app has not taken the order that somebody wanted, so all of them go back.
      order = undefined;
      return go();
    }
    above = undefined;
    draw();
  }

  function go(glides = true): void {
    if (!size) return;
    aim(size, glides);
    if (wantsLessMotion() || isThere()) return rest();
    stopClock ??= play(
      () => {
        for (const one of moves) pull(one, 0, RUNS_ALONG);
        follow();
        return isThere();
      },
      draw,
      rest,
    );
    draw();
  }

  /** It is gone, and somebody still sees it for a moment, where it was. */
  function leave(id: string): void {
    const one = stands.get(id);
    if (!size || !one || wantsLessMotion()) return onGone(id);
    Object.assign(one, { to: cornerOf(id), x: still(0), y: still(0) });
    leaves.set(id, setTimeout(() => void (leaves.delete(id), onGone(id)), FADES));
  }

  return {
    show(next) {
      const before = new Set(cells.map(({ id }) => id));
      const [had, has] = [areHere(), next.filter(({ gone }) => !gone)];
      cells = next;
      if (held && !has.some(({ id }) => id === held!.id)) held = order = undefined;
      // The app has an order of its own now. When it has taken the one that somebody wanted, nobody moves.
      if (!held && had.map(({ id }) => id).join('\n') !== has.map(({ id }) => id).join('\n')) order = undefined;
      const fresh: HTMLElement[] = [];
      next.forEach(({ id, gone }, i) => {
        if (gone) return leaves.has(id) || leave(id);
        clearTimeout(leaves.get(id));
        leaves.delete(id);
        if (!before.has(id) && !isFirst && !wantsLessMotion()) fresh.push(list.children[i] as HTMLElement);
      });
      isFirst = false;
      const ids = new Set(next.map(({ id }) => id));
      for (const id of stands.keys()) if (!ids.has(id)) stands.delete(id);
      for (const one of fresh) one.setAttribute('data-new', '');
      go();
      // The browser has to have seen how it begins, or it would simply be there.
      if (fresh.length > 0) void list.offsetWidth;
      for (const one of fresh) one.removeAttribute('data-new');
    },
    fit(next) {
      const before = size;
      if (before && before.wide === next.wide && before.high === next.high && before.isMirrored === next.isMirrored) return;
      size = next.wide > 0 && next.high > 0 ? next : undefined;
      if (size) return go(before !== undefined && gridRoom(before.wide).many !== gridRoom(size.wide).many);
      // Nobody sees it, such as on a page that is behind another one.
      stopClock?.();
      stopClock = base = held = order = undefined;
      stands.clear();
      Object.assign(height, { rows: 0, to: 0, off: still(0) });
      draw();
    },
    hold(id, next, corner) {
      if (corner && held?.id !== id) {
        const at = cornerOf(id);
        Object.assign(comes, { left: still(1), x: at.x - corner.x, y: at.y - corner.y });
      }
      held = { id, corner };
      above = id;
      order = next;
      go();
    },
    letGo(next) {
      held = undefined;
      order = next;
      go();
    },
    cornerOf,
    stop() {
      stopClock?.();
      stopClock = undefined;
      for (const one of leaves.values()) clearTimeout(one);
      leaves.clear();
    },
  };
}
