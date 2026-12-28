import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

/**
 * For something long that somebody closes. It is much shorter then, and whoever was at its end would be somewhere
 * far below it. So it comes back into view. Call what this returns in the click, before it closes.
 */
export function useBackIntoView(box: RefObject<HTMLElement | null>, open: boolean): () => void {
  const closing = useRef(false);
  useLayoutEffect(() => {
    if (closing.current && !open) box.current!.scrollIntoView({ block: 'nearest' });
    closing.current = false;
  }, [box, open]);
  return () => void (closing.current = open);
}
