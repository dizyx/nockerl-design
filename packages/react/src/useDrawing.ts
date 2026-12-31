import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { WITH_WORDS } from './peakLine.js';

/** What stands above and below a drawing in a card: a little room, the lower half of the line, and one line of names. */
const AROUND = 30;

export interface Drawing<T> {
  /** For the element with the drawing. The one around it has the words, too. */
  box: RefObject<T | null>;
  /** It is 0 until the drawing is on the screen. */
  wide: number;
  /** How high it is, down to its line. */
  high: number;
  hasWords: boolean;
  /** With `fill`, the element takes this from the style sheet: what its card has left, and this much at most. */
  style: { height: number } | { flexBasis: number };
}

interface Room {
  /** With `fill`, it is as high as its card has room, and so high at most. */
  most: number;
  /** One that is lower than this has no words. */
  least?: number | undefined;
  /** It never has any. */
  isSmall?: boolean | undefined;
}

/** How large a drawing is. */
export function useDrawing<T extends HTMLElement>(height: number | 'fill', { most, least = WITH_WORDS, isSmall = false }: Room): Drawing<T> {
  const box = useRef<T>(null);
  const [{ wide, high, room }, setSize] = useState({ wide: 0, high: 0, room: 0 });
  // Whether there are words depends on all of the room. Their own height would be in it otherwise, and they would come and go.
  const hasWords = !isSmall && (height === 'fill' ? room === 0 || room >= least + AROUND : height >= least);
  useLayoutEffect(() => {
    const one = box.current;
    if (!one) return;
    const around = one.parentElement!;
    const look = (): void => {
      const next = { wide: one.clientWidth, high: one.clientHeight, room: around.clientHeight };
      setSize((was) => (was.wide === next.wide && was.high === next.high && was.room === next.room ? was : next));
    };
    look();
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(look);
    for (const each of [one, around]) sizes.observe(each);
    return () => sizes.disconnect();
    // Words that come or go change what is left for the drawing, and nobody may see it in between.
  }, [hasWords]);

  const below = hasWords ? 2 : 0;
  if (height !== 'fill') return { box, wide, high: height, hasWords, style: { height: height + below } };
  const top = hasWords || isSmall ? most : least - 1;
  return { box, wide, high: high > below ? high - below : top, hasWords, style: { flexBasis: top + below } };
}
