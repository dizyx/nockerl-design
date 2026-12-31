import { useLayoutEffect, useState, type RefObject } from 'react';
import { wantsLessMotion } from './spring.js';

/** Whether it has been on the screen, down to its lower edge. A drawing that grows out of its line does it then, so whoever scrolls to it sees more than its tips. */
export function useSeen(box: RefObject<HTMLElement | null>): boolean {
  const [isSeen, setSeen] = useState(false);
  useLayoutEffect(() => {
    if (typeof IntersectionObserver !== 'function' || wantsLessMotion()) return setSeen(true);
    const one = box.current!;
    const look = (all: IntersectionObserverEntry[]): void => {
      if (!all.some(({ isIntersecting }) => isIntersecting)) return;
      looks.disconnect();
      setSeen(true);
    };
    const looks = new IntersectionObserver(look, { rootMargin: `0% 0% -${one.offsetHeight}px` });
    looks.observe(one);
    return () => looks.disconnect();
  }, [box]);
  return isSeen;
}
