/**
 * useSessionRow.ts: what a row of sessions knows about itself when there are more than have room. It says where the row fades, at which edge the open
 * one is held, and who waits for an answer out of view. It measures when something in the row changes. While somebody scrolls, it only reads how far, and
 * where the open one stands.
 */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { Kept } from '../kept.js';
import { hasRing } from '../opening.js';
import { comesInto, heldAt, heldWide, outOfView, wideOf, type RowEnd, type RowPiece } from '../sessionRow.js';
import type { NockerlSession } from '../sessions.js';

/** So far the row fades where it goes on, and so far when a hand stands there, so that nobody misses a session below it. */
const FADES = 30;
const FADES_AT_HAND = 64;
/** So much of a chip has to be in view that one sees the hand in it. */
const SEES_HAND = 28;
/** How narrow the open one can get at an edge. */
export const LEAST_HELD = 72;

function clearHeld(el: HTMLElement): void {
  delete el.dataset.held;
  el.style.width = '';
  el.style.removeProperty('--nk-scb-open-wide');
  el.style.removeProperty('--nk-scb-trim-start');
  el.style.removeProperty('--nk-scb-trim-end');
}

/** Somebody who waits out of view: his place in the row, and at which end of it that is. */
export interface Waits {
  at: number;
  end: RowEnd;
}

