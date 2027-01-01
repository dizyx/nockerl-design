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
  addRef: RefObject<HTMLButtonElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  hasPanel: boolean;
  keptAbout: string | undefined;
  onPanelClose: (() => void) | undefined;
  findTarget: (about: string | undefined) => Element | null;
}

const isRealElement = (el: HTMLElement | null): el is HTMLElement =>
  !!el && el !== document.body && el !== document.documentElement;

export function useSessionPanelKeys({
  addRef,
  contentRef,
  hasPanel,
  keptAbout,
  onPanelClose,
  findTarget,
}: SessionPanelKeysOptions): (event: ReactKeyboardEvent<HTMLDivElement>) => void {
  const openerRef = useRef<{ el: HTMLElement | null; ring: boolean }>({ el: null, ring: false });
  const wasOpenRef = useRef(hasPanel);
  const latestRef = useRef({ hasPanel, onPanelClose });

  useLayoutEffect(() => {
    latestRef.current = { hasPanel, onPanelClose };
  });

  // Move focus into the panel on keyboard open, and restore it when closing starts.
  useLayoutEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = hasPanel;
    if (wasOpen === hasPanel) return;

    if (hasPanel) {
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const opener = isRealElement(active) ? { el: active, ring: hasRing(active) } : { el: null, ring: false };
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
      const { el } = openerRef.current;
      const fallback = (findTarget(keptAbout) as HTMLElement | null) ?? addRef.current;
      const validOpener = isRealElement(el) && el.isConnected && !el.closest('[inert]') ? el : null;
      (validOpener ?? fallback)?.focus({ preventScroll: true, focusVisible: useRing });
    }
  }, [hasPanel, addRef, contentRef, findTarget, keptAbout]);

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
