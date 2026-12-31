/** edgeScroll.ts: a page that scrolls for as long as somebody holds something at its upper or lower edge. The closer to the edge, the faster. */
import { wantsLessMotion } from './spring.js';
import { scrollerOf, viewOf } from './unfolds.js';

/** So close to an edge it begins. */
const ZONE = 72;
/** So fast it is at the edge itself, in pixels for each second. */
const FASTEST = 1000;

/** What somebody sees of it. Whatever the app has lying above its edges, such as a line with buttons, it says with `scroll-padding`. */
function seenOf(scroller: Element): { top: number; bottom: number } {
  const { top, bottom } = viewOf(scroller);
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(scroller);
  return { top: Math.max(0, top) + (parseFloat(scrollPaddingTop) || 0), bottom: Math.min(window.innerHeight, bottom) - (parseFloat(scrollPaddingBottom) || 0) };
}

export interface EdgeScroll {
  /** Whatever somebody holds is there now, from the upper edge of the window. */
  at: (y: number) => void;
  stop: () => void;
}

/** For the page around `inside`. It calls `onScroll` after every bit that it has scrolled. */
export function edgeScroll(inside: Element, onScroll: () => void): EdgeScroll {
  const scroller = scrollerOf(inside);
  let [speed, left, before, frame] = [0, 0, 0, 0];
  const next = (now: number): void => {
    left += (speed * Math.min(64, now - before)) / 1000;
    before = now;
    // Some browsers only scroll by whole pixels.
    const [by, was] = [Math.trunc(left), scroller.scrollTop];
    left -= by;
    if (by !== 0) scroller.scrollBy({ top: by, behavior: 'instant' });
    if (scroller.scrollTop !== was) onScroll();
    frame = requestAnimationFrame(next);
  };
  const stop = (): void => {
    cancelAnimationFrame(frame);
    frame = speed = left = 0;
  };
  return {
    at(y) {
      const { top, bottom } = seenOf(scroller);
      const into = (far: number): number => Math.min(1, Math.max(0, (ZONE - far) / ZONE)) ** 2;
      speed = FASTEST * (into(bottom - y) - into(y - top));
      if (speed === 0) return stop();
      if (frame !== 0) return;
      before = performance.now();
      frame = requestAnimationFrame(next);
    },
    stop,
  };
}

/** Free around what comes into view. */
const AROUND = 16;

/** Scrolls until what is from `top` to `bottom` in the window can be seen, and no farther. */
export function comeIntoView(inside: Element, top: number, bottom: number): void {
  const scroller = scrollerOf(inside);
  const seen = seenOf(scroller);
  const [above, below] = [top - AROUND - seen.top, bottom + AROUND - seen.bottom];
  const by = above < 0 ? above : Math.min(above, Math.max(0, below));
  if (by !== 0) scroller.scrollBy({ top: by, behavior: wantsLessMotion() ? 'instant' : 'smooth' });
}
