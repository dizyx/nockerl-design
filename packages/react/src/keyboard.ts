/**
 * keyboard.ts: a keyboard on the screen lies over the page, and the page stays as large as it was. Only the browser knows how much of it one still sees.
 * Somebody who has made the page larger with two fingers sees less of it, too, and that is no keyboard.
 */
const seenNow = (): VisualViewport | undefined => (window.visualViewport && window.visualViewport.scale < 1.01 ? window.visualViewport : undefined);

/** How far a keyboard reaches over something that ends at `bottom`. */
export function keyboardOver(bottom: number): number {
  const seen = seenNow();
  return seen ? Math.max(0, Math.round(bottom - seen.offsetTop - seen.height)) : 0;
}

/** How much one does not see of something that begins at `top`, because the browser has pushed the page up for the field in use. */
export function pushedUp(top: number): number {
  const seen = seenNow();
  return seen ? Math.max(0, Math.round(seen.offsetTop - top)) : 0;
}
