/**
 * useFilterPage.ts: the page that a filter stands in. The filter is the last thing in it and finds all of the rest by itself: what scrolls there, how large
 * that is, and where its middle is. Scrolling down lets the pill fall off the page, and scrolling up brings it back.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { NockerlFilterValue } from '../filter.js';
import type { FilterMovement } from '../filterMovement.js';
import { pagePlaces, pillFalls } from '../filterPage.js';
import { keyboardOver } from '../keyboard.js';
import { RUNS_ALONG, still } from '../navPulled.js';
import { hasRing } from '../opening.js';
import { hearHand } from '../pageHand.js';
import { isStill, play, pull, wantsLessMotion } from '../spring.js';

/** How much of the page one sees, less a keyboard on the screen. */
export interface FilterRoom {
  wide: number;
  high: number;
  /** Somebody has a mouse, and with that nearly always a keyboard. */
  hasMouse: boolean;
}

export interface FilterPageOptions {
  /** What stands in the page, and what is as large as the page and lies above it. */
  root: RefObject<HTMLElement | null>;
  stage: RefObject<HTMLElement | null>;
  button: RefObject<HTMLElement | null>;
  movement: RefObject<FilterMovement | undefined>;
  /** Wants to know whenever something in the page has another size or another place. */
  placed: RefObject<(() => void) | undefined>;
  isOpen: boolean;
  value: NockerlFilterValue;
  tried: NockerlFilterValue | undefined;
}

