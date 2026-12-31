/**
 * useHoldsStill.ts: a list that changes by itself, and somebody who is about to press something in it. While he scrolls, or has a finger on it, no row comes, goes
 * or gets another place. What stands in the rows is still the newest.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';

/** So long after the last movement, in milliseconds, he is done. */
const RESTS = 200;

export function useHoldsStill<T extends { id: string }>(items: readonly T[], box: RefObject<HTMLElement | null>): readonly T[] {
  const [isBusy, setBusy] = useState(false);
  useEffect(() => {
    let [isHeld, timer] = [false, 0];
    const rests = (): void => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => !isHeld && setBusy(false), RESTS);
    };
    const onScroll = ({ target }: Event): void => {
      if (!box.current || !(target as Node).contains(box.current)) return;
      setBusy(true);
      rests();
    };
    const onDown = ({ target }: Event): void => {
      if (!box.current?.contains(target as Node)) return;
      isHeld = true;
      setBusy(true);
    };
    const onUp = (): void => {
      if (isHeld) rests();
      isHeld = false;
    };
    const events = { scroll: onScroll, pointerdown: onDown, pointerup: onUp, pointercancel: onUp };
    for (const [name, hears] of Object.entries(events)) document.addEventListener(name, hears, { capture: true, passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const [name, hears] of Object.entries(events)) document.removeEventListener(name, hears, { capture: true });
    };
  }, [box]);

  const before = useRef(items);
  if (!isBusy) before.current = items;
  return useMemo(() => {
    if (!isBusy) return items;
    const now = new Map(items.map((one) => [one.id, one]));
    return before.current.map((one) => now.get(one.id) ?? one);
  }, [items, isBusy]);
}
