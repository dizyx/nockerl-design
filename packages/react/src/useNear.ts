import { useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';

/**
 * Whether a part of something long is near the screen, so that it is worth drawing. Its style has to have
 * `content-visibility: auto`. Once it was near, it stays drawn. With `always`, it is near from the beginning. It looks once more
 * when `moved` is another number, because the box around it has scrolled before anybody has seen it.
 */
export function useNear(box: RefObject<HTMLElement | null>, always: boolean, moved = 0): boolean {
  const [near, setNear] = useState(always);
  useLayoutEffect(() => {
    const part = box.current!;
    if (near) return;
    // What is on the screen already is drawn before anybody sees the page. Of everything else, the browser says when it
    // starts to draw it.
    const { top, bottom } = part.getBoundingClientRect();
    if ((bottom > 0 && top < innerHeight) || !('oncontentvisibilityautostatechange' in part)) return setNear(true);
    const onChange = (event: Event): void => setNear(!(event as ContentVisibilityAutoStateChangeEvent).skipped);
    part.addEventListener('contentvisibilityautostatechange', onChange);
    return () => part.removeEventListener('contentvisibilityautostatechange', onChange);
  }, [box, near, moved]);
  return near;
}
