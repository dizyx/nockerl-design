/**
 * inboxPlace.ts: where somebody is in an inbox. The row that he has touched stays below his finger, after a search the same rows stand there again, and the
 * focus never gets lost.
 */
import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import { isSearch, type InboxView } from './inboxView.js';

export interface InboxPlace {
  /** Somebody has pressed this row. */
  touch: (row: HTMLElement) => void;
  /** It calls what draws a movement, and holds that row in its place. */
  around: (draw: () => void) => void;
  /** Called before a search begins. */
  remember: () => void;
  /** The button with the focus goes away. So its row gets the focus, or the next one when the whole row goes. */
  keepFocus: (goes?: boolean) => void;
}

export function useInboxPlace(scroller: RefObject<HTMLElement | null>, { list, shown, first, open }: InboxView): InboxPlace {
  /** The rows of `shown`, without the ones that still fold up. */
  const rows = (): HTMLElement[] => [...scroller.current!.querySelectorAll<HTMLElement>('.nk-ibr:not([inert])')];
  const rowOf = (id: string | undefined): HTMLElement | undefined => rows()[shown.findIndex((entry) => entry.id === id)];
  const topOf = (row: HTMLElement): number => row.getBoundingClientRect().top - scroller.current!.getBoundingClientRect().top;
  const scroll = (by: number): void => scroller.current!.scrollBy({ top: by, behavior: 'instant' });
  /** Brings a row to a place. A browser only guesses how high the ones are that it has not drawn yet. So it draws all of them once, and remembers that. */
  const goTo = (row: HTMLElement, top: number): void => {
    const { classList } = row.parentElement!;
    classList.add('nk-ib__rows--drawn');
    scroll(topOf(row) - top);
    requestAnimationFrame(() => requestAnimationFrame(() => classList.remove('nk-ib__rows--drawn')));
  };

  const touched = useRef<{ row: HTMLElement; off: number }>(undefined);
  const around = useCallback((draw: () => void): void => {
    const one = touched.current;
    if (!one?.row.isConnected) return draw();
    const place = topOf(one.row) - one.off;
    draw();
    const by = topOf(one.row) - place;
    if (Math.abs(by) > 0.01) scroll(by);
    // A browser scrolls whole pixels only, and the next picture makes up for the rest.
    const off = topOf(one.row) - place;
    one.off = Math.abs(off) < 1 ? off : 0;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** The first row that one saw, and where it was. */
  const before = useRef<{ list: string; id: string; top: number }>(undefined);
  const was = useRef(list);
  useLayoutEffect(() => {
    if (was.current === list) return;
    const isBack = isSearch(was.current) && before.current?.list === list;
    const row = isBack ? rowOf(before.current!.id) : undefined;
    was.current = list;
    // Another list begins at its beginning.
    if (row) goTo(row, before.current!.top);
    else scroller.current!.scrollTop = 0;
  }, [list, shown]); // eslint-disable-line react-hooks/exhaustive-deps

  // The one that a notification has led to is in view, wherever it stands.
  useLayoutEffect(() => {
    const row = first.id === undefined || first.waits ? undefined : rowOf(open);
    if (row && (topOf(row) < 0 || topOf(row) > scroller.current!.clientHeight / 2)) goTo(row, 0);
  }, [first]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    touch: (row) => void (touched.current = { row, off: 0 }),
    around,
    remember: () => {
      if (isSearch(list)) return;
      const all = rows();
      const at = all.findIndex((row) => topOf(row) + row.offsetHeight > 0);
      before.current = at < 0 ? undefined : { list, id: shown[at]!.id, top: topOf(all[at]!) };
    },
    keepFocus: (goes = false) => {
      const all = rows();
      const at = all.findIndex((row) => row.contains(document.activeElement));
      const next = goes ? (all[at + 1] ?? all[at - 1]) : all[at];
      if (at >= 0) next?.querySelector<HTMLElement>('.nk-ibr__head')?.focus({ preventScroll: true });
    },
  };
}
