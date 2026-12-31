/**
 * cardGlide.ts: a card says something else now, because somebody has made it larger, or small again. **What stands in both is the same thing.** The same word, sign or
 * bar glides to its new place, and a graph is drawn anew for every moment. Only what is new fades in, and what is gone fades out.
 *
 * What is in the card has its new size from the first moment on, and only the card itself is on its way there. So no word breaks into another line meanwhile. Whatever
 * glides is the real thing. All the rest is seen in copies until it is over: one of how it was, and one of how it will be.
 */
import { RUNS_ALONG, still } from './navPulled.js';
import { focusIsLost } from './opening.js';
import { isStill, play, pull, rises, wantsLessMotion } from './spring.js';
import { ENDS, FADES } from './widgetSize.js';

/** What was there is gone after so many milliseconds. What is new waits until a third of the way is over, and then it needs a little longer. */
const GOES = 130;
const WAITS = 125;
const COMES = 240;

/** These are drawn anew for each moment, as wide and as high as they are then. Everything in them belongs to them. */
const DRAWN = '.nk-pkc, .nk-ml, .nk-bl__track, .nk-wp__picture';
/** Those of them that rise out of their line when they are new. A copy could not do that. */
const RISES = '.nk-pkc, .nk-ml';
/** Whatever is written on something that glides. */
const WRITTEN = ['translate', 'scale', 'transform-origin', 'width', 'height', 'min-height', 'max-height', 'margin-right', 'margin-bottom', 'flex', 'clip-path', 'opacity', 'visibility', ENDS];

type Shown = HTMLElement | SVGElement;

/** A word, a sign, a bar or a graph, and where it is. */
interface Thing {
  element: Shown;
  /** The same one in the copy that fades. */
  twin: Shown | undefined;
  /** What it is, the same before and afterwards. */
  key: string;
  /** What the row is called in which it stands. The same number in another row is something else. */
  row: string;
  /** From the corner at which the card begins to the first letter of a word, to the middle of a sign, or to the upper left corner of what is drawn. */
  x: number;
  y: number;
  /** That point, from its own upper left corner. */
  origin: string;
  /** How large its letters are, or how wide the sign is. */
  size: number;
  /** How wide and how high it is, when it is drawn. */
  drawn?: readonly [wide: number, high: number] | undefined;
  /** So much one sees of words that end with three dots when they are too long. */
  cut?: number | undefined;
  seen: number;
}

/** What stands in a card at one moment. */
export interface CardLook {
  things: readonly Thing[];
  /** All of it once more, and how far its lists are scrolled. It is not needed when a copy of it is there already. */
  copy?: HTMLElement | undefined;
  scrolled: number;
}

/** What scrolls in a card. */
const SCROLLS = '.nk-ws';

/** One of the copies. */
interface Layer {
  element: HTMLElement;
  /** Which look it is. One that comes back goes on from how much of it one still sees. */
  name: string;
  comes: boolean;
  waits: number;
  seen: number;
}

interface Gliding extends Thing {
  from: Thing;
  waits: number;
  /** What somebody else has written on it. */
  before: readonly (readonly [name: string, value: string])[];
}

export interface CardGlide {
  /** How the card looks right now. Nothing, when nobody sees it, or when nobody wants to see it move. */
  look: () => CardLook | undefined;
  /** It has the look with this `name` now, and until a moment ago it had the one `before`. */
  play: (was: CardLook, name: string, before: string) => void;
  stop: () => void;
}

const px = (value: number): string => `${value.toFixed(2)}px`;
const isSign = (one: Element): boolean => one instanceof SVGElement || one.matches('img, video, canvas');
const textsIn = (one: Element): Text[] => [...one.childNodes].filter((node): node is Text => node.nodeType === Node.TEXT_NODE && (node as Text).data.trim() !== '');

