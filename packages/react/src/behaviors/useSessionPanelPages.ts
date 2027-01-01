/**
 * useSessionPanelPages.ts: moves smoothly between named pages inside NockerlSessionPanel.
 * Height transitions with stiffness 380 and damping 0.9; the old page fades out by 1/3 and the new page
 * fades in from 40 percent on so both are never seen at once. At rest, height is auto so inner fields that
 * grow by themselves resize the panel directly without a second animation.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { pageOpacities, PANEL_SWITCH } from '../sessionPanelMovement.js';
import { isStill, play, pull, wantsLessMotion, type Moving } from '../spring.js';

/** Minimum pixel scale so equal-height pages still fade through the full spring. */
const SWITCH_MIN_PIXELS = 120;

export interface SessionPanelPagesOptions {
  page: string | undefined;
  children: ReactNode;
  bodyRef: RefObject<HTMLDivElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  currentRef: RefObject<HTMLDivElement | null>;
  leavingRef: RefObject<HTMLDivElement | null>;
}

export function useSessionPanelPages({
  page,
  children,
  bodyRef,
  stageRef,
  currentRef,
  leavingRef,
}: SessionPanelPagesOptions): { leavingNode: ReactNode | null; isTransitioning: boolean } {
  const [pages, setPages] = useState<{
    key: string | undefined;
    leaving: { key: string | undefined; node: ReactNode } | null;
  }>({ key: page, leaving: null });

  const lastContentRef = useRef<{ key: string | undefined; node: ReactNode }>({ key: page, node: children });
  const switchProgressRef = useRef(1);
  const stopSwitchRef = useRef<(() => void) | undefined>(undefined);

  if (pages.key !== page) {
    const visibleLeaving = switchProgressRef.current < 1 / 3 && pages.leaving ? pages.leaving : lastContentRef.current;
    setPages({
      key: page,
      leaving: wantsLessMotion() ? null : visibleLeaving,
    });
  }

  useLayoutEffect(() => {
    lastContentRef.current = { key: page, node: children };
  });

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const currentEl = currentRef.current;
    const leavingEl = leavingRef.current;
    stopSwitchRef.current?.();
    stopSwitchRef.current = undefined;

    if (bodyRef.current) bodyRef.current.scrollTop = 0;

    if (!pages.leaving || !stage || !currentEl || !leavingEl || wantsLessMotion()) {
      switchProgressRef.current = 1;
      if (stage) {
        stage.style.height = '';
        stage.style.overflow = '';
      }
      if (currentEl) {
        currentEl.style.opacity = '';
        currentEl.style.visibility = '';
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
      currentEl.style.opacity = newOpacity.toFixed(3);
      currentEl.style.visibility = newOpacity > 0 ? 'visible' : 'hidden';
    };

    const rest = (): void => {
      stopSwitchRef.current = undefined;
      switchProgressRef.current = 1;
      stage.style.height = '';
      stage.style.overflow = '';
      currentEl.style.opacity = '';
      currentEl.style.visibility = '';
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
  }, [pages.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return { leavingNode: pages.leaving ? pages.leaving.node : null, isTransitioning: pages.leaving !== null };
}