/** Snapshot of the session row's measured geometry for consumers like fork flight. */
export interface RowMetrics {
  places: readonly RowPiece[];
  start: number;
  end: number;
  gap: number;
  openIndex: number;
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
export function useSessionRow(
  box: RefObject<HTMLDivElement | null>,
  sessions: readonly Kept<NockerlSession>[],
  open: string | undefined,
  children: ReactNode,
  initialHoldP = 0,
) {
  const [waits, setWaits] = useState<Waits>();
  const room = useRef<Room & { gap: number; addW: number; openIndex: number }>({ places: [], long: 0, start: 0, end: 0, gap: 0, addW: 0, openIndex: -1 });
  const holdPRef = useRef(Math.min(1, Math.max(0, initialHoldP)));
  const lookRef = useRef<(() => void) | undefined>(undefined);
  const last = useRef<Element | undefined>(undefined);

  /** Updates how far the end button is held (0 = closed, 1 = open) and recalculates fades and held offsets. */
  const syncHold = useCallback((p: number): void => {
    holdPRef.current = Math.min(1, Math.max(0, p));
    lookRef.current?.();
  }, []);

  useLayoutEffect(() => {
    const outer = box.current!, inner = outer.firstElementChild!, around = outer.parentElement!;
    const its = Array.from(inner.children).findIndex((one) => one.classList.contains('nk-cchip--on'));
    const openEl = its >= 0 ? (inner.children[its] as HTMLElement | undefined) : undefined;
    const look = (): void => {
      const { places, long, gap, addW, start, end } = room.current, p = holdPRef.current;
      const seen = seenIn(outer, room.current), openOne = places[its];
      const endTake = addW > 0 ? (addW + gap) * p : 0;
      const view = endTake > 0 ? { from: seen.from, to: seen.to - endTake } : seen;
      const held = openOne && heldAt(openOne, view);
      const openWide = openOne ? heldWide(openOne, view, LEAST_HELD) : 0;
      if (openEl && openOne) {
        const full = wideOf(openOne);
        if (held && openWide < full) {
          openEl.dataset.held = held;
          openEl.style.width = `${full}px`;
          openEl.style.setProperty('--nk-scb-open-wide', `${openWide}px`);
          openEl.style.setProperty('--nk-scb-trim-start', held === 'end' ? `${full - openWide}px` : '0px');
          openEl.style.setProperty('--nk-scb-trim-end', held === 'start' ? `${full - openWide}px` : '0px');
        } else if (openEl.dataset.held !== undefined) {
          clearHeld(openEl);
        }
      }
      const out = sessions.flatMap(({ item: { state }, gone }, at): Waits[] => {
        // A pill that nobody sees, like in a closed drawer, has no width, and then nobody is out of view.
        const side = state === 'asks' && !gone && at !== its && outer.clientWidth > 0 && outOfView(places[at]!, openOne, view, SEES_HAND, LEAST_HELD);
        return side ? [{ at, end: side }] : [];
      });
      // When somebody waits at both ends, the one further on counts, and of many the closest one.
      const next = out.find(({ end: side }) => side === 'end') ?? out.at(-1);
      const moreStart = Math.max(0, seen.from);
      const moreEnd = Math.max(0, long - seen.to);
      const goesOn = { start: moreStart >= 1, end: moreEnd >= 1 };
      const stickyEnd = -addW + (addW + end) * p;
      const addStuck = addW > 0 && p > 0 && stickyEnd > seen.to + end - long;
      let heldStart = held === 'start' ? start + openWide : 0;
      let heldEnd = !goesOn.end
        ? 0
        : held === 'end'
          ? end + endTake + openWide
          : addStuck
            ? (end + addW) * p
            : 0;
      let fadesStart = !goesOn.start ? 0 : next?.end === 'start' ? FADES_AT_HAND : Math.min(FADES, moreStart);
      let fadesEnd = !goesOn.end ? 0 : next?.end === 'end' ? FADES_AT_HAND : Math.min(FADES, moreEnd);

      // The open session never fades. When it stands where a fade would be, the fade ends at its edge.
      if (openEl && outer.clientWidth > 0) {
        const or = outer.getBoundingClientRect();
        const cr = (openEl.querySelector('.nk-cchip__body') ?? openEl).getBoundingClientRect();
        if (or.width > 0 && cr.width > 0) {
          const rtl = getComputedStyle(outer).direction === 'rtl';
          const openStartEdge = rtl ? or.right - cr.right : cr.left - or.left;
          const openEndEdge = rtl ? cr.left - or.left : or.right - cr.right;
          if (goesOn.start && fadesStart > 0) {
            if (held === 'start') heldStart = Math.max(heldStart, openStartEdge + cr.width);
            else if (openStartEdge < heldStart + fadesStart && openStartEdge + cr.width > heldStart) fadesStart = Math.max(0, openStartEdge - heldStart);
          }
          if (goesOn.end && fadesEnd > 0) {
            if (held === 'end') heldEnd = Math.max(heldEnd, openEndEdge + cr.width);
            else if (openEndEdge < heldEnd + fadesEnd && openEndEdge + cr.width > heldEnd) fadesEnd = Math.max(0, openEndEdge - heldEnd);
          }
        }
      }

      around.style.setProperty('--nk-scb-held-start', `${heldStart}px`);
      around.style.setProperty('--nk-scb-held-end', `${heldEnd}px`);
      around.style.setProperty('--nk-scb-fades-start', `${fadesStart}px`);
      around.style.setProperty('--nk-scb-fades-end', `${fadesEnd}px`);
      setWaits((now) => (now?.at === next?.at && now?.end === next?.end ? now : next));
    };
    lookRef.current = look;
    const measure = (): void => {
      if (openEl?.dataset.held !== undefined) clearHeld(openEl);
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
      const lastChild = inner.lastElementChild;
      const addW = lastChild?.matches('.nk-scb__add, .nk-scb__add-wrap') ? lastChild.getBoundingClientRect().width || 40 : 0;
      room.current = { places, long: from - gap, start: numberOf(style.paddingInlineStart), end: numberOf(style.paddingInlineEnd), gap, addW, openIndex: its };
      look();
    };
    measure();
    // Whoever gets opened comes into view by itself. The first one is there at once.
    const now = inner.children[its];
    if (now && now !== last.current) {
      const seen = seenIn(outer, room.current);
      const endTake = room.current.addW > 0 ? (room.current.addW + room.current.gap) * holdPRef.current : 0;
      const view = endTake > 0 ? { from: seen.from, to: seen.to - endTake } : seen;
      goTo(outer, comesInto(room.current.places[its]!, view, FADES), !last.current);
      // As long as it still grows, the row is not as long yet as it has to be for that.
      if (!(now as HTMLElement).style.marginInlineEnd) last.current = now;
    }
    // The browser takes the keyboard to whoever is in the row, and does not know that the open one can stand in front of him.
    const onFocus = ({ target }: Event): void => {
      const at = Array.from(inner.children).indexOf(target as Element);
      if (at < 0 || at === its || !hasRing(target as Element)) return;
      requestAnimationFrame(() => {
        const { places, gap, addW } = room.current, seen = seenIn(outer, room.current), openOne = places[its];
        const endTake = addW > 0 ? (addW + gap) * holdPRef.current : 0;
        const view = endTake > 0 ? { from: seen.from, to: seen.to - endTake } : seen;
        const held = openOne && heldAt(openOne, view), takes = held ? heldWide(openOne, view, LEAST_HELD) : 0, first = held === 'start' ? takes : 0;
        const free = { from: view.from + first, to: view.to - takes + first };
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
      if (openEl?.dataset.held !== undefined) clearHeld(openEl);
      lookRef.current = undefined;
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

  /** Brings a session at `at` into view without stealing focus. */
  const bringsIntoView = (at: number, atOnce = false): void => {
    const outer = box.current;
    const place = room.current.places[at];
    if (!outer || !place) return;
    const { places, gap, addW } = room.current;
    const inner = outer.firstElementChild!;
    const its = Array.from(inner.children).findIndex((one) => one.classList.contains('nk-cchip--on'));
    const seen = seenIn(outer, room.current);
    const endTake = addW > 0 ? (addW + gap) * holdPRef.current : 0;
    const view = endTake > 0 ? { from: seen.from, to: seen.to - endTake } : seen;
    const openOne = places[its];
    const held = openOne && at !== its ? heldAt(openOne, view) : undefined;
    const takes = held ? heldWide(openOne!, view, LEAST_HELD) : 0;
    const first = held === 'start' ? takes : 0;
    const free = { from: view.from + first, to: view.to - takes + first };
    goTo(outer, Math.max(0, comesInto(place, free, FADES) - first), atOnce);
  };

  /** Returns the latest measured row geometry (places, padding, gap, and open chip index). */
  const rowMetrics = useCallback((): RowMetrics => {
    const { places, start, end, gap, openIndex } = room.current;
    return { places, start, end, gap, openIndex };
  }, []);

  return { waits, bringsToMiddle, bringsIntoView, syncHold, rowMetrics };
}
