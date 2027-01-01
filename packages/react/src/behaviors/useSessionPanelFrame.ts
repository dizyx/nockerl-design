/**
 * useSessionPanelFrame.ts: owns the movement, peak tracking, viewport height cap, focus handoff and Escape handling
 * for the panel that opens out of NockerlSessionChipsBar.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode, RefObject } from 'react';
import type { Kept } from '../kept.js';
import {
  clampedTipX,
  DEFAULT_FREE_BELOW,
  lineOpacity,
  PANEL_CLOSE,
  PANEL_MAX_WIDTH,
  PANEL_OPEN,
  PANEL_SWITCH,
  PANEL_WIDE,
  panelCorner,
  panelOpacity,
  peakPath,
  runsOpacity,
} from '../sessionPanelMovement.js';
import type { NockerlSession } from '../sessions.js';
import { isStill, play, pull, wantsLessMotion, type Moving } from '../spring.js';
import { useSessionPanelKeys } from './useSessionPanelKeys.js';

/** Width cap of the closed pill from 600 on. */
const CLOSED_PILL_MAX = 680;
const MIN_OPEN_PIXELS = 120;

export interface SessionPanelFrameOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  toolsRef: RefObject<HTMLSpanElement | null>;
  addRef: RefObject<HTMLButtonElement | null>;
  frameRef: RefObject<HTMLDivElement | null>;
  lineWrapRef: RefObject<HTMLDivElement | null>;
  lineRef: RefObject<SVGSVGElement | null>;
  peakPathRef: RefObject<SVGPathElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  seen: readonly Kept<NockerlSession>[];
  hasAdd: boolean;
  hasRunsOn: boolean;
  panel: ReactNode;
  panelAbout: string | undefined;
  onPanelClose: (() => void) | undefined;
  panelFreeBelow: number | undefined;
  bringsIntoView: (at: number, atOnce?: boolean) => void;
  syncHold: (p: number) => void;
}

export interface SessionPanelFrameState {
  hasPanel: boolean;
  /** True while the panel is open or animating closed. */
  isThere: boolean;
  /** The current panel content, or the last one kept visible while closing. */
  shownPanel: ReactNode;
  /** React keydown handler for the pill root to catch Escape from inside. */
  onRootKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
}

const isPresent = (node: ReactNode): boolean => node !== undefined && node !== null && node !== false;