/** What scrolls around it, also as long as there is nothing to scroll yet. */
export function pageAround(own: Element): Element {
  for (let at = own.parentElement; at && at !== document.body; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  return document.scrollingElement ?? document.documentElement;
}

/** What one sees of the page, without its scrollbar. */
function viewOf(page: Element): { left: number; bottom: number; wide: number; high: number } {
  const [wide, high] = [page.clientWidth, page.clientHeight];
  if (page === document.scrollingElement || page === document.documentElement) return { left: 0, bottom: high, wide, high };
  const { left, top } = page.getBoundingClientRect();
  return { left: left + page.clientLeft, bottom: top + page.clientTop + high, wide, high };
}

const takesRoom = (one: Element): boolean => (one as HTMLElement).offsetHeight > 0 && !/absolute|fixed/.test(getComputedStyle(one).position);

/** What the boxes around it still have below it, like their paddings. It goes over that, and ends where the page does. */
function below(own: Element, page: Element): number {
  let all = 0;
  for (let at = own; at !== page && at.parentElement; at = at.parentElement) {
    for (let next = at.nextElementSibling; next; next = next.nextElementSibling) if (takesRoom(next)) return all;
    const { paddingBottom, borderBottomWidth, marginBottom } = getComputedStyle(at.parentElement);
    all += parseFloat(paddingBottom) || 0;
    if (at.parentElement !== page) all += (parseFloat(borderBottomWidth) || 0) + Math.max(0, parseFloat(marginBottom) || 0);
  }
  return all;
}

export function useFilterPage({ root, stage, button, movement, placed, isOpen, value, tried }: FilterPageOptions): FilterRoom | undefined {
  const [room, setRoom] = useState<FilterRoom>();
  const page = useRef<Element>(undefined);
  const isOpenNow = useRef(isOpen);
  useLayoutEffect(() => {
    isOpenNow.current = isOpen;
  });

  const place = useCallback((): void => {
    const [own, its] = [root.current!, stage.current!];
    page.current ??= pageAround(own);
    // An app can hide its page for a moment. Then it has no size, and the filter comes back as it was.
    if (own.getClientRects().length === 0) return;
    const view = viewOf(page.current);
    own.style.marginBottom = `${-below(own, page.current)}px`;
    // What the app keeps free there for the pill is not meant for the pill itself.
    own.style.setProperty('--nk-fp-kept', `${parseFloat(getComputedStyle(page.current).scrollPaddingBottom) || 0}px`);
    const { left, bottom } = own.getBoundingClientRect();
    const lift = isOpenNow.current ? keyboardOver(view.bottom) : 0;
    // On a page that is not full, it stands at its lower edge all the same.
    const free = Math.floor(Math.max(0, view.bottom - bottom));
    Object.assign(its.style, { left: `${view.left - left}px`, bottom: `${lift - free}px`, width: `${view.wide}px`, height: `${view.high - lift}px` });
    const next: FilterRoom = { wide: view.wide, high: view.high - lift, hasMouse: !window.matchMedia?.('(hover: none)').matches };
    setRoom((old) => (old && old.wide === next.wide && old.high === next.high && old.hasMouse === next.hasMouse ? old : next));
    placed.current?.();
  }, [root, stage, placed]);

  // A keyboard on the screen comes and goes, and the filter only gives way to it while it is open. And on a wide page the filter itself is a little higher, so its
  // place has to be found once more as soon as it knows that.
  useLayoutEffect(place, [place, isOpen, room]);
  // It ends together with the filter: an effect that ends a moment later would still hear that it has gone.
  useLayoutEffect(() => {
    const seen = window.visualViewport;
    window.addEventListener('resize', place);
    for (const what of ['resize', 'scroll']) seen?.addEventListener(what, place);
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : undefined;
    const beside = (nodes: Iterable<Node>): Element[] => [...nodes].filter((one): one is Element => one instanceof Element && one !== root.current);
    // Things come and go right beside it, and the others stay as large as they are.
    const things = new MutationObserver((changes) => {
      for (const { removedNodes, addedNodes } of changes) {
        for (const one of beside(removedNodes)) sizes?.unobserve(one);
        for (const one of beside(addedNodes)) sizes?.observe(one);
      }
      place();
    });
    for (let at = root.current?.parentElement; at; at = at === page.current ? null : at.parentElement) {
      for (const one of beside(at.children)) sizes?.observe(one);
      things.observe(at, { childList: true });
    }
    if (page.current) sizes?.observe(page.current);
    return () => {
      window.removeEventListener('resize', place);
      for (const what of ['resize', 'scroll']) seen?.removeEventListener(what, place);
      sizes?.disconnect();
      things.disconnect();
    };
  }, [place, root]);

  /** The page goes somewhere by itself, and this is how to stop that. */
  const stopGliding = useRef<() => void>(undefined);
  const last = useRef(0);

  useEffect(() => {
    const its = page.current!;
    const hears: EventTarget = its === document.scrollingElement ? window : its;
    const ends = new AbortController();
    const isHis = hearHand(its, {
      signal: ends.signal,
      // A finger that slides over the projects does not scroll.
      isElsewhere: ({ type, target }) => type === 'touchmove' && isOpenNow.current && !!stage.current?.contains(target as Node),
      onMoves: () => {
        stopGliding.current?.();
        stopGliding.current = undefined;
      },
    });
    const falls = pillFalls((last.current = its.scrollTop));
    const onScroll = (): void => {
      const goes = falls((last.current = its.scrollTop), isHis() && !isOpenNow.current && !stopGliding.current);
      // Whoever has come to it with the keyboard still wants to see it.
      if (goes === undefined || (goes && hasRing(button.current) && button.current === document.activeElement)) return;
      movement.current?.fall(goes);
      stage.current?.toggleAttribute('data-away', goes);
    };
    hears.addEventListener('scroll', onScroll, { passive: true, signal: ends.signal });
    return () => {
      ends.abort();
      stopGliding.current?.();
    };
  }, [button, movement, stage]);

  const comesBack = useCallback((): void => {
    movement.current?.fall(false);
    stage.current?.removeAttribute('data-away');
  }, [movement, stage]);
  useLayoutEffect(() => {
    if (isOpen) comesBack();
  }, [isOpen, comesBack]);
  useEffect(() => {
    const its = button.current;
    const onFocus = (): void => {
      if (hasRing(its)) comesBack();
    };
    its?.addEventListener('focus', onFocus);
    return () => its?.removeEventListener('focus', onFocus);
  }, [button, comesBack]);

  const [goesTo] = useState(pagePlaces);
  useLayoutEffect(() => {
    const [its, to] = [page.current!, goesTo(value, tried, last.current)];
    if (to === undefined) return;
    const go = (top: number): void => {
      its.scrollTo({ top, behavior: 'instant' });
    };
    stopGliding.current?.();
    stopGliding.current = undefined;
    if (wantsLessMotion()) {
      go(to);
      return;
    }
    const one = still(its.scrollTop);
    if (isStill(one, to, 1)) return;
    stopGliding.current = play(
      () => {
        pull(one, to, RUNS_ALONG);
        return isStill(one, to, 1);
      },
      () => go(one.at),
      () => {
        go(to);
        stopGliding.current = undefined;
      },
    );
  }, [goesTo, value, tried]);

  return room;
}
