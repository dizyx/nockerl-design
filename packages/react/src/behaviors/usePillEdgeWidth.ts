/**
 * usePillEdgeWidth.ts: keeps a closed NockerlSessionChipsBar wide enough for its widest visible edge label
 * (label + 35px on each side), capped at the room it has, and animates smoothly when the label changes.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { PANEL_MAX_WIDTH, PANEL_WIDE } from '../sessionPanelMovement.js';
import { availableWidth, CLOSED_PILL_MAX, EDGE_SHOULDER, pillWidthForEdge } from '../sessionPanelSizes.js';
import { isStill, play, pull, wantsLessMotion, type Moving } from '../spring.js';
import { UNFOLDS } from '../unfolds.js';

export interface PillEdgeWidthOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  toolsRef: RefObject<HTMLSpanElement | null>;
  isThere: boolean;
  /** Key that changes whenever the visible upper or lower edge label changes. */
  labelKey: string;
}

/** Natural unclamped width of one edge label, even when currently clamped with ellipsis. */
function naturalLabelWidth(el: HTMLElement | null): number {
  if (!el) return 0;
  const w = el.getBoundingClientRect().width;
  if (w <= 0) return 0;
  const words = el.querySelector<HTMLElement>('.nk-edge__words');
  const cut = words ? Math.max(0, words.scrollWidth - words.clientWidth) : 0;
  return w + cut;
}

/** Widest visible edge label width (excluding an upper label that stands beside the page). */
export function widestEdgeLabel(root: HTMLElement | null): number {
  if (!root) return 0;
  const upper = root.querySelector<HTMLElement>(':scope > .nk-edge--upper:not(.nk-edge--away) > .nk-edge__label');
  const lower = root.querySelector<HTMLElement>(':scope > .nk-edge--lower > .nk-edge__label');
  return Math.max(naturalLabelWidth(upper), naturalLabelWidth(lower));
}

function measureContentWidth(root: HTMLElement, scroll: HTMLElement | null, tools: HTMLElement | null): number {
  const row = scroll?.firstElementChild as HTMLElement | null;
  const rowW = row?.getBoundingClientRect().width ?? 0;
  const toolsW = tools?.getBoundingClientRect().width ?? 0;
  const cs = getComputedStyle(root);
  const rawBorderX = root.offsetWidth - root.clientWidth;
  const borderX = rawBorderX > 0 ? rawBorderX : (parseFloat(cs.borderLeftWidth) || 1.5) + (parseFloat(cs.borderRightWidth) || 1.5);
  return borderX + rowW + (toolsW > 0 ? 4 + toolsW : 0);
}

/**
 * Sets `--nk-edge-cap` to the pill's available room and `--nk-scb-edge-w` when the widest visible edge label
 * needs more width than the chips and tools. Returns a live reader for the closed minimum width needed by labels.
 */
