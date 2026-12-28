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
 *
 * What all open layers have to agree on is in `layers.ts`.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode, RefObject, SyntheticEvent } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { awake, lift, spend } from '../layers.js';

// A browser gives a popover a border, a padding, a color and a place in the middle. All of that goes away.
// The letters begin anew: a part that opens in the head of a table must not take over its capitals, its size or "no
// line break". And it is seen, also when its button is only seen under the mouse.
export const ABOVE_STYLES = `
.nk-above { box-sizing: border-box; position: fixed; inset: 0; width: auto; height: auto; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: visible; background: none; color: inherit; visibility: visible; pointer-events: none;
  font: var(--font-weight-light) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); letter-spacing: normal; word-spacing: normal; text-align: start; text-indent: 0; text-shadow: none; text-transform: none; white-space: normal; word-break: normal; overflow-wrap: normal; }
.nk-above--live { cursor: auto; pointer-events: auto; }
`;

/** Shows the layer as long as it is in the page. */
function useShown(layerRef: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const layer = layerRef.current;
    // A test without a real browser may not know popovers. There, the part is simply in the page.
    if (!layer || !('showPopover' in layer)) return;
    layer.showPopover();
    return () => layer.hidePopover();
  }, [layerRef]);
}

export interface AboveProps {
  /** The layer. A part reads its size from it, as it does from a stage. */
  layerRef: RefObject<HTMLSpanElement | null>;
  children: ReactNode;
}

/**
 * A layer that is only to be seen: the page below hears every click. It is a <span>, because a button with a tooltip can
 * stand in a line of text.
 */
export function Above({ layerRef, children }: AboveProps) {
  useShown(layerRef);
  return (
    <span ref={layerRef} popover="manual" className="nk-above">
      {children}
      <ComponentStyles name="above" css={ABOVE_STYLES} />
    </span>
  );
}

const stay = (e: SyntheticEvent): void => e.stopPropagation();

export interface AboveAllProps {
  layerRef: RefObject<HTMLDivElement | null>;
  /** False while it goes away: it can still be seen, but it is not there any more. */
  open: boolean;
  /** Escape. */
  onDismiss: () => void;
  children: ReactNode;
}

/**
 * A layer that takes the place of the page, for a dialog. As long as it is open, the page behind it is asleep and holds
 * still, and Escape closes it. A click in it stays in it: it does not reach the row in which the dialog is written.
 */
export function AboveAll({ layerRef, open, onDismiss, children }: AboveAllProps) {
  useShown(layerRef);
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);
  useLayoutEffect(() => {
    if (open) return lift({ element: layerRef.current!, close: () => dismiss.current() });
  }, [open, layerRef]);
  const onKeyDown = (e: KeyboardEvent): void => {
    // Nobody inside has used it.
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    spend(e);
    awake(onDismiss);
  };
  return (
    <div
      ref={layerRef} popover="manual" className="nk-above nk-above--live" inert={!open}
      onKeyDown={onKeyDown} onClick={stay} onDoubleClick={stay} onContextMenu={stay} onPointerDown={stay} onMouseDown={stay}
    >
      {children}
      <ComponentStyles name="above" css={ABOVE_STYLES} />
    </div>
  );
}

/** CONTAINER: it carries any part. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;
