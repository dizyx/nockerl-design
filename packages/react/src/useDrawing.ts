import { useLayoutEffect, useRef, type RefObject } from 'react';
import { WITH_WORDS } from './peakLine.js';
import { useAtOnce } from './useAtOnce.js';
import { ENDS } from './widgetSize.js';

/** What stands above and below a drawing in a card: a little room, the lower half of the line, and one line of names. */
const AROUND = 30;

export interface Drawing<T> {
  /** For the element with the drawing. The one around it has the words, too. */
  box: RefObject<T | null>;
  /** It is 0 until the drawing is on the screen. */
  wide: number;
  /** So much room have its words. It is less than `wide` in a card that gets smaller right now. */
  forWords: number;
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
  const [wide, setWide] = useAtOnce(0);
  const [forWords, setForWords] = useAtOnce(0);
  const [high, setHigh] = useAtOnce(0);
  const [room, setRoom] = useAtOnce(0);
  // Whether there are words depends on all of the room. Their own height would be in it otherwise, and they would come and go.
  const hasWords = !isSmall && (height === 'fill' ? room === 0 || room >= least + AROUND : height >= least);
  useLayoutEffect(() => {
    const one = box.current;
    if (!one) return;
    const around = one.parentElement!;
    const look = (): void => {
      setWide(one.clientWidth);
      setForWords(Math.min(one.clientWidth, parseFloat(around.style.getPropertyValue(ENDS)) || Infinity));
      setHigh(one.clientHeight);
      // Without any room, the one above its words is all that is left. That is none, too, or the words would come and go forever.
      setRoom(around.clientHeight <= parseFloat(getComputedStyle(around).paddingTop) ? 0 : around.clientHeight);
    };
    look();
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(look);
    for (const each of [one, around]) sizes.observe(each);
    return () => sizes.disconnect();
    // Words that come or go change what is left for the drawing, and nobody may see it in between.
  }, [hasWords, setWide, setForWords, setHigh, setRoom]);

  const below = hasWords ? 2 : 0;
  if (height !== 'fill') return { box, wide, forWords, high: height, hasWords, style: { height: height + below } };
  const top = hasWords || isSmall ? most : least - 1;
  return { box, wide, forWords, high: high > below ? high - below : top, hasWords, style: { flexBasis: top + below } };
}
