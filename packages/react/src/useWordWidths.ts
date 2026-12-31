import { useLayoutEffect, useState, type RefObject } from 'react';

/**
 * How wide the words in a row are, each of them on one line. They are measured again when `key` is another one, and as soon as their font is there: until then
 * the browser shows them in another one, and that is wider or narrower. While that happens, the row has `data-measured`, so its styles can take back a line break.
 */
export function useWordWidths(row: RefObject<HTMLElement | null>, key: string): readonly number[] {
  const [widths, setWidths] = useState<readonly number[]>([]);
  useLayoutEffect(() => {
    const look = (): void => {
      const one = row.current;
      if (!one) return;
      one.dataset['measured'] = '';
      const next = [...one.children].map((word) => (word as HTMLElement).offsetWidth);
      delete one.dataset['measured'];
      setWidths((was) => (was.join() === next.join() ? was : next));
    };
    look();
    let isThere = true;
    void document.fonts?.ready.then(() => isThere && look());
    return () => void (isThere = false);
  }, [row, key]);
  return widths;
}
