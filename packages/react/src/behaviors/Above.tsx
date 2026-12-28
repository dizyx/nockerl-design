/**
 * Above is the layer that a part brings to stand above the whole page, when nobody gives it a stage. It is an inner
 * part, and it is not published.
 *
 * It is clear, and as large as the window. The browser itself draws it on top of everything, also out of a column that
 * scrolls or cuts off, so no part needs a z-index. It stays at its place in the page, and the colors of the theme reach
 * it there. It only exists while something is open.
 *
 * Two other ways that a browser has are no good here. With `<dialog>` the rest of the page is dead, a toast too. And
 * `popover="auto"` closes by itself, while the page hears an Escape that has already done its work.
 */
import { useLayoutEffect } from 'react';
import type { ReactNode, RefObject } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';

// A browser gives a popover a border, a padding, a color and a place in the middle. All of that goes away.
// The letters begin anew: a part that opens in the head of a table must not take over its capitals, its size or "no
// line break". And it is seen, also when its button is only seen under the mouse.
export const ABOVE_STYLES = `
.nk-above { box-sizing: border-box; position: fixed; inset: 0; width: auto; height: auto; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: visible; background: none; color: inherit; visibility: visible; pointer-events: none;
  font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); letter-spacing: normal; word-spacing: normal; text-align: start; text-indent: 0; text-shadow: none; text-transform: none; white-space: normal; word-break: normal; overflow-wrap: normal; }
`;

export interface AboveProps {
  /** The layer. A part reads its size from it, as it does from a stage. */
  layerRef: RefObject<HTMLSpanElement | null>;
  children: ReactNode;
}

/** It is a <span>, because a button with a tooltip can stand in a line of text. */
export function Above({ layerRef, children }: AboveProps) {
  useLayoutEffect(() => {
    const layer = layerRef.current;
    // A test without a real browser may not know popovers. There, the part is simply in the page.
    if (!layer || !('showPopover' in layer)) return;
    layer.showPopover();
    return () => layer.hidePopover();
  }, [layerRef]);
  return (
    <span ref={layerRef} popover="manual" className="nk-above">
      {children}
      <ComponentStyles name="above" css={ABOVE_STYLES} />
    </span>
  );
}

/** CONTAINER: it carries any part. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;
