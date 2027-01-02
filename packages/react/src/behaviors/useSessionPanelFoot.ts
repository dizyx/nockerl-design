/**
 * useSessionPanelFoot.ts: measures the sticky foot of NockerlSessionPanel so the scroll container keeps enough
 * bottom scroll padding, and nudges scrollTop whenever a focused field or a growing text area would slide behind it.
 */
import { useEffect, useLayoutEffect } from 'react';
import type { RefObject } from 'react';

/** Breathing room above the sticky foot so a focused field and its focus ring stay clear. */
const FOOT_CLEARANCE = 8;

export interface SessionPanelFootOptions {
  hasFoot: boolean;
  visitId: number;
  bodyRef: RefObject<HTMLDivElement | null>;
  currentRef: RefObject<HTMLDivElement | null>;
}

export function useSessionPanelFoot({
  hasFoot,
  visitId,
  bodyRef,
  currentRef,
}: SessionPanelFootOptions): void {
  // Keep --nk-spn-foot-h equal to the live height of the active page's foot so scroll-padding-bottom matches it.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    if (!hasFoot) {
      body.style.removeProperty('--nk-spn-foot-h');
      return;
    }
    const foot = currentRef.current?.querySelector<HTMLElement>(':scope > .nk-spn__foot');
    if (!foot) return;
    const sync = (): void => {
      const h = foot.offsetHeight;
      if (h > 0) body.style.setProperty('--nk-spn-foot-h', `${h}px`);
    };
    sync();
    if (typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(sync);
    ro.observe(foot);
    return () => ro.disconnect();
  }, [hasFoot, visitId, bodyRef, currentRef]);

  // Keep any focused field (and its cursor line while growing) above the sticky foot.
  useEffect(() => {
    const body = bodyRef.current;
    if (!body || !hasFoot) return;

    let observed: HTMLElement | null = null;
    let fieldObserver: ResizeObserver | undefined;
    let rafId = 0;

    const keepAbove = (target: HTMLElement, keepTop: boolean): void => {
      const foot = currentRef.current?.querySelector<HTMLElement>(':scope > .nk-spn__foot');
      if (!foot || !body.contains(target) || foot.contains(target) || target === currentRef.current) return;
      const bodyRect = body.getBoundingClientRect();
      const footRect = foot.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      if (footRect.height <= 0 || rect.height <= 0) return;
      const limit = footRect.top - FOOT_CLEARANCE;
      if (rect.bottom <= limit) return;
      const over = rect.bottom - limit;
      const delta = keepTop ? Math.min(over, Math.max(0, rect.top - (bodyRect.top + FOOT_CLEARANCE))) : over;
      if (delta > 0.5) body.scrollTop += delta;
    };

    const watch = (target: HTMLElement | null): void => {
      if (observed === target) return;
      fieldObserver?.disconnect();
      observed = target;
      if (!target || typeof ResizeObserver !== 'function') return;
      fieldObserver = new ResizeObserver(() => {
        if (document.activeElement === target) keepAbove(target, false);
      });
      fieldObserver.observe(target);
    };

    const onFocusIn = (e: FocusEvent): void => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const foot = currentRef.current?.querySelector<HTMLElement>(':scope > .nk-spn__foot');
      if (foot?.contains(target) || target === currentRef.current) {
        watch(null);
        return;
      }
      watch(target);
      keepAbove(target, true);
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (document.activeElement === target) keepAbove(target, true);
      });
    };

    const onFocusOut = (): void => {
      watch(null);
    };

    const onInput = (e: Event): void => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      keepAbove(target, false);
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (document.activeElement === target) keepAbove(target, false);
      });
    };

    body.addEventListener('focusin', onFocusIn);
    body.addEventListener('focusout', onFocusOut);
    body.addEventListener('input', onInput);

    // If a field is already focused when foot mounts or visit changes, start watching it right away.
    const active = document.activeElement;
    if (active instanceof HTMLElement && body.contains(active)) {
      const foot = currentRef.current?.querySelector<HTMLElement>(':scope > .nk-spn__foot');
      if (!foot?.contains(active) && active !== currentRef.current) {
        watch(active);
        keepAbove(active, true);
      }
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      fieldObserver?.disconnect();
      body.removeEventListener('focusin', onFocusIn);
      body.removeEventListener('focusout', onFocusOut);
      body.removeEventListener('input', onInput);
    };
  }, [hasFoot, visitId, bodyRef, currentRef]);
}
