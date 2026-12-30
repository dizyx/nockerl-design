/**
 * rows.ts: a list in which a new row unfolds, and one that is gone folds up where it stood. Whatever gets another place slides there, with `Slides`.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { isInto, scrollerOf, useUnfolds, viewOf } from './unfolds.js';

/** So many rows fold or unfold at once. With more of them, like after another filter, they are simply gone or there, and the others slide to their places. */
const FEW = 10;

export interface Row<T> {
  item: T;
  /** It was not there from the beginning, so it has unfolded. */
  comes: boolean;
  goes: boolean;
}

/** Whether somebody who reads further below has scrolled past it. */
const isAbove = (row: Element): boolean => isInto(row.parentElement!) && row.getBoundingClientRect().bottom <= viewOf(scrollerOf(row)).top;

/** All of them simply there, as at the beginning. */
export const simply = <T>(items: readonly T[]): Row<T>[] => items.map((item) => ({ item, comes: false, goes: false }));

/** The rows as they are now, and between them the ones that still fold up. Each of those stays behind the one that stood before it. */
export function rowsOf<T extends { id: string }>(items: readonly T[], before: readonly Row<T>[]): Row<T>[] {
  const are = new Set(items.map(({ id }) => id));
  const were = new Map(before.map((row) => [row.item.id, row]));
  const unfold = items.filter(({ id }) => !were.has(id)).length <= FEW;
  const fold = before.filter(({ item }) => !are.has(item.id)).length <= FEW;
  const gone = new Map<string, Row<T>[]>();
  let neighbor = '';
  for (const row of before) {
    if (are.has(row.item.id)) neighbor = row.item.id;
    else if (fold) gone.set(neighbor, [...(gone.get(neighbor) ?? []), { ...row, goes: true }]);
  }
  const behind = (id: string): Row<T>[] => gone.get(id) ?? [];
  return [...behind(''), ...items.flatMap((item) => [{ item, comes: were.get(item.id)?.comes ?? unfold, goes: false }, ...behind(item.id)])];
}

/** The rows after one of them has come or gone, and there is nothing more to see of that. */
export const without = <T extends { id: string }>(rows: readonly Row<T>[], id: string): Row<T>[] => rows.flatMap((row) => (row.item.id !== id ? row : row.goes ? [] : { ...row, comes: false }));

/** What is to be drawn of a list, and what a row calls when it has come or gone. */
export function useRows<T extends { id: string }>(items: readonly T[]): [rows: readonly Row<T>[], onDone: (id: string) => void] {
  const [shown, setShown] = useState(() => ({ items, rows: simply(items) }));
  let { rows } = shown;
  if (shown.items !== items) {
    rows = rowsOf(items, rows);
    setShown({ items, rows });
  }
  return [rows, useCallback((id) => setShown((now) => ({ ...now, rows: without(now.rows, id) })), [])];
}

interface Coming extends Pick<Row<unknown>, 'comes' | 'goes'> {
  id: string;
  /** It has come or gone, and there is nothing more to see of that. */
  onDone: (id: string) => void;
  /** It calls this with what it draws, for each picture, as `useUnfolds` does. */
  around?: ((draw: () => void) => void) | undefined;
}

/** One row, and in it a box around all that it has, which unfolds and folds up. The row stays an empty element until the list takes it out. */
export function useRow({ id, comes, goes, onDone, around }: Coming): { row: RefObject<HTMLLIElement | null>; box: RefObject<HTMLDivElement | null>; there: boolean } {
  const row = useRef<HTMLLIElement>(null);
  const [here, setHere] = useState(!comes);
  useLayoutEffect(() => {
    // Above the window it happens at once, and the page scrolls by as much. So nothing moves for somebody who reads further below.
    if ((comes || goes) && isAbove(row.current!)) onDone(id);
    else setHere(!goes);
  }, [comes, goes, id, onDone]);
  const { there, box } = useUnfolds<HTMLDivElement>(here, { around });
  useEffect(() => {
    if (goes && !there) onDone(id);
  }, [goes, there, id, onDone]);
  return { row, box, there };
}
