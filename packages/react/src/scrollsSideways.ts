import { useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';
import { watchSizes } from './watchSizes.js';

/**
 * Whether something is wider than its box, so that it scrolls sideways. Only then the keyboard has to reach
 * it, and only the browser knows it. `box` scrolls, and its first child is what is in it.
 */
export function useScrollsSideways(box: RefObject<HTMLElement | null>): boolean {
  const [scrolls, setScrolls] = useState(false);
  useLayoutEffect(() => {
    const outer = box.current!;
    return watchSizes(() => setScrolls(outer.scrollWidth > outer.clientWidth), outer, outer.firstElementChild);
  }, [box]);
  return scrolls;
}
