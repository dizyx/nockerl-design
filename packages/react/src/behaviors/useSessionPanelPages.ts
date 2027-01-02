/**
 * useSessionPanelPages.ts: moves smoothly between named pages inside NockerlSessionPanel.
 * Each page visit gets an incrementing numeric key so leaving pages keep their DOM/state while fading and
 * entering pages always mount fresh (even A -> B -> A mid-flight). Height transitions with stiffness 380 and
 * damping 0.9; the old page fades out by 1/3 and the new page fades in from 40 percent on so both are never
 * seen at once. When focus was in the old page, it moves to any autoFocus element in the new page or to the
 * page container itself.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { pageOpacities, PANEL_SWITCH } from '../sessionPanelMovement.js';
import { isStill, play, pull, wantsLessMotion, type Moving } from '../spring.js';

/** Minimum pixel scale so equal-height pages still fade through the full spring. */
const SWITCH_MIN_PIXELS = 120;

export interface SessionPanelPageSlot {
  id: number;
  key: string | undefined;
  node: ReactNode;
  hasFoot: boolean;
}

export interface SessionPanelPagesOptions {
  page: string | undefined;
  children: ReactNode;
  hasFoot: boolean;
  bodyRef: RefObject<HTMLDivElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  currentRef: RefObject<HTMLDivElement | null>;
  leavingRef: RefObject<HTMLDivElement | null>;
}

export interface SessionPanelPagesState {
  visitId: number;
  leaving: SessionPanelPageSlot | null;
  isTransitioning: boolean;
}

export function useSessionPanelPages({
  page,
  children,
  hasFoot,
  bodyRef,
  stageRef,
  currentRef,
  leavingRef,
}: SessionPanelPagesOptions): SessionPanelPagesState {
  const [pages, setPages] = useState<{
    visitId: number;
    key: string | undefined;
    leaving: SessionPanelPageSlot | null;
  }>({ visitId: 1, key: page, leaving: null });

  const lastContentRef = useRef<SessionPanelPageSlot>({ id: 1, key: page, node: children, hasFoot });
  const switchProgressRef = useRef(1);
  const stopSwitchRef = useRef<(() => void) | undefined>(undefined);
  const focusHandOffRef = useRef(false);

  if (pages.key !== page) {
    // Capture whether focus lived inside the old page BEFORE React commits inert onto the leaving wrapper.
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (active && bodyRef.current?.contains(active)) focusHandOffRef.current = true;
    const nextId = pages.visitId + 1;
    const visibleLeaving = switchProgressRef.current < 1 / 3 && pages.leaving ? pages.leaving : lastContentRef.current;
    setPages({
      visitId: nextId,
      key: page,
      leaving: wantsLessMotion() ? null : visibleLeaving,
    });
  }

  useLayoutEffect(() => {
    lastContentRef.current = { id: pages.visitId, key: page, node: children, hasFoot };
  });

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const currentEl = currentRef.current;
    const leavingEl = leavingRef.current;
    stopSwitchRef.current?.();
    stopSwitchRef.current = undefined;

    if (bodyRef.current) bodyRef.current.scrollTop = 0;

    // Move focus into the new page whenever focus was in the old page.
    if (focusHandOffRef.current) {
      focusHandOffRef.current = false;
      if (currentEl && !currentEl.contains(document.activeElement)) {
        const auto = currentEl.querySelector<HTMLElement>('[autofocus]');
        (auto ?? currentEl).focus({ preventScroll: true });
      }
    }

    if (!pages.leaving || !stage || !currentEl || !leavingEl || wantsLessMotion()) {
      switchProgressRef.current = 1;
      if (stage) {
        stage.style.height = '';
        stage.style.overflow = '';
      }
      if (currentEl) {
        currentEl.style.opacity = '';
        currentEl.style.pointerEvents = '';
      }
      if (pages.leaving) setPages((prev) => (prev.leaving ? { ...prev, leaving: null } : prev));
      return;
    }

    const fromH = stage.style.height ? parseFloat(stage.style.height) || leavingEl.offsetHeight : leavingEl.offsetHeight;
    const toH = currentEl.offsetHeight;
    const pixels = Math.max(Math.abs(toH - fromH), SWITCH_MIN_PIXELS);
    const moving: Moving = { at: 0, speed: 0 };

    const paint = (): void => {
      switchProgressRef.current = moving.at;
      const h = Math.max(0, fromH + (toH - fromH) * moving.at);
      stage.style.height = `${h.toFixed(2)}px`;
      stage.style.overflow = 'clip';
      const { oldOpacity, newOpacity } = pageOpacities(moving.at);
      leavingEl.style.opacity = oldOpacity.toFixed(3);
      leavingEl.style.visibility = oldOpacity > 0 ? 'visible' : 'hidden';
      // Keep entering page focusable (opacity + pointer-events, not visibility: hidden) while invisible on frame 0.
      currentEl.style.opacity = newOpacity.toFixed(3);
      currentEl.style.pointerEvents = newOpacity > 0 ? '' : 'none';
    };

    const rest = (): void => {
      stopSwitchRef.current = undefined;
      switchProgressRef.current = 1;
      stage.style.height = '';
      stage.style.overflow = '';
      currentEl.style.opacity = '';
      currentEl.style.pointerEvents = '';
      setPages((prev) => (prev.leaving ? { ...prev, leaving: null } : prev));
    };

    paint();
    stopSwitchRef.current = play(
      () => {
        pull(moving, 1, PANEL_SWITCH);
        return isStill(moving, 1, pixels);
      },
      paint,
      rest,
    );

    return () => {
      stopSwitchRef.current?.();
      stopSwitchRef.current = undefined;
    };
  }, [pages.visitId]); // eslint-disable-line react-hooks/exhaustive-deps

  return { visitId: pages.visitId, leaving: pages.leaving, isTransitioning: pages.leaving !== null };
}
