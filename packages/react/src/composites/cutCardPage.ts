/** cutCardPage.ts: the page around a NockerlCutCard, which goes along with a part that opens. */
import { CUT_GOES, still } from '../cutCardMotion.js';
import { wayIntoView } from '../edgeScroll.js';
import { isStill, pull } from '../spring.js';
import { scrollerOf } from '../unfolds.js';
import type { CutCardTargets } from './cutCardLayout.js';

/**
 * To measure, everything gets its final size for a moment. A page that is shorter then scrolls up by
 * itself, so this remembers where it was, and `back` puts it there as soon as the sizes of now are back.
 */
export function placeOf(box: HTMLElement): { back: () => void } {
  const scroller = scrollerOf(box);
  const { scrollTop } = scroller;
  return {
    back: () => {
      if (scroller.scrollTop !== scrollTop) scroller.scrollTop = scrollTop;
    },
  };
}

export interface PageGoal {
  scroller: Element;
  to: number;
}

/** Where the page has to be at the end, so that the open part is in view. Asked while everything has its final size. */
export function goalOf(box: HTMLElement, { openIdx, openTop, openBottom }: CutCardTargets, isBeside: boolean): PageGoal | undefined {
  if (openIdx < 0 || isBeside) return undefined;
  const scroller = scrollerOf(box);
  return { scroller, to: scroller.scrollTop + wayIntoView(scroller, openTop, openBottom) };
}

export interface PageWay {
  /** Another place to go to, also in the middle of it. */
  goesTo: (goal: PageGoal | undefined) => void;
  /** One thousandth of a second further. Returns whether nobody can see it move any more. */
  step: () => boolean;
  /** Whoever scrolls in the middle of it has the page from then on. A page that gets shorter goes up by itself. */
  draw: () => void;
  /** The card has its last size, so the page can be where it belongs. */
  end: () => void;
}

export function pageWay(): PageWay {
  let scroller: Element | undefined;
  let page = still(0);
  let to: number | undefined;
  let seen = 0;
  let isTakenOver = false;
  const scrollsTo = (top: number): void => scroller?.scrollTo({ top, behavior: 'instant' });
  return {
    goesTo(goal) {
      if (!goal || isTakenOver) return;
      // As long as everything fits, nothing around the card scrolls. Then it can be another one a moment later.
      if (goal.scroller !== scroller) [scroller, seen, to] = [goal.scroller, goal.scroller.scrollTop, undefined];
      if (to === undefined) {
        if (Math.abs(goal.to - scroller.scrollTop) <= 0.5) return;
        page = still(scroller.scrollTop);
      }
      ({ to } = goal);
    },
    step() {
      if (to === undefined) return true;
      pull(page, to, CUT_GOES);
      return isStill(page, to, 1);
    },
    draw() {
      if (!scroller) return;
      const isAtEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1.5;
      if (Math.abs(scroller.scrollTop - seen) > 1.5 && !isAtEnd) [isTakenOver, to] = [true, undefined];
      if (to !== undefined) scrollsTo(page.at);
      seen = scroller.scrollTop;
    },
    end() {
      if (to !== undefined) scrollsTo(to);
    },
  };
}