export function useSessionPanelFrame({
  rootRef,
  scrollRef,
  toolsRef,
  addRef,
  frameRef,
  lineWrapRef,
  lineRef,
  peakPathRef,
  contentRef,
  seen,
  hasAdd,
  hasRunsOn,
  panel,
  panelAbout,
  onPanelClose,
  panelFreeBelow = DEFAULT_FREE_BELOW,
  bringsIntoView,
  syncHold,
}: SessionPanelFrameOptions): SessionPanelFrameState {
  const hasPanel = isPresent(panel);
  const [keptPanel, setKeptPanel] = useState<ReactNode>(() => (hasPanel ? panel : null));
  const [keptAbout, setKeptAbout] = useState<string | undefined>(panelAbout);

  if (hasPanel && panel !== keptPanel) setKeptPanel(panel);
  if (hasPanel && panelAbout !== keptAbout) setKeptAbout(panelAbout);

  const isThere = hasPanel || keptPanel !== null;
  const activeAbout = hasPanel ? panelAbout : keptAbout;

  // Refs for latest callbacks and state inside RAF / event handlers.
  const latestRef = useRef({ onPanelClose, hasPanel, activeAbout, seen, hasAdd, panelFreeBelow, bringsIntoView, syncHold });
  useLayoutEffect(() => {
    latestRef.current = { onPanelClose, hasPanel, activeAbout, seen, hasAdd, panelFreeBelow, bringsIntoView, syncHold };
  });

  // Measured width of the pill while closed (used as starting width when opening).
  const closedWidthRef = useRef(0);
  // Open/close spring state (0 = closed, 1 = open). Starts at rest on initial mount.
  const openPRef = useRef<Moving>({ at: hasPanel ? 1 : 0, speed: 0 });
  const openTargetRef = useRef<0 | 1>(hasPanel ? 1 : 0);
  const openGeomRef = useRef({ closedW: 0, openW: 0, avail: 0, targetH: 0, borderX: 3 });
  const stopOpenRef = useRef<(() => void) | undefined>(undefined);

  // Peak X spring state.
  const peakRef = useRef<Moving>({ at: 0, speed: 0 });
  const hasPeakRef = useRef(false);
  const prevAboutRef = useRef<string | undefined>(panelAbout);
  const stopPeakRef = useRef<(() => void) | undefined>(undefined);

  const firstScrollRef = useRef(true);

  /** Finds the target chip or add/close button for the current `panelAbout`. */
  const findTarget = useCallback((about: string | undefined): Element | null => {
    if (about === undefined) return null;
    if (about === 'new') return addRef.current;
    const row = scrollRef.current?.firstElementChild;
    if (!row) return null;
    const list = latestRef.current.seen;
    let idx = list.findIndex(({ item, gone }) => item.id === about && !gone);
    if (idx < 0) idx = list.findIndex(({ item }) => item.id === about);
    return idx >= 0 ? (row.children[idx] ?? null) : null;
  }, [addRef, scrollRef]);

  /** Measures the current line width and desired peak tip X. */
  const measurePeak = useCallback((about: string | undefined): { width: number; tipX: number | undefined } => {
    const line = lineRef.current;
    const scroll = scrollRef.current;
    if (!line || !scroll) return { width: 0, tipX: undefined };
    const lineRect = line.getBoundingClientRect();
    const width = lineRect.width;
    if (width <= 0) return { width: 0, tipX: undefined };
    const target = findTarget(about);
    if (!target) return { width, tipX: undefined };
    const targetRect = target.getBoundingClientRect();
    const scrollRect = scroll.getBoundingClientRect();
    const center = targetRect.left + targetRect.width / 2;
    return { width, tipX: clampedTipX(center, scrollRect.left, scrollRect.right, lineRect.left, width) };
  }, [findTarget, lineRef, scrollRef]);

  /** Writes the SVG path for the divider line. */
  const drawPeak = useCallback((tipOverride?: number): void => {
    const path = peakPathRef.current;
    if (!path) return;
    const { width, tipX } = measurePeak(latestRef.current.activeAbout);
    if (width <= 0) return;
    const tip = tipOverride !== undefined ? tipOverride : tipX;
    if (tip !== undefined && tipOverride === undefined) {
      peakRef.current.at = tip;
      peakRef.current.speed = 0;
      hasPeakRef.current = true;
    }
    path.setAttribute('d', peakPath(width, tip));
  }, [measurePeak, peakPathRef]);

  /** Computes the live closed width of the pill from the row, tools and edges as they stand right now. */
  const computeLiveClosedWidth = useCallback((avail: number, borderX: number): number => {
    const cap = avail > 0 ? avail : window.innerWidth;
    if (window.innerWidth < PANEL_WIDE) return cap;
    const row = scrollRef.current?.firstElementChild as HTMLElement | null;
    if (!row) return Math.min(cap, CLOSED_PILL_MAX);
    let rowW = row.getBoundingClientRect().width;
    if (rowW <= 0) return Math.min(cap, CLOSED_PILL_MAX);
    if (!latestRef.current.hasAdd) {
      const addWrap = addRef.current?.parentElement;
      if (addWrap && addWrap.parentElement === row) {
        const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
        rowW -= addWrap.getBoundingClientRect().width + (row.children.length > 1 ? gap : 0);
      }
    }
    const toolsW = toolsRef.current?.getBoundingClientRect().width ?? 0;
    const natural = borderX + Math.max(0, rowW) + (toolsW > 0 ? 4 + toolsW : 0);
    return Math.min(cap, CLOSED_PILL_MAX, natural);
  }, [addRef, scrollRef, toolsRef]);

  /** Computes the maximum frame height so the panel ends `panelFreeBelow` above `window.visualViewport`. */
  const computeMaxFrameHeight = useCallback((): number | undefined => {
    const root = rootRef.current;
    const frame = frameRef.current;
    if (!root || !frame) return undefined;
    if (root.getClientRects().length === 0) return undefined;
    const vv = window.visualViewport;
    const viewBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    if (viewBottom <= 0) return undefined;
    const frameTop = frame.getBoundingClientRect().top;
    const borderBottom = parseFloat(getComputedStyle(root).borderBottomWidth) || 1.5;
    return Math.max(0, Math.floor(viewBottom - latestRef.current.panelFreeBelow - frameTop - borderBottom));
  }, [frameRef, rootRef]);

  const applyMaxHeight = useCallback((): number | undefined => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    const maxH = computeMaxFrameHeight();
    if (maxH !== undefined) frame.style.maxHeight = `${maxH}px`;
    return maxH;
  }, [computeMaxFrameHeight, frameRef]);

  /** Writes the single 0..1 open progress to CSS custom properties, lower-label fade, and row sticky hold. */
  const applyProgress = useCallback((p: number): void => {
    const root = rootRef.current;
    const clamped = Math.min(1, Math.max(0, p));
    if (root) {
      root.style.setProperty('--nk-scb-open', clamped.toFixed(4));
      const runsOp = runsOpacity(clamped);
      root.style.setProperty('--nk-scb-runs-op', runsOp.toFixed(3));
      if (runsOp < 0.005) root.setAttribute('data-runs-gone', '');
      else root.removeAttribute('data-runs-gone');
    }
    latestRef.current.syncHold(clamped);
  }, [rootRef]);

  // Keep the lower runsOn label unreachable while the panel is open.
  useLayoutEffect(() => {
    const runsEl = rootRef.current?.querySelector<HTMLElement>(':scope > .nk-edge--lower');
    if (runsEl) runsEl.inert = hasPanel;
  }, [hasPanel, hasRunsOn, isThere, rootRef]);

  // Measure closed pill width while closed, and clear root inline styles synchronously once the panel unmounts.
  useLayoutEffect(() => {
    if (isThere) return;
    const root = rootRef.current;
    if (!root) return;
    root.removeAttribute('data-panel-moves');
    root.removeAttribute('data-runs-gone');
    root.style.width = '';
    root.style.borderRadius = '';
    root.style.removeProperty('--nk-scb-open');
    root.style.removeProperty('--nk-scb-runs-op');
    latestRef.current.syncHold(0);
    const record = (): void => {
      const w = root.getBoundingClientRect().width;
      if (w > 0) closedWidthRef.current = w;
    };
    record();
    if (typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(record);
    ro.observe(root);
    return () => ro.disconnect();
  }, [isThere, rootRef]);

  // Main open / close spring lifecycle.
  useLayoutEffect(() => {
    const prevTarget = openTargetRef.current;
    const nextTarget: 0 | 1 = hasPanel ? 1 : 0;
    openTargetRef.current = nextTarget;

    if (!isThere) return;

    const root = rootRef.current;
    const frame = frameRef.current;
    const lineWrap = lineWrapRef.current;
    const content = contentRef.current;
    if (!root || !frame || !lineWrap || !content) return;

    // Already at rest (initial mount open, or re-render while open).
    if (prevTarget === nextTarget && !stopOpenRef.current) {
      applyProgress(nextTarget);
      applyMaxHeight();
      drawPeak();
      return;
    }

    stopOpenRef.current?.();
    stopOpenRef.current = undefined;

    const csRoot = getComputedStyle(root);
    const rawBorderX = root.offsetWidth - root.clientWidth;
    const borderX = rawBorderX > 0 ? rawBorderX : (parseFloat(csRoot.borderLeftWidth) || 1.5) + (parseFloat(csRoot.borderRightWidth) || 1.5);
    const parent = root.parentElement;
    const csParent = parent ? getComputedStyle(parent) : null;
    const avail = parent
      ? parent.clientWidth - (parseFloat(csParent!.paddingLeft) || 0) - (parseFloat(csParent!.paddingRight) || 0)
      : window.innerWidth;
    const openW = avail > 0 ? Math.min(avail, PANEL_MAX_WIDTH) : PANEL_MAX_WIDTH;
    const closedW = nextTarget === 0
      ? computeLiveClosedWidth(avail, borderX)
      : closedWidthRef.current > 0
        ? closedWidthRef.current
        : computeLiveClosedWidth(avail, borderX);

    const maxH = applyMaxHeight();

    // Measure final open height at final open width (avoids mid-animation container-query jumps).
    const prevTargetH = openGeomRef.current.targetH;
    let targetH = prevTargetH;
    if (nextTarget === 1 || targetH <= 0) {
      const prevH = frame.style.height;
      const prevContentW = content.style.width;
      const prevOverflow = frame.style.overflow;
      frame.style.height = 'auto';
      frame.style.overflow = '';
      if (openW > borderX) content.style.width = `${(openW - borderX).toFixed(2)}px`;
      const measuredH = frame.getBoundingClientRect().height || frame.scrollHeight;
      targetH = maxH !== undefined ? Math.min(measuredH, maxH) : measuredH;
      frame.style.height = prevH;
      frame.style.overflow = prevOverflow;
      content.style.width = prevContentW;
      if (nextTarget === 1 && openPRef.current.at > 0.01 && prevTargetH > 0 && targetH > 0 && Math.abs(targetH - prevTargetH) > 1) {
        openPRef.current.at = Math.min(1, (prevTargetH * openPRef.current.at) / targetH);
      }
    }

    // If closing from rest, capture current live dimensions.
    if (nextTarget === 0 && openPRef.current.at >= 0.99) {
      const liveH = frame.getBoundingClientRect().height;
      if (liveH > 0) targetH = liveH;
      const liveW = root.getBoundingClientRect().width;
      if (liveW > 0) openGeomRef.current.openW = liveW;
    }

    openGeomRef.current = {
      closedW,
      openW: nextTarget === 0 && openGeomRef.current.openW > 0 ? openGeomRef.current.openW : openW,
      avail,
      targetH,
      borderX,
    };

    const rest = (): void => {
      stopOpenRef.current = undefined;
      openPRef.current = { at: nextTarget, speed: 0 };
      if (nextTarget === 1) {
        root.removeAttribute('data-panel-moves');
        root.style.width = '';
        root.style.borderRadius = '';
        frame.style.height = '';
        frame.style.overflow = '';
        lineWrap.style.opacity = '';
        content.style.width = '';
        content.style.opacity = '';
        applyProgress(1);
        applyMaxHeight();
        drawPeak();
      } else {
        // Hold the panel collapsed until React unmounts the frame, so no single frame can flash full height.
        frame.style.height = '0px';
        frame.style.overflow = 'clip';
        lineWrap.style.opacity = '0';
        content.style.opacity = '0';
        const finalClosedW = computeLiveClosedWidth(openGeomRef.current.avail, openGeomRef.current.borderX);
        if (window.innerWidth >= PANEL_WIDE && finalClosedW > 0) root.style.width = `${finalClosedW.toFixed(2)}px`;
        root.style.borderRadius = `${panelCorner(0).toFixed(2)}px`;
        applyProgress(0);
        hasPeakRef.current = false;
        setKeptPanel(null);
      }
    };

    if (wantsLessMotion()) {
      rest();
      return;
    }

    const spring = nextTarget === 1 ? PANEL_OPEN : PANEL_CLOSE;
    const geom = openGeomRef.current;
    const pixels = Math.max(geom.targetH, Math.abs(geom.openW - geom.closedW), MIN_OPEN_PIXELS);

    root.setAttribute('data-panel-moves', '');
    // Lock inner content width during transition so layout does not jump across 600px.
    if (geom.openW > geom.borderX) content.style.width = `${(geom.openW - geom.borderX).toFixed(2)}px`;

    const paint = (): void => {
      const p = Math.max(0, openPRef.current.at);
      const targetClosedW = nextTarget === 0 ? computeLiveClosedWidth(geom.avail, geom.borderX) : geom.closedW;
      if (Math.abs(geom.openW - targetClosedW) > 0.5) {
        root.style.width = `${(targetClosedW + (geom.openW - targetClosedW) * p).toFixed(2)}px`;
      } else if (nextTarget === 0 && window.innerWidth >= PANEL_WIDE && targetClosedW > 0) {
        root.style.width = `${targetClosedW.toFixed(2)}px`;
      }
      root.style.borderRadius = `${panelCorner(p).toFixed(2)}px`;
      const cap = computeMaxFrameHeight();
      const h = cap !== undefined ? Math.min(cap, geom.targetH * p) : geom.targetH * p;
      frame.style.height = `${Math.max(0, h).toFixed(2)}px`;
      frame.style.overflow = 'clip';
      lineWrap.style.opacity = lineOpacity(p).toFixed(3);
      content.style.opacity = panelOpacity(p).toFixed(3);
      applyProgress(p);
      if (!stopPeakRef.current) drawPeak();
    };

    paint();
    stopOpenRef.current = play(
      () => {
        pull(openPRef.current, nextTarget, spring);
        return isStill(openPRef.current, nextTarget, pixels);
      },
      paint,
      rest,
    );
  }, [hasPanel, isThere, applyMaxHeight, applyProgress, computeLiveClosedWidth, computeMaxFrameHeight, drawPeak, contentRef, frameRef, lineWrapRef, rootRef]);

  // Stop springs on unmount.
  useEffect(() => {
    return () => {
      stopOpenRef.current?.();
      stopPeakRef.current?.();
    };
  }, []);

  // Scroll the target session into view when opening or when panelAbout changes.
  useLayoutEffect(() => {
    const isFirst = firstScrollRef.current;
    firstScrollRef.current = false;
    if (!hasPanel || !panelAbout || panelAbout === 'new') return;
    const idx = seen.findIndex(({ item, gone }) => item.id === panelAbout && !gone);
    if (idx < 0) return;
    bringsIntoView(idx, isFirst);
  }, [hasPanel, panelAbout, seen, bringsIntoView]);

  // Peak animation when panelAbout changes while open, and instant tracking on scroll / resize / fonts / row changes.
  useLayoutEffect(() => {
    if (!isThere) {
      prevAboutRef.current = panelAbout;
      return;
    }
    const aboutChanged = prevAboutRef.current !== activeAbout;
    prevAboutRef.current = activeAbout;

    if (aboutChanged && hasPanel && hasPeakRef.current && !wantsLessMotion()) {
      stopPeakRef.current?.();
      stopPeakRef.current = undefined;
      const startTarget = measurePeak(activeAbout).tipX;
      if (startTarget !== undefined) {
        stopPeakRef.current = play(
          () => {
            const live = measurePeak(latestRef.current.activeAbout).tipX;
            if (live === undefined) return true;
            pull(peakRef.current, live, PANEL_SWITCH);
            return isStill(peakRef.current, live, 1);
          },
          () => drawPeak(peakRef.current.at),
          () => {
            stopPeakRef.current = undefined;
            drawPeak();
          },
        );
      }
    } else if (!stopPeakRef.current) {
      drawPeak();
    }
  }, [isThere, hasPanel, activeAbout, panelAbout, seen, measurePeak, drawPeak]);

  // Watch scroll, resize, visualViewport, and fonts while the panel is present.
  useEffect(() => {
    if (!isThere) return;
    const scroll = scrollRef.current;
    const line = lineRef.current;
    const root = rootRef.current;
    const update = (): void => {
      applyMaxHeight();
      if (!stopPeakRef.current) drawPeak();
    };
    scroll?.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : undefined;
    if (ro) {
      if (scroll) ro.observe(scroll);
      if (scroll?.firstElementChild) ro.observe(scroll.firstElementChild);
      if (line) ro.observe(line);
      if (root) ro.observe(root);
    }
    let alive = true;
    void document.fonts?.ready?.then(() => {
      if (alive) update();
    });
    return () => {
      alive = false;
      scroll?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      ro?.disconnect();
    };
  }, [isThere, applyMaxHeight, drawPeak, lineRef, rootRef, scrollRef]);

  const onRootKeyDown = useSessionPanelKeys({
    addRef,
    contentRef,
    hasPanel,
    keptAbout,
    onPanelClose,
    findTarget,
  });

  return {
    hasPanel,
    isThere,
    shownPanel: hasPanel ? panel : keptPanel,
    onRootKeyDown,
  };
}
