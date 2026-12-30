import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from './spring.js';

/** It is there after a quarter of a second, about as fast as the arrow turns, and never goes too far. */
export const UNFOLDS: Spring = { stiffness: 600, damping: 1 };

interface Folds<T> {
  /** Whether there is anything to open at all. When there is not, it is gone at once: a window got wider, and nobody has clicked. */
  can?: boolean | undefined;
  /** How high it is while it is closed, for a text of which one sees the first lines. Without it, there is nothing then. */
  closed?: ((box: T) => number) | undefined;
  /** A name for what is in it, when that can become something else, like rows that had to load first. It goes on from how high it was. */
  holds?: string | undefined;
  /**
   * The button at the end of it. When it closes and its beginning is out of view, the page scrolls along. So the button stays below the mouse, or
   * goes down just as far as the beginning needs, and nobody ends up somewhere far below it.
   */
  button?: ((box: T) => Element | null) | undefined;
  /** For whatever moves along with it: how far it is open in this picture, from 0 to 1, and nothing when it has come to rest. */
  along?: ((box: T, at: number | undefined) => void) | undefined;
  /** It calls this with what it draws, for each picture. So somebody who knows more of the page can hold something in its place meanwhile. */
  around?: ((draw: () => void) => void) | undefined;
}

export interface Unfolding<T extends HTMLElement> {
  /** All of it exists, from the click that opens it until it has closed again. */
  there: boolean;
  /** What gets higher and lower. At rest it has no height of its own, so it can still grow. */
  box: RefObject<T | null>;
}

/** Free above the beginning when it comes back into view. */
const ABOVE = 16;

function atRest(box: HTMLElement | null): void {
  box?.style.removeProperty('height');
  box?.style.removeProperty('overflow');
}

/** What scrolls when something in it gets lower. */
export function scrollerOf(element: Element): Element {
  for (let at = element.parentElement; at; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight) return at;
  return document.scrollingElement ?? document.documentElement;
}

/** From where to where one sees what is in it. */
export function viewOf(scroller: Element): { top: number; bottom: number } {
  return scroller === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
}

/** Whether somebody has scrolled into a list. A pixel or two may lie above the window from the beginning, like the place of a line. */
export const isInto = (list: Element): boolean => list.getBoundingClientRect().top < viewOf(scrollerOf(list)).top - 2;

/**
 * For a button that opens something below itself. It unfolds from there and folds up again, and whoever changes his mind in between sees it turn
 * around. Open from the beginning, it is simply there.
 */
export function useUnfolds<T extends HTMLElement>(open: boolean, { can = true, closed = () => 0, holds, button, along, around = (draw) => draw() }: Folds<T> = {}): Unfolding<T> {
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);
  const box = useRef<T>(null);
  const moving = useRef<Moving>({ at: open ? 1 : 0, speed: 0 });
  const stop = useRef<(() => void) | undefined>(undefined);
  const was = useRef({ open, can, holds });
  /** How high all of it was the last time that somebody looked. */
  const high = useRef(0);

  useLayoutEffect(() => {
    const before = was.current;
    const one = box.current;
    was.current = { open, can, holds };
    if (before.open === open && (!open || before.holds === holds)) {
      if (one && holds !== undefined) high.current = one.offsetHeight;
      return;
    }
    stop.current?.();
    const to = open ? 1 : 0;
    const end = (): void => {
      moving.current = { at: to, speed: 0 };
      // React takes the rest away a moment later. Without its height, all of it would be there until then.
      if (!open) return setThere(false);
      atRest(one);
      if (one) along?.(one, undefined);
    };
    if (!one || !can || !before.can) return end();

    const topOf = (element: Element): number => element.getBoundingClientRect().top;
    const scroller = !open && button ? scrollerOf(one) : undefined;
    const view = scroller ? Math.max(0, topOf(scroller)) : 0;
    const last = topOf(one) < view ? (button?.(one) ?? null) : null;
    const place = last ? topOf(last) : 0;
    let way = 0;
    if (before.open && open) {
      // Something else is in it now, so what one sees is another part of the whole way.
      one.style.removeProperty('height');
      const part = (high.current - closed(one)) / (one.offsetHeight - closed(one)) || 0;
      moving.current = { at: moving.current.at * part, speed: moving.current.speed * part };
    }
    const draw = (): void => {
      one.style.removeProperty('height');
      const { at } = moving.current;
      along?.(one, at);
      const least = closed(one);
      high.current = one.offsetHeight;
      way = high.current - least;
      one.style.height = `${least + way * at}px`;
      one.style.overflow = 'clip';
      if (!last || !scroller) return;
      const room = view + ABOVE + topOf(last) - topOf(one.parentElement!) - way * at;
      scroller.scrollBy({ top: topOf(last) - place - Math.max(0, room - place) * (1 - at), behavior: 'instant' });
    };
    // React has put all of it there already. This is how it was before, so whoever holds something in its place begins from there.
    draw();
    const atOnce = wantsLessMotion();
    if (atOnce) {
      moving.current = { at: to, speed: 0 };
      around(draw);
    }
    if (atOnce || !(way > 0)) return end(); // nothing to see, for example in a tab that is hidden
    const step = (): boolean => {
      pull(moving.current, to, UNFOLDS);
      return isStill(moving.current, to, way);
    };
    stop.current = play(step, () => around(draw), end);
    // Only when it opens or closes. Everything else it reads from the page.
  }, [open, can, holds]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (there) return;
    atRest(box.current);
    if (box.current) along?.(box.current, undefined);
  }, [there]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stop.current?.(), []);

  return { there: there || open, box };
}

/** How high a text is with so many of its lines. The box around it can have a space of its own above them and below. */
export function linesHigh(box: HTMLElement, most: number, text: Element = box): number {
  const line = parseFloat(getComputedStyle(text).lineHeight);
  return box.offsetHeight - (text as HTMLElement).offsetHeight + most * line;
}

/** Where so many lines of a text end, also when it has paragraphs, lists and code in it. Nothing, when it does not have more of them. */
export function endOfLine(text: HTMLElement, most: number): number | undefined {
  const all = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let [lines, end, next] = [0, 0, -Infinity];
  for (let one = all.nextNode(); one; one = all.nextNode()) {
    range.selectNodeContents(one);
    for (const { top, bottom, width, height } of range.getClientRects()) {
      // Something else in the same line begins above the middle of it.
      if (width === 0 || (top + bottom) / 2 < next) continue;
      if (++lines > most) return end;
      next = bottom;
      end = bottom + Math.max(0, (parseFloat(getComputedStyle(one.parentElement!).lineHeight) || height) - height) / 2 - text.getBoundingClientRect().top;
    }
  }
  return undefined;
}