/** Everything that can glide, with its words if it has some. What has something else between its words only fades. Of two hundred rows, most are not in view. */
function* partsOf(within: Element, isInView: (row: Element) => boolean): Generator<[one: Shown, words: Text | undefined]> {
  for (const one of within.children as Iterable<Element> as Iterable<Shown>) {
    if (one.matches(DRAWN) || isSign(one)) yield [one, undefined];
    else if (!one.matches('[data-row]') || isInView(one)) {
      const texts = textsIn(one);
      if (texts.length === 0) yield* partsOf(one, isInView);
      // Behind some words there is one more that only a screen reader finds.
      else if (texts.length === 1 && [...one.children].every((child) => child.getBoundingClientRect().width <= 1)) yield [one, texts[0]];
    }
  }
}

/** A word in a line cannot be moved by itself. And what would cut something off on its way comes along, when there is nothing else in it. */
function movesWith(element: Shown, all: Element): Shown {
  let one = element;
  for (let around = one.parentElement; around && around !== all && around.children.length === 1 && textsIn(around).length === 0; around = one.parentElement) {
    if ((isSign(one) || getComputedStyle(one).display !== 'inline') && getComputedStyle(around).overflowX === 'visible') break;
    one = around;
  }
  return one;
}

/** All of it once more, as large as it is now. A second button with the same `name` would change which one of them is chosen. */
function copyOf(all: HTMLElement): HTMLElement {
  const copy = all.cloneNode(true) as HTMLElement;
  for (const one of copy.querySelectorAll('[name]')) one.removeAttribute('name');
  const its = getComputedStyle(all);
  Object.assign(copy.style, { width: its.width, height: its.height });
  // In another size, the card has other numbers for how it looks.
  copy.style.setProperty('--nk-widget-between', its.getPropertyValue('--nk-widget-between'));
  return copy;
}

/** Which thing of now was which one before. In a row that is there both times, it is one of the same row. */
function pairsOf(now: readonly Thing[], before: readonly Thing[]): Map<Thing, Thing> {
  const pairs = new Map<Thing, Thing>();
  const left = new Map<string, Thing[]>();
  for (const one of before) left.set(one.key, [...(left.get(one.key) ?? []), one]);
  const rowsOf = (those: readonly Thing[]): Set<string> => new Set(those.map(({ row }) => row).filter(Boolean));
  const [rows, were] = [rowsOf(now), rowsOf(before)];
  const find = (one: Thing, isIts: (other: Thing) => boolean): void => {
    const those = left.get(one.key) ?? [];
    const at = pairs.has(one) ? -1 : those.findIndex(isIts);
    if (at >= 0) pairs.set(one, those.splice(at, 1)[0]!);
  };
  for (const one of now) find(one, (other) => other.row === one.row);
  for (const one of now) if (!were.has(one.row)) find(one, (other) => !rows.has(other.row));
  return pairs;
}

