/**
 * useSessionPanelKeys.ts: keyboard focus handoff and Escape handling for the panel inside NockerlSessionChipsBar.
 * Remembers the opener before opening, moves focus into the panel on keyboard open, restores focus on close,
 * and handles Escape from inside the pill or when focus is nowhere while yielding to layers above it.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from 'react';
import { hasLayers, isEscape, spendEscape } from '../layers.js';
import { focusIsLost, hasRing } from '../opening.js';

export interface SessionPanelKeysOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  addRef: RefObject<HTMLButtonElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  hasPanel: boolean;
  isThere: boolean;
  keptAbout: string | undefined;
  onPanelClose: (() => void) | undefined;
  findTarget: (about: string | undefined) => Element | null;
}

const isRealElement = (el: HTMLElement | null): el is HTMLElement =>
  !!el && el !== document.body && el !== document.documentElement;

export function useSessionPanelKeys({
  rootRef,
  addRef,
  contentRef,
  hasPanel,
  isThere,
  keptAbout,
  onPanelClose,
  findTarget,
}: SessionPanelKeysOptions): (event: ReactKeyboardEvent<HTMLDivElement>) => void {
  const lastFocusRef = useRef<{ el: HTMLElement | null; ring: boolean }>({ el: null, ring: false });
  const openerRef = useRef<{ el: HTMLElement | null; ring: boolean }>({ el: null, ring: false });
  const restoreOnUnmountRef = useRef(false);
  const wasOpenRef = useRef(hasPanel);
  const wasThereRef = useRef(isThere);
  const latestRef = useRef({ hasPanel, onPanelClose });

  useLayoutEffect(() => {
    latestRef.current = { hasPanel, onPanelClose };
  });

  // Track focus inside the closed pill so wrapping the add button during open does not lose the opener.
  useEffect(() => {
    if (hasPanel) return;
    const root = rootRef.current;
    if (!root) return;
    const onFocusIn = (e: FocusEvent): void => {
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target) lastFocusRef.current = { el: target, ring: hasRing(target) };
    };
    root.addEventListener('focusin', onFocusIn);
    return () => root.removeEventListener('focusin', onFocusIn);
  }, [hasPanel, rootRef]);

  const restoreFocus = useCallback(
    (ring: boolean): void => {
      const { el } = openerRef.current;
      const fallback = (findTarget(keptAbout) as HTMLElement | null) ?? addRef.current;
      const validOpener = isRealElement(el) && el.isConnected && !el.closest('[inert]') ? el : null;
      const target = validOpener ?? fallback;
      target?.focus({ preventScroll: true, focusVisible: ring });
    },
    [addRef, findTarget, keptAbout],
  );

  // Move focus into the panel on keyboard open, and restore it when closing starts.
  useLayoutEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = hasPanel;
    if (wasOpen === hasPanel) return;

    if (hasPanel) {
      restoreOnUnmountRef.current = false;
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const opener = isRealElement(active) ? { el: active, ring: hasRing(active) } : lastFocusRef.current;
      openerRef.current = opener;
      if (opener.ring) {
        const content = contentRef.current;
        const input = content?.querySelector<HTMLInputElement>('.nk-spn__input');
        if (input) {
          input.focus({ preventScroll: true });
          input.select();
        } else {
          const section = content?.querySelector<HTMLElement>('.nk-spn') ?? content;
          section?.focus({ preventScroll: true });
        }
      }
      return;
    }

    const at = document.activeElement;
    const inPanel = !!contentRef.current && !!at && contentRef.current.contains(at);
    if (inPanel || focusIsLost()) {
      const useRing = openerRef.current.ring || hasRing(at);
      openerRef.current.ring = useRing;
      restoreOnUnmountRef.current = true;
      restoreFocus(useRing);
    }
  }, [hasPanel, contentRef, restoreFocus]);

  // If the sticky wrapper around the add button unmounts when closing finishes, keep focus on the unwrapped button.
  useLayoutEffect(() => {
    const wasThere = wasThereRef.current;
    wasThereRef.current = isThere;
    if (!wasThere || isThere || !restoreOnUnmountRef.current) return;
    restoreOnUnmountRef.current = false;
    if (!focusIsLost()) return;
    restoreFocus(openerRef.current.ring);
  }, [isThere, restoreFocus]);

  // Escape inside the pill (React bubble so inner rename Escape runs first).
  const onRootKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (!latestRef.current.hasPanel || !latestRef.current.onPanelClose) return;
    if (!isEscape(event.nativeEvent) || hasLayers()) return;
    spendEscape(event);
    spendEscape(event.nativeEvent);
    latestRef.current.onPanelClose();
  }, []);

  // Escape when focus is nowhere (capture phase, yielding to any layer on top).
  useEffect(() => {
    if (!hasPanel || !onPanelClose) return;
    const onWindowKeyDown = (event: KeyboardEvent): void => {
      if (!isEscape(event) || hasLayers()) return;
      if (!focusIsLost()) return;
      spendEscape(event);
      latestRef.current.onPanelClose?.();
    };
    window.addEventListener('keydown', onWindowKeyDown, true);
    return () => window.removeEventListener('keydown', onWindowKeyDown, true);
  }, [hasPanel, onPanelClose]);

  return onRootKeyDown;
}
