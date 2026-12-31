/** useFilterKeys.ts: the keyboard in the open filter. Each row is one stop for Tab, and the arrows go from one thing to the next in it. */
import { useLayoutEffect, useRef } from 'react';
import type { FocusEvent, KeyboardEvent, RefObject } from 'react';
import { nextStop } from '../filterKeys.js';

const thingsIn = (row: Element): HTMLElement[] => [...row.querySelectorAll<HTMLElement>('[data-pick]')];
const isChosen = (one: Element): boolean => one.getAttribute('aria-checked') === 'true' || one.getAttribute('aria-pressed') === 'true';

export function useFilterKeys(card: RefObject<HTMLElement | null>, isOpen: boolean) {
  /** Where somebody was the last time, in each row. A new row begins at what is chosen. */
  const reached = useRef(new Map<Element, string | undefined>());
  const settle = (row: Element): void => {
    const things = thingsIn(row);
    const stop = things.find((one) => one.dataset['pick'] === reached.current.get(row)) ?? things.find(isChosen) ?? things[0];
    for (const one of things) one.tabIndex = one === stop ? 0 : -1;
  };
  useLayoutEffect(() => {
    if (!isOpen) reached.current.clear();
  }, [isOpen]);
  useLayoutEffect(() => {
    for (const row of card.current?.querySelectorAll('[data-keys]') ?? []) settle(row);
  });

  return {
    onFocus({ target }: FocusEvent<HTMLElement>): void {
      const [row, one] = [target.closest('[data-keys]'), target.closest<HTMLElement>('[data-pick]')];
      if (!row || !one) return;
      reached.current.set(row, one.dataset['pick']);
      settle(row);
    },
    onKeyDown(event: KeyboardEvent<HTMLElement>): void {
      const [row, one] = [(event.target as Element).closest('[data-keys]'), (event.target as Element).closest<HTMLElement>('[data-pick]')];
      if (!row || !one || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const things = thingsIn(row);
      const boxes = things.map((each) => each.getBoundingClientRect());
      const to = nextStop(boxes, things.indexOf(one), event.key, getComputedStyle(row).direction === 'rtl');
      if (/^(Arrow|Home$|End$)/.test(event.key)) event.preventDefault();
      if (to !== undefined) things[to]?.focus();
    },
  };
}
