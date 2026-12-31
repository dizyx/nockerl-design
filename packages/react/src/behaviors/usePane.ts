/**
 * usePane.ts: the pane at the side of a page comes from the edge of the window, and the page makes room for it. So nothing lies above anything else, and
 * nothing fades. It keeps its own width all the way, so nothing in it breaks into other lines while it moves.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { isStill, play, pull, wantsLessMotion, type Moving, type Spring } from '../spring.js';

const COMES: Spring = { stiffness: 380, damping: 0.9 };
/** The page beside it never gets narrower than that. The pane gives way first. */
export const PAGE_KEEPS = 480;

export interface PaneRoom {
  /** The page with its pane. */
  whole: RefObject<HTMLElement | null>;
  /** The room that the page leaves for the pane. */
  place: RefObject<HTMLElement | null>;
  isThere: boolean;
  /** So wide it is with what is free around it. Without it, nobody knows yet how much room there is. */
  width: number | undefined;
}

/** Whether the pane is still to be drawn, also while it goes. */
export function usePane({ whole, place, isThere, width }: PaneRoom): boolean {
  const [isDrawn, setIsDrawn] = useState(isThere);
  if (isThere && !isDrawn) setIsDrawn(true);
  const part = useRef<Moving>({ at: Number(isThere), speed: 0 });
  const stop = useRef<(() => void) | undefined>(undefined);
  /** Whoever is there from the beginning is simply there. */
  const isKnown = useRef(false);

  useLayoutEffect(() => {
    if (width === undefined) return;
    const [all, its, one, to] = [whole.current!, place.current!, part.current, Number(isThere)];
    const draw = (): void => {
      // Whoever hides the page for a moment gets the same pane back.
      if (all.clientWidth === 0) return;
      const room = Math.min(width, all.clientWidth - PAGE_KEEPS);
      its.style.width = `${Math.max(0, room * one.at)}px`;
      its.style.setProperty('--nk-pp-pane', `${room}px`);
    };
    const rests = (): void => {
      Object.assign(one, { at: to, speed: 0 });
      stop.current = undefined;
      draw();
      if (!isThere) setIsDrawn(false);
    };
    stop.current?.();
    if (!isKnown.current || wantsLessMotion() || (one.at === to && one.speed === 0)) rests();
    else
      stop.current = play(
        () => {
          pull(one, to, COMES);
          // Beyond the edge of the window there is nothing more to go to.
          return isStill(one, to, width) || (!isThere && one.at <= 0);
        },
        draw,
        rests,
      );
    isKnown.current = true;
    const sizes = new ResizeObserver(draw);
    sizes.observe(all);
    return () => sizes.disconnect();
  }, [whole, place, isThere, width]);
  useEffect(() => () => stop.current?.(), []);
  return isDrawn;
}