/** For the element `all` that has everything in a card. The card itself is the one around it. */
export function cardGlide(all: HTMLElement): CardGlide {
  let layers: Layer[] = [];
  let glides: Gliding[] = [];
  /** How much of the way is left, and how long the longest one is. */
  let [left, far] = [still(1), 0];
  /** It reads from right to left. */
  let isMirrored = false;
  let under: HTMLElement | undefined;
  let stopClock: (() => void) | undefined;
  /** What had the keyboard. A browser takes it away from everything that nobody sees. */
  let focused: Element | null = null;
  /** Something between how it was and how it will be. */
  const onItsWay = (from: number, to: number): number => to + (from - to) * left.at;

  /** Everything of `root` that one sees within `frame`: of the card itself, or of a copy. With a `copy` of it, each one knows its twin there. */
  function thingsIn(root: HTMLElement, frame: Element, copy?: HTMLElement): Thing[] {
    const [corner, card, list, { width, direction }] = [all.getBoundingClientRect(), frame.getBoundingClientRect(), root.querySelector<HTMLElement>(SCROLLS), getComputedStyle(all)];
    isMirrored = direction === 'rtl';
    // While somebody presses on the card it is a little smaller, and so is everything in it.
    const large = corner.width / parseFloat(width) || 1;
    // What lies at the edge of a list that scrolls is only half there, and stays in the copy.
    const scrolls = list?.getBoundingClientRect();
    const fades = (edge: string): number => Number(list!.style.getPropertyValue(edge)) * FADES * large;
    const [highest, lowest] = scrolls ? [scrolls.top + fades('--nk-ws-gone'), scrolls.bottom - fades('--nk-ws-more')] : [0, 0];
    // What glides is seen wherever it is, also when its row or its list is not there yet.
    const isGliding = (one: Element): boolean => glides.some(({ element }) => one.contains(element));
    const isInCard = ({ top, bottom }: DOMRect): boolean => top < card.bottom && bottom > card.top;
    const isInView = (one: Element, box = one.getBoundingClientRect()): boolean => isGliding(one) || (isInCard(box) && (!scrolls || !list!.contains(one) || (box.top < scrolls.bottom && box.bottom > scrolls.top)));
    const twins = copy && [...copy.querySelectorAll<Shown>('*')];
    const numbers = new Map(twins && [...root.querySelectorAll('*')].map((one, i) => [one, i]));
    return [...partsOf(root, isInView)].flatMap(([part, words]): Thing[] => {
      const element = part.matches(DRAWN) ? part : movesWith(part, root);
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(part);
      if (box.width <= 1 || box.height <= 1 || !isInCard(box) || !isInView(element, box) || style.visibility !== 'visible') return [];
      if (scrolls && list!.contains(part) && !isGliding(element) && (box.top < highest - 1 || box.bottom > lowest + 1)) return [];
      const thing = (key: string, x: number, y: number, size: number, more?: Pick<Thing, 'drawn' | 'cut'>): Thing[] => [
        {
          ...{ element, twin: twins?.[numbers.get(element)!], key, size, ...more },
          row: part.closest<HTMLElement>('[data-row]')?.dataset['row'] ?? '',
          x: (x - (isMirrored ? corner.right : corner.left)) / large,
          y: (y - corner.top) / large,
          origin: `${px((x - box.left) / large)} ${px((y - box.top) / large)}`,
          seen: glides.find((one) => one.element === element)?.seen ?? 1,
        },
      ];
      if (words) {
        const range = document.createRange();
        range.selectNodeContents(words);
        const line = range.getClientRects()[0] ?? box;
        const isCut = [part, element].some((one) => getComputedStyle(one).overflowX !== 'visible');
        return thing(`word ${words.data.trim()}`, isMirrored ? line.right : line.left, line.top + line.height / 2, parseFloat(style.fontSize), isCut ? { cut: box.width / large } : undefined);
      }
      if (part.matches(DRAWN)) return thing(`${part.classList[0]} ${part.getAttribute('aria-label') ?? ''}`, box.left, box.top, 1, { drawn: [box.width / large, box.height / large] });
      // One that turns has its middle always at the same place.
      return thing(`sign ${part.getAttribute('src') ?? part.innerHTML}`, box.left + box.width / 2, box.top + box.height / 2, parseFloat(style.width) || 1);
    });
  }

  function putBack({ element, before }: Gliding): void {
    for (const name of WRITTEN) element.style.removeProperty(name);
    for (const [name, value] of before) element.style.setProperty(name, value);
  }

  function draw(): void {
    for (const { element, seen } of layers) element.style.opacity = rises(seen).toFixed(3);
    for (const { element, from, x, y, size, drawn, cut, seen } of glides) {
      const { style } = element;
      style.translate = `${px((from.x - x) * left.at)} ${px((from.y - y) * left.at)}`;
      style.opacity = seen === 1 ? '' : rises(seen).toFixed(3);
      if (from.size !== size) style.scale = onItsWay(from.size / size, 1).toFixed(4);
      if (drawn && from.drawn) {
        const [wide, high] = [onItsWay(from.drawn[0], drawn[0]), onItsWay(from.drawn[1], drawn[1])];
        // Its place in the card stays as large as it will be, so nobody beside it moves.
        Object.assign(style, { width: px(wide), height: px(high), marginRight: px(drawn[0] - wide), marginBottom: px(drawn[1] - high) });
      }
      if (cut && from.cut && from.cut < cut) {
        const gone = px(cut - onItsWay(from.cut, cut));
        style.clipPath = isMirrored ? `inset(-9px -9px -9px ${gone})` : `inset(-9px ${gone} -9px -9px)`;
      }
    }
  }

  /** For a thousandth of a second. */
  function step(): boolean {
    pull(left, 0, RUNS_ALONG);
    for (const one of [...layers.filter(({ comes }) => comes), ...glides]) {
      if (one.waits > 0) one.waits--;
      else one.seen = Math.min(1, one.seen + 1 / COMES);
    }
    for (const one of layers) if (!one.comes) one.seen = Math.max(0, one.seen - 1 / GOES);
    return isStill(left, 0, far) && layers.every(({ comes, seen }) => seen === (comes ? 1 : 0));
  }

  function stop(): void {
    stopClock?.();
    for (const one of glides) putBack(one);
    under?.remove();
    all.style.removeProperty('visibility');
    all.parentElement?.removeAttribute('data-glides');
    if (focused?.isConnected && focusIsLost()) (focused as HTMLElement).focus({ preventScroll: true });
    [layers, glides, under, stopClock, focused] = [[], [], undefined, undefined, null];
  }

  return {
    look() {
      if (wantsLessMotion() || !all.offsetWidth) return void stop();
      const scrolled = all.querySelector(SCROLLS)?.scrollTop ?? 0;
      const coming = layers.find(({ comes }) => comes);
      // What was new a moment ago is only half there, and can go on from that.
      const card = all.parentElement!;
      if (coming) return { things: [...thingsIn(all, card), ...thingsIn(coming.element, card).map((one) => ({ ...one, twin: one.element, seen: coming.seen }))], scrolled };
      const copy = copyOf(all);
      return { things: thingsIn(all, card, copy), copy, scrolled };
    },
    play(was, name, before) {
      const card = all.parentElement!;
      for (const one of glides) putBack(one);
      all.style.removeProperty('visibility');
      card.setAttribute('data-glides', '');
      if (!under) {
        under = Object.assign(document.createElement('div'), { className: 'nk-wdg__was', inert: true });
        under.setAttribute('aria-hidden', 'true');
        card.append(under);
      }
      const back = layers.find((one) => one.name === name);
      back?.element.remove();
      layers = layers.filter((one) => one !== back).map((one) => ({ ...one, comes: false }));
      if (was.copy) {
        under.append(was.copy);
        was.copy.querySelector(SCROLLS)?.scrollTo({ top: was.scrolled, behavior: 'instant' });
        layers.push({ element: was.copy, name: before, comes: false, waits: 0, seen: 1 });
      }
      const copy = copyOf(all);
      under.append(copy);
      // It is as large already as the card will be.
      const [now, starts] = [thingsIn(all, all, copy), { waits: back ? 0 : WAITS, seen: back?.seen ?? 0 }];
      layers.push({ element: copy, name, comes: true, ...starts });

      const pairs = pairsOf(now, was.things);
      glides = now.flatMap((one) => {
        const [from, { style }] = [pairs.get(one), one.element];
        if (!from && !one.element.matches(RISES)) return [];
        for (const twin of [one.twin, from?.twin]) if (twin) twin.style.visibility = 'hidden';
        return [{ ...one, from: from ?? one, waits: 0, seen: from?.seen ?? 0, ...(!from && starts), before: WRITTEN.flatMap((its) => (style.getPropertyValue(its) ? [[its, style.getPropertyValue(its)] as const] : [])) }];
      });
      all.style.visibility = 'hidden';
      for (const { element, origin, drawn } of glides) {
        Object.assign(element.style, { visibility: 'visible', transformOrigin: origin }, drawn && { flex: 'none', minHeight: '0', maxHeight: 'none' });
        if (drawn) element.style.setProperty(ENDS, `${drawn[0]}`);
      }
      const has = document.activeElement;
      if (has && all.contains(has) && getComputedStyle(has).visibility === 'hidden') focused = has;
      left = still(1);
      far = Math.max(1, ...glides.map(({ from, x, y, drawn }) => Math.max(Math.hypot(from.x - x, from.y - y), ...(drawn && from.drawn ? drawn.map((one, i) => Math.abs(one - from.drawn![i]!)) : []))));
      stopClock ??= play(step, draw, stop);
      draw();
    },
    stop,
  };
}
