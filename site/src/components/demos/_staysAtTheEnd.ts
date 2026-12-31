/**
 * _staysAtTheEnd.ts: whoever stands at the end of a chat stays there, whatever gets larger in it, and whoever reads further up is not moved.
 */
import { useEffect, type RefObject } from 'react';

/** `chat` is what scrolls. In it stand the messages, and below them an empty element that is as high as the message box. */
export function useStaysAtTheEnd(chat: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const box = chat.current!;
    // Where the end was when the browser drew the last picture. While the room gets larger, the end is further down already when somebody hears of a scroll.
    let end = box.scrollHeight;
    let isAtEnd = true;
    const look = (): void => void (isAtEnd = box.scrollTop + box.clientHeight > end - 8);
    look();
    // A browser calls this after it has measured, and before it draws. So nobody ever sees a picture in between.
    const sizes = new ResizeObserver(() => {
      if (isAtEnd) box.scrollTop = box.scrollHeight;
      end = box.scrollHeight;
    });
    box.addEventListener('scroll', look, { passive: true });
    for (const one of box.children) sizes.observe(one);
    return () => {
      box.removeEventListener('scroll', look);
      sizes.disconnect();
    };
  }, [chat]);
}
