/**
 * filterMovement.ts: moves the filter at the lower edge of a page: its outline, everything in its card, the cyan outlines of what is chosen, and the whole
 * pill when it falls off the page. **One clock moves all of it,** and each picture is written by hand onto what React has made once. So nothing is drawn
 * anew and nothing is measured meanwhile, and the clock only runs while something has to move.
 *
 * What moves is found by its name: `data-part` for what belongs to the filter itself, `data-row` for each row in the card, and `data-pick` for everything
 * that somebody can choose there. Whatever stands in a `data-own` brings its outline itself, because it can be pushed to the side there.
 */
import { cornersOf, FILTER_TRIANGLES, movedBy, outlineOf, PILL_HIGH, seenIn, trianglesOf, type FilterBox, type FilterCorners, type FilterForm } from './filterShape.js';
import { still } from './navPulled.js';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from './spring.js';

/** What the app and the user want right now. */
export interface FilterWanted {
  isOpen: boolean;
  /** How wide the pill is with its words. */
  pill: number;
  card: { wide: number; high: number };
  /** The kind that has the cyan outline, as it is called in `data-pick`. */
  kind: string | undefined;
  /** The project or the organization that has one. */
  of: string | undefined;
}

export interface FilterMovement {
  /** Goes to what is wanted now. The first time, all of it is simply there. */
  show: (wanted: FilterWanted) => void;
  /** Somebody taps there, so far beside the middle of the pill. The mountain begins there. */
  tapAt: (x: number) => void;
  /** A finger is on the pill, or has gone. */
  press: (isPressed: boolean) => void;
  /** Somebody pulls the open card, and is so far below where he began. Without it, he has let go. */
  pullTo: (by: number | undefined) => void;
  /** It falls off the page, or comes back. */
  fall: (isAway: boolean) => void;
  /** Hears how far the pill has fallen off the page, in each picture. Answers how to stop. */
  hear: (listener: (fallen: number) => void) => () => void;
  stop: () => void;
}

/** How round the card is. The pill is round all the way. */
const ROUND = 16;
/** So far beside the middle of the pill the mountain can begin. */
const BESIDE = 60;
/** So far beside the middle a mountain begins that goes last while the card sinks. It keeps out of the round ends of the pill. */
const FOOT = 72;
const footOf = (half: number): number => Math.min(half * 0.72, FOOT, half - PILL_HIGH / 2);

/** It is off the page, together with its shadow. */
export const FALLEN = 110;
/** What is in the card comes from so far below. */
const COMES_FROM = 22;
/** So much smaller it is under a finger. */
const PRESSED = 0.035;
/** So much a tile has above its sign. The words of the upper row go over that, but never over the sign. */
const ABOVE_SIGN = 11;
/** At this speed one sees all of the light on its triangles, in pixels for each second. */
const FULL_LIGHT = 1500;

const spring = (stiffness: number, damping: number): Spring => ({ stiffness, damping });
/** One size becomes another one, while it stays open or stays closed. */
const FITS_OPEN = spring(420, 0.86);
const FITS_CLOSED = spring(460, 0.86);
const GLIDES = spring(560, 0.84);
const APPEARS = spring(900, 0.92);

/** Something that goes to where it belongs. `wait` is how long it stands still first, and `pixels` how far it is from 0 to 1. */
interface Goes {
  one: Moving;
  to: number;
  spring: Spring;
  wait: number;
  pixels: number;
}

const FORM = ['bottom', 'top', 'corner', 'shoulder', 'high', 'tipX', 'tip', 'radius'] as const;

/** The outline around what is chosen. It goes from one thing to another, and each of both is where it is right now. */
interface Around {
  id: string | undefined;
  /** Where it goes. While it fades away it still goes there, although nothing has it any more. */
  to: string | undefined;
  /** What it comes from, or the place where it was when somebody has changed his mind. */
  from: string | FilterBox | undefined;
  at: FilterBox | undefined;
  /** How far it is on its way, and how much of it is there. */
  way: Goes;
  there: Goes;
}

