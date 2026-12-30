import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** How wide the element is that gets the ref. It is 0 until it is on the screen. */
export function useWide<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const box = useRef<T>(null);
  const [wide, setWide] = useState(0);
  useLayoutEffect(() => {
    const one = box.current;
    if (!one) return;
    const look = (): void => setWide(one.clientWidth);
    look();
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(look);
    sizes.observe(one);
    return () => sizes.disconnect();
  }, []);
  return [box, wide];
}
