/**
 * held.ts: what somebody has just pressed stays below his finger, while something above it folds up and something below it unfolds.
 */
import { useState, type RefObject } from 'react';
import { scrollerOf } from './unfolds.js';

export interface Held {
  /** Somebody has pressed this. */
  touch: (one: HTMLElement) => void;
  /** Nobody has pressed this, and it has to be in view. So it goes on to the upper edge while something unfolds, until somebody scrolls or presses something. */
  lead: (one: HTMLElement) => void;
  /** It calls what draws a movement, and holds that one in its place. */
  around: (draw: () => void) => void;
}

/** `scroller` is for a part with rows of its own that scroll, and that one can move as a whole. Without it, the page scrolls, or whatever is around the part. */
export function useHeld(scroller?: RefObject<HTMLElement | null>): Held {
  const [held] = useState((): Held => {
    let touched: { one: HTMLElement; off: number; isLed?: boolean | undefined } | undefined;
    const topOf = (one: HTMLElement): number => one.getBoundingClientRect().top - (scroller?.current!.getBoundingClientRect().top ?? 0);
    const listOf = (one: HTMLElement): Element => scroller?.current ?? scrollerOf(one);
    const letGo = (): void => void (touched && (touched.isLed = false));
    return {
      touch: (one) => void (touched = { one, off: 0 }),
      lead: (one) => {
        touched = { one, off: 0, isLed: true };
        for (const what of ['wheel', 'pointerdown', 'keydown']) listOf(one).addEventListener(what, letGo, { once: true, passive: true });
      },
      around: (draw) => {
        if (!touched?.one.isConnected) return draw();
        const { one, off, isLed } = touched;
        const place = isLed ? 0 : topOf(one) - off;
        draw();
        const by = topOf(one) - place;
        if (Math.abs(by) > 0.01) listOf(one).scrollBy({ top: by, behavior: 'instant' });
        // A browser scrolls whole pixels only, and the next picture makes up for the rest.
        const rest = topOf(one) - place;
        touched.off = Math.abs(rest) < 1 ? rest : 0;
      },
    };
  });
  return held;
}