/** A row in the card. The later its turn, the later it comes. */
interface Row {
  element: HTMLElement;
  turn: number;
  /** The upper row goes along with the edge of the card when that gets higher or lower. */
  isAlong: boolean;
  box: FilterBox;
  part: number;
}

interface Item {
  element: HTMLElement;
  row: Row;
  box: FilterBox;
  /** The kinds stand closer together while they come. */
  shift: number;
  /** One of the two outlines can go around it. */
  canHave: boolean;
}

const between = (value: number): number => Math.min(1, Math.max(0, value));

/** `box` is what falls, and everything is in it. */
export function filterMovement(box: HTMLElement): FilterMovement {
  const goes = (at: number, pixels = 1): Goes => ({ one: still(at), to: at, spring: FITS_CLOSED, wait: 0, pixels });
  const form = Object.fromEntries(FORM.map((name) => [name, goes(0)])) as Record<(typeof FORM)[number], Goes>;
  /** How much of what is in the card is there. */
  const inner = goes(0, 400);
  const pulled = goes(0);
  const fallen = goes(0);
  const pressed = goes(0, 10);
  const around = (): Around => ({ id: undefined, to: undefined, from: undefined, at: undefined, way: goes(1, 200), there: goes(0, 100) });
  const arounds = { kind: around(), of: around() };
  const all = [...Object.values(form), inner, pulled, fallen, pressed, ...Object.values(arounds).flatMap(({ way, there }) => [way, there])];

  let wanted: FilterWanted | undefined;
  let tapped = 0;
  const hearers = new Set<(fallen: number) => void>();
  let stopClock: (() => void) | undefined;
  let outlines: SVGPathElement[] = [];
  let triangles: SVGPathElement[] = [];
  let card: HTMLElement;
  let rings: Record<keyof typeof arounds, HTMLElement>;
  /** So far above the lower edge of the card the box ends in which the two outlines are. */
  let foot = 0;
  let rows: Row[] = [];
  const items = new Map<string, Item>();
  /** What stands on each element, so that nothing is written twice. */
  const written = new WeakMap<Element, Record<string, string>>();

  const write = (element: HTMLElement | SVGElement, name: string, value: string): void => {
    const its = written.get(element) ?? {};
    if (its[name] === value) return;
    written.set(element, { ...its, [name]: value });
    element.style.setProperty(name, value);
  };

  const go = (one: Goes, to: number, its: Spring, wait = 0): void => {
    if (wantsLessMotion()) return jump(one, to);
    // Only what stands still waits. Whoever turns around does it at once.
    if (to !== one.to) one.wait = isStill(one.one, one.to, one.pixels) ? wait : 0;
    Object.assign(one, { to, spring: its });
  };
  const jump = (one: Goes, at: number): void => {
    Object.assign(one, { one: still(at), to: at, wait: 0 });
  };

  /** Finds everything again after React has drawn something, and measures where it stands at rest. */
  function look({ card: { wide, high } }: FilterWanted): void {
    const partsOf = <T extends Element>(name: string): T[] => [...box.querySelectorAll<T>(`[data-part="${name}"]`)];
    [outlines, triangles] = [partsOf('outline'), partsOf('triangle')];
    card = partsOf<HTMLElement>('card')[0]!;
    rings = { kind: partsOf<HTMLElement>('ring-kind')[0]!, of: partsOf<HTMLElement>('ring-of')[0]! };
    const holds = rings.kind.offsetParent as HTMLElement | null;
    foot = holds && holds !== card ? high - holds.offsetTop - holds.offsetHeight : 0;
    /** Its place in the card without any movement. The letters of a browser stand on whole pixels, so these are whole ones, too. */
    const boxOf = (one: HTMLElement): FilterBox => {
      let [left, top] = [0, 0];
      for (let at: HTMLElement | null = one; at && at !== card; at = at.offsetParent as HTMLElement | null) {
        left += at.offsetLeft + (at === one ? 0 : at.clientLeft - at.scrollLeft);
        top += at.offsetTop + (at === one ? 0 : at.clientTop);
      }
      return { x: left + one.offsetWidth / 2 - wide / 2, y: high - top - one.offsetHeight, wide: one.offsetWidth, high: one.offsetHeight };
    };
    rows = [...card.querySelectorAll<HTMLElement>('[data-row]')].map((element) => ({
      element,
      turn: Number(element.dataset['row']),
      isAlong: element.dataset['along'] !== undefined,
      box: boxOf(element),
      part: 0,
    }));
    items.clear();
    for (const row of rows) {
      const its = [...row.element.querySelectorAll<HTMLElement>('[data-pick]')].map((element): Item => ({ element, row, box: boxOf(element), shift: 0, canHave: element.closest('[data-own]') === null }));
      const apart = Number(row.element.dataset['apart'] ?? 0);
      if (apart) [...its].sort((one, other) => one.box.x - other.box.x).forEach((one, i, { length }) => (one.shift = (i - (length - 1) / 2) * apart));
      for (const one of its) {
        items.set(one.element.dataset['pick']!, one);
        write(one.element, '--nk-fp-shift', `${one.shift}px`);
      }
    }
  }

  /** So far below its place the upper row is, because the edge of the card is still on its way. */
  const behind = (): number => (wanted ? (wanted.card.high - form.corner.one.at) * between((inner.one.at - 0.9) * 12) : 0);

  /** Where something in the card is at this moment. */
  function nowAt(id: string): FilterBox | undefined {
    const item = items.get(id);
    if (!item) return;
    const { row, shift, box: its } = item;
    const left = 1 - row.part;
    return { ...its, x: its.x - left * shift, y: its.y - left * COMES_FROM - (row.isAlong ? behind() : 0) };
  }

  /** What is chosen now, and where its outline comes from. */
  function aimAround(one: Around, id: string | undefined, isOpen: boolean): void {
    if (id === undefined || !items.get(id)?.canHave) {
      go(one.there, 0, APPEARS);
      one.id = undefined;
      return;
    }
    if (one.id === id) return;
    const isOnItsWay = one.way.one.at < 0.98;
    const glides = one.id !== undefined && isOpen;
    one.from = glides ? (isOnItsWay || !items.has(one.id!) ? one.at : one.id) : undefined;
    one.id = one.to = id;
    jump(one.way, glides && !wantsLessMotion() ? 0 : 1);
    go(one.way, 1, GLIDES);
    go(one.there, 1, APPEARS);
  }

  function aim(next: FilterWanted, before: FilterWanted | undefined): void {
    const { isOpen, card: size } = next;
    const turns = before !== undefined && before.isOpen !== isOpen;
    const half = (isOpen ? size.wide : next.pill) / 2;
    const high = isOpen ? size.high : PILL_HIGH;
    const shoulder = isOpen ? half * 0.52 : footOf(half);
    const to: Omit<FilterForm, 'tipX'> = { bottom: half, top: half, corner: high, shoulder, high, tip: high, radius: isOpen ? ROUND : PILL_HIGH / 2 };
    if (!before) {
      for (const name of FORM) if (name !== 'tipX') jump(form[name], to[name]);
      jump(inner, Number(isOpen));
      return;
    }
    if (!turns) {
      // Its edge is flat, and nobody sees where its shoulders are.
      if (!isOpen && form.high.one.at <= PILL_HIGH + 1) jump(form.shoulder, shoulder);
      for (const name of FORM) if (name !== 'tipX') go(form[name], to[name], isOpen ? FITS_OPEN : FITS_CLOSED);
      return;
    }
    if (isOpen) {
      if (!wantsLessMotion()) jump(form.tipX, tapped);
      tapped = 0;
      go(form.tipX, 0, spring(170, 0.9));
      go(fallen, 0, spring(420, 0.92));
      // The tip first, then the shoulders, then the corners.
      go(form.tip, high, spring(330, 0.8));
      go(form.shoulder, shoulder, spring(330, 0.86), 30);
      go(form.bottom, half, spring(330, 0.88), 40);
      go(form.high, high, spring(330, 0.84), 60);
      go(form.top, half, spring(330, 0.86), 80);
      go(form.corner, high, spring(330, 0.86), 110);
      go(form.radius, ROUND, spring(500, 0.92), 60);
      go(inner, 1, spring(130, 1), 90);
      return;
    }
    // The card sinks with a flat edge, and one mountain in the middle of it goes last.
    go(inner, 0, spring(1500, 1));
    go(pulled, 0, spring(500, 0.92));
    if (Math.abs(form.high.one.at - form.corner.one.at) < 1) jump(form.shoulder, FOOT);
    go(form.shoulder, shoulder, spring(460, 0.9));
    go(form.corner, high, spring(460, 0.95));
    go(form.high, high, spring(460, 0.95));
    go(form.tip, high, spring(460, 0.95), 26);
    go(form.top, half, spring(460, 0.92), 30);
    go(form.bottom, half, spring(460, 0.86), 60);
    go(form.radius, PILL_HIGH / 2, spring(500, 0.92), 120);
  }

  /** The outline, and the light on its triangles while it moves. */
  function drawShape(): { corners: FilterCorners; radius: number } {
    const [by, least] = [pulled.one.at, PILL_HIGH * 0.6];
    const corners = cornersOf({
      bottom: form.bottom.one.at,
      top: form.top.one.at,
      shoulder: form.shoulder.one.at,
      tipX: form.tipX.one.at,
      tip: Math.max(least, form.tip.one.at - by),
      high: Math.max(least, form.high.one.at - by * 0.72),
      corner: Math.max(least, form.corner.one.at - by * 0.5),
    });
    const radius = Math.max(0, form.radius.one.at);
    const outline = outlineOf(corners, radius);
    for (const one of outlines) one.setAttribute('d', outline);
    const speedOf = ({ one }: Goes): number => Math.abs(one.speed);
    const lit = between(Math.max(speedOf(form.tip), speedOf(form.corner), speedOf(form.bottom) * 1.2, speedOf(pulled) * 0.5) / FULL_LIGHT);
    if (lit > 0.004) trianglesOf(corners, radius).forEach((d, i) => triangles[i]?.setAttribute('d', d));
    FILTER_TRIANGLES.forEach(({ light }, i) => {
      const one = triangles[i];
      if (one) write(one, 'opacity', lit > 0.004 ? (Math.abs(light) * lit * (light > 0 ? 0.13 : 0.5)).toFixed(3) : '0');
    });
    return { corners, radius };
  }

  /** How much one sees of each thing in the card, and where the outlines of what is chosen are. */
  function drawCard({ corners, radius }: ReturnType<typeof drawShape>, { isOpen, card: size }: FilterWanted): void {
    // In the first moment one sees nothing of it, but the focus can go there already.
    write(card, 'visibility', isOpen || inner.one.at >= 0.01 ? 'visible' : 'hidden');
    if (inner.one.at < 0.01 && !isOpen) return;
    // Each thing comes as soon as the mountain has gone over it. The lines between the rows and the magnifier are no such things, so they end at its edge.
    const isFull = isOpen && pulled.one.at === 0 && FORM.every((name) => form[name].one.at === form[name].to);
    write(card, 'clip-path', isFull ? 'none' : `path("${outlineOf(movedBy(corners, size.wide / 2, size.high), radius)}")`);
    // On a low page, the rows scroll in the card. What is above and below it is cut off there, so in the end one sees all of the rest.
    const scrolls = card.dataset['scrolls'] !== undefined;
    const up = scrolls ? (rings.kind.offsetParent?.scrollTop ?? 0) : 0;
    const isScrolled = scrolls && inner.one.at > 0.9;
    const top = behind();
    for (const row of rows) {
      row.part = between(inner.one.at * 1.75 - row.turn * 0.22);
      write(row.element, '--nk-fp-part', row.part.toFixed(3));
      if (row.isAlong) write(row.element, '--nk-fp-behind', `${top.toFixed(1)}px`);
    }
    const upper = rows.find(({ isAlong }) => isAlong);
    const limit = upper ? upper.box.y - top : Infinity;
    const seen = (id: string): number => {
      const [its, now] = [items.get(id)!, nowAt(id)!];
      if (isScrolled) return 1;
      const isBelow = !!upper && its.row !== upper;
      return seenIn(corners, { ...now, y: now.y + up }) * (isBelow ? between((limit - now.y - now.high) / ABOVE_SIGN + 1) : 1);
    };
    for (const [id, { element }] of items) write(element, '--nk-fp-seen', seen(id).toFixed(2));
    for (const [name, its] of Object.entries(arounds) as [keyof typeof arounds, Around][]) {
      const ring = rings[name];
      const to = its.to === undefined ? undefined : nowAt(its.to);
      if (!to) {
        write(ring, 'opacity', (its.at ? between(its.there.one.at) : 0).toFixed(3));
        continue;
      }
      const from = (typeof its.from === 'string' ? nowAt(its.from) : its.from) ?? to;
      const mix = (one: number, other: number): number => one + (other - one) * its.way.one.at;
      its.at = { x: mix(from.x, to.x), y: mix(from.y, to.y), wide: Math.max(0, mix(from.wide, to.wide)), high: Math.max(0, mix(from.high, to.high)) };
      const { x, y, wide, high } = its.at;
      write(ring, 'transform', `translate(${(x - wide / 2).toFixed(2)}px, ${(foot - y).toFixed(2)}px)`);
      write(ring, 'width', `${wide.toFixed(2)}px`);
      write(ring, 'height', `${high.toFixed(2)}px`);
      // It comes together with the words, and what it is around has to be there.
      const row = items.get(its.to!)!.row;
      write(ring, 'opacity', (between(its.there.one.at) * between(row.part * 3.2 - 2.2) * seen(its.to!)).toFixed(3));
    }
  }

  /** One picture. */
  function draw(): void {
    if (!wanted) return;
    drawCard(drawShape(), wanted);
    const [down, small] = [fallen.one.at, 1 - PRESSED * pressed.one.at];
    write(box, 'transform', down === 0 && small === 1 ? 'none' : `translateY(${down.toFixed(2)}px) scale(${small.toFixed(4)})`);
    for (const one of hearers) one(down);
  }

  const isThere = (): boolean => all.every(({ one, to, wait, pixels }) => wait <= 0 && isStill(one, to, pixels));

  function rest(): void {
    stopClock?.();
    stopClock = undefined;
    for (const one of all) one.one = still(one.to);
    draw();
  }

  function start(): void {
    if (isThere()) return rest();
    stopClock ??= play(
      () => {
        for (const its of all) {
          if (its.wait > 0) its.wait--;
          else pull(its.one, its.to, its.spring);
        }
        return isThere();
      },
      draw,
      rest,
    );
  }

  return {
    show(next) {
      const before = wanted;
      wanted = next;
      look(next);
      aim(next, before);
      aimAround(arounds.kind, next.kind, next.isOpen && !!before);
      aimAround(arounds.of, next.of, next.isOpen && !!before);
      draw();
      start();
    },
    tapAt(x) {
      tapped = Math.min(BESIDE, Math.max(-BESIDE, x));
    },
    press(isPressed) {
      go(pressed, Number(isPressed), isPressed ? spring(1600, 1) : spring(700, 0.6));
      start();
    },
    pullTo(by) {
      if (by === undefined) go(pulled, 0, spring(420, 0.6));
      // Up it hardly gives way.
      else jump(pulled, by > 0 ? by : by * 0.12);
      draw();
      start();
    },
    fall(isAway) {
      if (fallen.to === (isAway ? FALLEN : 0)) return;
      go(fallen, isAway ? FALLEN : 0, isAway ? spring(210, 1) : spring(300, 0.72));
      start();
    },
    hear(listener) {
      hearers.add(listener);
      listener(fallen.one.at);
      return () => {
        hearers.delete(listener);
      };
    },
    stop() {
      stopClock?.();
      stopClock = undefined;
    },
  };
}
