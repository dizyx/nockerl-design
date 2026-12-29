/**
 * What a menu and a popover have in common: how they come and go, and how the focus finds its way back to their button.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

/** How long they take to go away. */
const GOES = 160;

/** Whether the browser shows its ring there. It does that for the keyboard, and not for the mouse. */
export function hasRing(element: Element | null): boolean {
  try {
    return !!element?.matches(':focus-visible');
  } catch {
    return true; // a test without a real browser
  }
}

/** Whether the keyboard is nowhere: what had it is gone, or is on its way out. */
export function focusIsLost(): boolean {
  const at = document.activeElement;
  return !at || at === document.body || at.closest('[inert]') !== null;
}

export interface Opening<T> {
  /** What is open, also while it goes away. */
  open: T | null;
  /** It has come up. In its first frame it is only there, so that it can be measured and moves in. */
  shown: boolean;
  /** It goes away: one can still see it, but it is not there any more. */
  leaves: boolean;
  /** What it belongs to, and where the focus goes back to. */
  button: RefObject<HTMLElement | null>;
  show: (what: T, button: HTMLElement | null) => void;
  /**
   * `inside` is what it consists of. When the focus is in there, or nowhere, it goes back to the button at once. So whoever
   * closes it can put the focus somewhere else right afterwards, and a dialog that he opens finds its way back, too.
   * With `null`, the focus stays where it is.
   */
  hide: (inside: Iterable<Element> | null) => void;
}

export function useOpening<T>(): Opening<T> {
  const [open, setOpen] = useState<T | null>(null);
  const [shown, setShown] = useState(false);
  const [leaves, setLeaves] = useState(false);
  const button = useRef<HTMLElement | null>(null);
  const goes = useRef<number | undefined>(undefined);
  const isThere = useRef(false);

  const show = useCallback((what: T, at: HTMLElement | null) => {
    window.clearTimeout(goes.current);
    isThere.current = true;
    button.current = at;
    setLeaves(false);
    setOpen(what);
  }, []);

  const hide = useCallback((inside: Iterable<Element> | null) => {
    if (!isThere.current) return; // an app may close it to be on the safe side
    isThere.current = false;
    const focused = document.activeElement;
    const isLost = !focused || focused === document.body || [...(inside ?? [])].some((one) => one.contains(focused));
    if (inside && isLost) button.current?.focus({ focusVisible: hasRing(focused) });
    setShown(false);
    setLeaves(true);
    goes.current = window.setTimeout(() => setOpen(null), GOES);
  }, []);

  useEffect(() => () => window.clearTimeout(goes.current), []);
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  return { open, shown, leaves, button, show, hide };
}
