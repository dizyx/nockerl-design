import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { roomFor, type CardRoom } from './cardRoom.js';

/** So many rows are drawn at first. Of two hundred, only a few have room, and nobody has to wait for the others. */
const AT_FIRST = 24;
/** How high the line is that says how many more there are, as long as it is not there. */
const MORE = 20;

export interface CardList<T> extends CardRoom {
  /** For the element with the rows. */
  list: RefObject<T | null>;
  /** So many rows are in the page. Whichever of them has no room gets `data-away`. */
  drawn: number;
  /** Until then nobody knows how many have room, so nothing should be loaded for them. */
  isMeasured: boolean;
}

interface Asked {
  /** Without it, all of the rows are simply there. */
  isOn?: boolean | undefined;
  /** There are more than these, and the line that says so is always there. */
  hasMore?: boolean | undefined;
}

const highOf = (one: Element | null): number => one?.getBoundingClientRect().height ?? 0;

/**
 * Which rows of a list have room in its card. The list has the height that the card leaves it, and says so in its styles, such as the ones of `sharesHeight`. Each row
 * has `data-row`, a head that is always there `data-head`, and the line that says how many more there are `data-more`.
 *
 * While the rows are measured, the list has `data-measured`. Then all of them are there, and each is as high as it is by itself. Where nobody has given a card its
 * height, it is as high as all of them.
 */
export function useCardRoom<T extends HTMLElement>(many: number, { isOn = true, hasMore = false }: Asked = {}): CardList<T> {
  const list = useRef<T>(null);
  const [drawn, setDrawn] = useState(AT_FIRST);
  const [room, setRoom] = useState<CardRoom>();

  const look = useRef<() => void>(undefined);
  useLayoutEffect(() => {
    look.current = () => {
      const one = list.current;
      // An app can hide its page for a moment. Then the list has no size at all, and it comes back as it was.
      if (!one || !isOn || one.getClientRects().length === 0) return;
      one.dataset['measured'] = '';
      const { height, width } = one.getBoundingClientRect();
      const rows = [...one.querySelectorAll('[data-row]')].map(highOf);
      const next = roomFor(rows, highOf(one.querySelector('[data-more]')) || MORE, height - highOf(one.querySelector('[data-head]')), width, hasMore);
      delete one.dataset['measured'];
      // Without a height, nobody sees the list, and all of what is drawn may stay there.
      if (height === 0) return setRoom(undefined);
      if (next.shown === rows.length && rows.length < many) setDrawn((was) => was * 2);
      setRoom((was) => (was?.shown === next.shown && was.isFew === next.isFew ? was : next));
    };
    look.current();
  });
  useLayoutEffect(() => {
    const one = list.current;
    if (!one || !isOn) return;
    const again = (): void => look.current?.();
    let isThere = true;
    // Another font is wider or narrower, so a name may break into two lines.
    void document.fonts?.ready.then(() => isThere && again());
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(again) : undefined;
    sizes?.observe(one);
    return () => {
      isThere = false;
      sizes?.disconnect();
    };
  }, [isOn]);

  const inPage = isOn ? Math.min(many, drawn) : many;
  return { list, drawn: inPage, shown: Math.min(inPage, room?.shown ?? inPage), isFew: room?.isFew ?? false, isMeasured: room !== undefined };
}

/**
 * The styles of such a list. Its rows share the height: the room between two of them is the same as above the first and below the last one, and it belongs to the rows
 * beside it, so a finger never hits nothing. `row` is what stands in a row and has room around it.
 */
export const sharesHeight = (list: string, row: string): string => `
${list} { display: flex; flex-direction: column; flex: 1 1 0%; min-width: 0; min-height: 0; margin: 0; padding: 0; list-style: none; }
${list}::before, ${list}::after { content: ""; flex: 1 1 var(--space-0-5); }
${list} > li { flex: 2 0 auto; display: grid; min-width: 0; margin: 0; padding: 0; }
${list} > li > ${row} { box-sizing: border-box; padding-block: var(--space-0-5); }
${list}:not([data-measured]) > [data-away] { display: none; }
${list}[data-measured] > li { flex-grow: 0; }
${list}[data-few]:not([data-measured])::before { flex: 0 0 var(--space-1); }
${list}[data-few]:not([data-measured]) > li { flex-grow: 0; }
${list}[data-few]:not([data-measured]) > li > ${row} { padding-block: calc(var(--space-3) - var(--space-px)); }`;