export function usePillEdgeWidth({ rootRef, scrollRef, toolsRef, isThere, labelKey }: PillEdgeWidthOptions): () => number {
  const initializedRef = useRef(false);
  const wasPanelOrNarrowRef = useRef(false);
  const prevCapRef = useRef(0);
  const prevForLabelRef = useRef(0);
  const targetRef = useRef(0);
  const forLabelRef = useRef(0);
  const movingRef = useRef<Moving>({ at: 0, speed: 0 });
  const stopRef = useRef<(() => void) | undefined>(undefined);
  const syncRef = useRef<(snap: boolean) => void>(() => {});

  const edgeWidthNow = useCallback((): number => {
    const labelW = widestEdgeLabel(rootRef.current);
    return labelW > 0 ? labelW + 2 * EDGE_SHOULDER : 0;
  }, [rootRef]);

  const sync = useCallback((forceSnap: boolean): void => {
    const root = rootRef.current;
    if (!root) return;
    const avail = availableWidth(root);
    if (avail <= 0 || root.getClientRects().length === 0) return;

    const isNarrow = window.innerWidth < PANEL_WIDE;
    const cap = isNarrow ? avail : Math.min(avail, isThere ? PANEL_MAX_WIDTH : CLOSED_PILL_MAX);
    if (cap > 0) root.style.setProperty('--nk-edge-cap', `${cap.toFixed(2)}px`);

    const labelW = widestEdgeLabel(root);
    const forLabel = labelW > 0 ? Math.min(cap, labelW + 2 * EDGE_SHOULDER) : 0;
    forLabelRef.current = forLabel;

    if (isNarrow || isThere) {
      stopRef.current?.();
      stopRef.current = undefined;
      root.style.removeProperty('--nk-scb-edge-w');
      wasPanelOrNarrowRef.current = true;
      prevCapRef.current = cap;
      prevForLabelRef.current = forLabel;
      return;
    }

    const chipsW = measureContentWidth(root, scrollRef.current, toolsRef.current);
    const targetW = pillWidthForEdge(chipsW, labelW, cap);
    const capChanged = prevCapRef.current > 0 && Math.abs(cap - prevCapRef.current) > 0.5;
    const labelChanged = Math.abs(forLabel - prevForLabelRef.current) > 0.5;
    const mustSnap = forceSnap || !initializedRef.current || wasPanelOrNarrowRef.current || capChanged || wantsLessMotion();

    initializedRef.current = true;
    wasPanelOrNarrowRef.current = false;
    prevCapRef.current = cap;
    prevForLabelRef.current = forLabel;
    targetRef.current = targetW;

    const applyRest = (desiredForLabel: number, currentChipsW: number): void => {
      if (desiredForLabel > currentChipsW + 0.5) root.style.setProperty('--nk-scb-edge-w', `${desiredForLabel.toFixed(2)}px`);
      else root.style.removeProperty('--nk-scb-edge-w');
    };

    if (mustSnap) {
      stopRef.current?.();
      stopRef.current = undefined;
      movingRef.current = { at: targetW, speed: 0 };
      applyRest(forLabel, chipsW);
      return;
    }

    if (!labelChanged) {
      if (!stopRef.current) {
        movingRef.current = { at: targetW, speed: 0 };
        applyRest(forLabel, chipsW);
      }
      return;
    }

    if (!stopRef.current) {
      const liveW = root.getBoundingClientRect().width;
      movingRef.current = { at: liveW > 0 ? liveW : targetW, speed: 0 };
    }

    if (Math.abs(targetW - movingRef.current.at) <= 0.5) {
      stopRef.current?.();
      stopRef.current = undefined;
      movingRef.current = { at: targetW, speed: 0 };
      applyRest(forLabel, chipsW);
      return;
    }

    if (!stopRef.current) {
      const paint = (): void => {
        const cur = rootRef.current;
        if (!cur) return;
        cur.style.setProperty('--nk-scb-edge-w', `${Math.max(0, movingRef.current.at).toFixed(2)}px`);
      };
      const end = (): void => {
        stopRef.current = undefined;
        const cur = rootRef.current;
        if (!cur) return;
        const liveChips = measureContentWidth(cur, scrollRef.current, toolsRef.current);
        movingRef.current = { at: targetRef.current, speed: 0 };
        applyRest(forLabelRef.current, liveChips);
      };
      paint();
      stopRef.current = play(
        () => {
          const cur = rootRef.current;
          if (!cur) return true;
          const liveAvail = availableWidth(cur);
          const liveCap = Math.min(liveAvail, CLOSED_PILL_MAX);
          const liveChips = measureContentWidth(cur, scrollRef.current, toolsRef.current);
          const liveTarget = Math.min(liveCap, Math.max(liveChips, forLabelRef.current));
          targetRef.current = liveTarget;
          pull(movingRef.current, liveTarget, UNFOLDS);
          return isStill(movingRef.current, liveTarget, 1);
        },
        paint,
        end,
      );
    }
  }, [isThere, rootRef, scrollRef, toolsRef]);

  syncRef.current = sync;

  useLayoutEffect(() => {
    sync(false);
  }, [sync, labelKey, isThere]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onResize = (): void => syncRef.current(true);
    window.addEventListener('resize', onResize);
    let alive = true;
    void document.fonts?.ready?.then(() => {
      if (alive) syncRef.current(true);
    });
    return () => {
      alive = false;
      window.removeEventListener('resize', onResize);
    };
  }, [rootRef]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(() => syncRef.current(false));
    if (root.parentElement) ro.observe(root.parentElement);
    for (const el of root.querySelectorAll(':scope > .nk-edge > .nk-edge__label')) ro.observe(el);
    return () => ro.disconnect();
  }, [rootRef, labelKey]);

  useEffect(() => () => stopRef.current?.(), []);

  return edgeWidthNow;
}
