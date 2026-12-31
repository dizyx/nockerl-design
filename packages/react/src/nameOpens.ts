/**
 * nameOpens.ts: the name of a file that opens it, in a reply and above a change. It says that it is a button, and is none for the browser: that never
 * breaks a button over two lines, and a name is often longer than its line. So a click and the keys are done here.
 */
import type { KeyboardEvent, MouseEvent } from 'react';

const ink = (cyan: number): string => `color-mix(in srgb, var(--color-accent-primary) ${cyan}%, var(--color-on-card))`;
/** The ink of such a name, and the one under the mouse. */
export const NAME_INK = ink(85);
export const NAME_INK_HOVER = ink(65);

/** Whether somebody has drawn the mouse over it. He wants to copy it, and not to open it. */
function isMarked(name: Element): boolean {
  const marked = window.getSelection();
  return !!marked && !marked.isCollapsed && marked.containsNode(name, true);
}

/** Its events. `onOpen` gets the name itself, so a window can grow out of it. */
export function nameOpens(onOpen: (from: HTMLElement) => void) {
  return {
    onClick: (event: MouseEvent<HTMLElement>): void => {
      if (!event.defaultPrevented && !isMarked(event.currentTarget)) onOpen(event.currentTarget);
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>): void => {
      if (event.defaultPrevented || event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault(); // with Space, the page would scroll
      onOpen(event.currentTarget);
    },
  };
}
