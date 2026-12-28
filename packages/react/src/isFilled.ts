import { Children } from 'react';
import type { ReactNode } from 'react';

/**
 * Whether React would show something. `{output && <Output />}` is an empty text as long as there is no output, two such
 * conditions are a list with nothing in it, and so are the steps of somebody who has done none yet. A card with an arrow
 * that opens nothing would be wrong.
 */
export function isFilled(content: ReactNode): boolean {
  let filled = false;
  Children.forEach(content, (one) => {
    if (one !== null && one !== '') filled = true;
  });
  return filled;
}
