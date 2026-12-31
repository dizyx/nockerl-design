/**
 * useSessionRow.ts: what a row of sessions knows about itself when there are more than have room. It says where the row fades, at which edge the open
 * one is held, and who waits for an answer out of view. It measures when something in the row changes, and while somebody scrolls it only reads how far.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { Kept } from '../kept.js';
import { hasRing } from '../opening.js';
import { comesInto, heldAt, outOfView, wideOf, type RowEnd, type RowPiece } from '../sessionRow.js';
import type { NockerlSession } from '../sessions.js';

/** So far the row fades where it goes on, and so far when a hand stands there, so that nobody misses a session below it. */
const FADES = 30;
const FADES_AT_HAND = 64;
/** So much of a chip has to be in view that one sees the hand in it. */
const SEES_HAND = 28;

/** Somebody who waits out of view: his place in the row, and at which end of it that is. */
export interface Waits {
  at: number;
  end: RowEnd;
}

/** Where each session stands when there is room for all of them, how long all of it is, and how much is free in front of the first one and behind the last one. */
interface Room {
  places: RowPiece[];
  long: number;
  start: number;
  end: number;
}
const numberOf = (length: string): number => parseFloat(length) || 0;
/** What one sees of the row right now. From right to left, the browser counts below zero. */
const seenIn = (box: HTMLElement, { start, end }: Room): RowPiece => {
  const from = Math.abs(box.scrollLeft);
  return { from, to: from + box.clientWidth - start - end };
};

/** The style sheet says whether it glides there. */
function goTo(box: HTMLElement, to: number, atOnce = false): void {
  const way = getComputedStyle(box).direction === 'rtl' ? -1 : 1;
  box.scrollTo({ left: way * to, behavior: atOnce ? 'instant' : 'auto' });
}

/** `box` scrolls, and its only child is the row with the chips. The ones of `sessions` come first in it. */
export function useSessionRow(box: RefObject<HTMLDivElement | null>, sessions: readonly Kept<NockerlSession>[], open: string | undefined, children: ReactNode) {
  const [waits, setWaits] = useState<Waits>();
  const room = useRef<Room>({ places: [], long: 0, start: 0, end: 0 });
  const last = useRef<Element | undefined>(undefined);

  useLayoutEffect(() => {
    const outer = box.current!, inner = outer.firstElementChild!, around = outer.parentElement!;
    const its = Array.from(inner.children).findIndex((one) => one.classList.contains('nk-cchip--on'));
    const look = (): void => {
      const { places, long } = room.current, seen = seenIn(outer, room.current), openOne = places[its];
      const held = openOne && heldAt(openOne, seen);
      const out = sessions.flatMap(({ item: { state }, gone }, at): Waits[] => {
        // A pill that nobody sees, like in a closed drawer, has no width, and then nobody is out of view.
        const end = state === 'asks' && !gone && at !== its && outer.clientWidth > 0 && outOfView(places[at]!, openOne, seen, SEES_HAND);
        return end ? [{ at, end }] : [];
      });
      // When somebody waits at both ends, the one further on counts, and of many the closest one.
      const next = out.find(({ end }) => end === 'end') ?? out.at(-1);
      const goesOn = { start: seen.from >= 1, end: long - seen.to >= 1 };
      for (const end of ['start', 'end'] as const) {
        around.style.setProperty(`--nk-scb-held-${end}`, `${held === end ? room.current[end] + wideOf(openOne!) : 0}px`);
        around.style.setProperty(`--nk-scb-fades-${end}`, `${!goesOn[end] ? 0 : next?.end === end ? FADES_AT_HAND : FADES}px`);
      }
      setWaits((now) => (now?.at === next?.at && now?.end === next?.end ? now : next));
    };
    const measure = (): void => {
      const style = getComputedStyle(inner), gap = numberOf(style.columnGap);
      let from = 0;
      // The browser holds the open one at an edge, so where it is says nothing about its place. The widths of all of them do.
      const places = Array.from(inner.children, (one) => {
        // One that comes or goes has less room than it is wide.
        const to = from + one.getBoundingClientRect().width + numberOf(getComputedStyle(one).marginInlineEnd);
        const piece = { from, to: Math.max(from, to) };
        from = to + gap;
        return piece;
      });
      room.current = { places, long: from - gap, start: numberOf(style.paddingInlineStart), end: numberOf(style.paddingInlineEnd) };
      look();
    };
    measure();
    // Whoever gets opened comes into view by itself. The first one is there at once.
    const now = inner.children[its];
    if (now && now !== last.current) {
      goTo(outer, comesInto(room.current.places[its]!, seenIn(outer, room.current), FADES), !last.current);
      // As long as it still grows, the row is not as long yet as it has to be for that.
      if (!(now as HTMLElement).style.marginInlineEnd) last.current = now;
    }
    // The browser takes the keyboard to whoever is in the row, and does not know that the open one can stand in front of him.
    const onFocus = ({ target }: Event): void => {
      const at = Array.from(inner.children).indexOf(target as Element);
      if (at < 0 || at === its || !hasRing(target as Element)) return;
      requestAnimationFrame(() => {
        const { places } = room.current, seen = seenIn(outer, room.current), openOne = places[its];
        const held = openOne && heldAt(openOne, seen), takes = held ? wideOf(openOne) : 0, first = held === 'start' ? takes : 0;
        const free = { from: seen.from + first, to: seen.to - takes + first };
        goTo(outer, comesInto(places[at]!, free, FADES) - first);
      });
    };
    inner.addEventListener('focusin', onFocus);
    outer.addEventListener('scroll', look, { passive: true });
    // Hidden with everything around it, nobody in it has a place, and it comes back as it was.
    const sizes = new ResizeObserver(() => outer.clientWidth > 0 && measure());
    sizes.observe(outer);
    sizes.observe(inner);
    return () => {
      inner.removeEventListener('focusin', onFocus);
      outer.removeEventListener('scroll', look);
      sizes.disconnect();
    };
  }, [box, sessions, open, children]);

  /** Brings one of them to the middle, and the keyboard goes along. */
  const bringsToMiddle = (at: number): void => {
    const outer = box.current!, place = room.current.places[at]!;
    goTo(outer, Math.max(0, (place.from + place.to - wideOf(seenIn(outer, room.current))) / 2));
    (outer.firstElementChild!.children[at] as HTMLElement).focus({ preventScroll: true });
  };
  return { waits, bringsToMiddle };
}
