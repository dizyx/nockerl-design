/**
 * useForkFlight.ts: coordinates rows flying out of a closing session panel into their newly created chips in
 * NockerlSessionChipsBar. Drives the panel close, the pill slot opening, row scrolling, and every flying row
 * from one shared spring (95, 0.95) so nothing drifts, flashes, or appears twice.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import {
  chipContentOpacity,
  clamp01,
  FLYING_ATTR,
  FORK_FLIGHT,
  forkLineOpacity,
  interpolateFlightBox,
  mix,
  panelRestOpacity,
  resolveFlightTarget,
  rowContentOpacity,
  scrollTargetForNew,
  type Rect,
} from '../forkFlight.js';
import {
  applyEdgeClip,
  buildFlightItem,
  captureForkRows,
  cssNum,
  EDGE_FADE_PX,
  restoreChip,
  restoreOriginal,
  toRect,
  type BuiltFlightItem,
  type CapturedRow,
} from '../forkFlightDom.js';
import type { Kept } from '../kept.js';
import { PANEL_WIDE, panelCorner } from '../sessionPanelMovement.js';
import type { RowPiece } from '../sessionRow.js';
import type { NockerlSession } from '../sessions.js';
import { isStill, play, pull, wantsLessMotion, type Moving } from '../spring.js';

const MIN_FLIGHT_PIXELS = 120;

interface ActiveFlight {
  items: BuiltFlightItem[];
  layerEl: HTMLDivElement;
  stop: () => void;
  onFinish: () => void;
}

export interface ForkFlightStartArgs {
  root: HTMLDivElement;
  scroll: HTMLDivElement;
  tools: HTMLSpanElement | null;
  frame: HTMLDivElement;
  lineWrap: HTMLDivElement;
  content: HTMLDivElement;
  getSeen: () => readonly Kept<NockerlSession>[];
  openPRef: RefObject<Moving>;
  geom: { openW: number; closedW: number; avail: number; targetH: number; borderX: number };
  maxHeightNow: () => number | undefined;
  closedWidthNow: (avail: number, borderX: number) => number;
  applyProgress: (p: number) => void;
  onFinish: () => void;
}

export interface ForkFlightHandle {
  isFlying: (id: string) => boolean;
  hasPending: () => boolean;
  isActive: () => boolean;
  startFlight: (args: ForkFlightStartArgs) => boolean;
  cancel: (finishClose: boolean) => void;
}

export function useForkFlight({
  rootRef,
  scrollRef,
  frameRef,
  contentRef,
  sessions,
  hasPanel,
}: {
  rootRef: RefObject<HTMLDivElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  frameRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  sessions: readonly NockerlSession[];
  hasPanel: boolean;
}): ForkFlightHandle {
  const prevHasPanelRef = useRef(hasPanel);
  const prevIdsRef = useRef<Set<string>>(new Set(sessions.map((s) => s.id)));
  const flyingIdsRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef<CapturedRow[] | null>(null);
  const activeRef = useRef<ActiveFlight | null>(null);
  const getSeenRef = useRef<() => readonly Kept<NockerlSession>[]>(() => []);

  const cleanupDom = useCallback((flight: ActiveFlight): void => {
    flight.stop();
    const row = scrollRef.current?.firstElementChild;
    const seen = getSeenRef.current();
    for (const item of flight.items) {
      restoreOriginal(item.boxEl, item.prevVisibility);
      restoreChip(item.chipEl);
      if (row) {
        const idx = seen.findIndex((k) => k.item.id === item.sessionId);
        if (idx >= 0) restoreChip((row.children[idx] as HTMLElement | undefined) ?? null);
      }
    }
    flight.layerEl.remove();
    rootRef.current?.removeAttribute('data-fork-flies');
    flyingIdsRef.current.clear();
  }, [rootRef, scrollRef]);

  const cancel = useCallback((finishClose: boolean): void => {
    if (pendingRef.current) {
      for (const item of pendingRef.current) restoreOriginal(item.boxEl, item.prevVisibility);
      pendingRef.current = null;
      flyingIdsRef.current.clear();
    }
    const flight = activeRef.current;
    if (!flight) return;
    activeRef.current = null;
    cleanupDom(flight);
    if (finishClose) flight.onFinish();
  }, [cleanupDom]);

  // Runs BEFORE useComesAndGoes and useSessionPanelFrame so new flying chips are identified and rows captured
  // while the panel DOM is still mounted and at rest.
  useLayoutEffect(() => {
    const prevHasPanel = prevHasPanelRef.current;
    const prevIds = prevIdsRef.current;
    prevHasPanelRef.current = hasPanel;
    prevIdsRef.current = new Set(sessions.map((s) => s.id));

    if (activeRef.current) {
      if (hasPanel) {
        cancel(false);
        return;
      }
      const present = new Set(sessions.map((s) => s.id));
      if (!activeRef.current.items.every((item) => present.has(item.sessionId))) cancel(true);
      return;
    }

    if (!prevHasPanel || hasPanel || wantsLessMotion()) return;
    const content = contentRef.current;
    const frame = frameRef.current;
    const root = rootRef.current;
    if (!content || !frame || !root) return;

    const candidates = sessions.filter((s) => !prevIds.has(s.id) && s.from);
    if (candidates.length === 0) return;

    const captured = captureForkRows(candidates, content, frame, root);
    if (captured.length === 0) return;
    pendingRef.current = captured;
    flyingIdsRef.current = new Set(captured.map((c) => c.sessionId));
  }, [sessions, hasPanel, cancel, contentRef, frameRef, rootRef]);

  useEffect(() => () => cancel(false), [cancel]);

  const startFlight = useCallback((args: ForkFlightStartArgs): boolean => {
    const captured = pendingRef.current;
    pendingRef.current = null;
    if (!captured || captured.length === 0) return false;

    const { root, scroll, tools, frame, lineWrap, content, getSeen, openPRef, geom, maxHeightNow, closedWidthNow, applyProgress, onFinish } = args;
    getSeenRef.current = getSeen;
    const seen = getSeen();
    const row = scroll.firstElementChild as HTMLElement | null;
    if (!row) {
      for (const item of captured) restoreOriginal(item.boxEl, item.prevVisibility);
      flyingIdsRef.current.clear();
      return false;
    }

    const rowStyle = getComputedStyle(row);
    const gap = cssNum(rowStyle.columnGap);
    const startPad = cssNum(rowStyle.paddingInlineStart);
    const endPad = cssNum(rowStyle.paddingInlineEnd);
    const rtl = getComputedStyle(scroll).direction === 'rtl';
    const way = rtl ? -1 : 1;
    const chromeBg = getComputedStyle(root).backgroundColor || 'rgb(21, 23, 26)';

    // Measure full-width places along the row before compressing the flying slots.
    const finalPlaces: RowPiece[] = [];
    let cursor = 0;
    const children = [...row.children] as HTMLElement[];
    const openIdx = children.findIndex((el) => el.classList.contains('nk-cchip--on'));
    for (const child of children) {
      const w = child.getBoundingClientRect().width;
      const mEnd = flyingIdsRef.current.has(seen[finalPlaces.length]?.item.id ?? '') ? 0 : cssNum(getComputedStyle(child).marginInlineEnd);
      const to = cursor + w + mEnd;
      finalPlaces.push({ from: cursor, to: Math.max(cursor, to) });
      cursor = to + gap;
    }

    const findChip = (sessionId: string): { el: HTMLElement; idx: number } | null => {
      const idx = getSeenRef.current().findIndex((k) => k.item.id === sessionId && !k.gone);
      if (idx < 0) return null;
      const el = row.children[idx] as HTMLElement | undefined;
      return el ? { el, idx } : null;
    };

    const layerEl = document.createElement('div');
    layerEl.className = 'nk-scb__flight';
    layerEl.setAttribute('aria-hidden', 'true');
    layerEl.inert = true;

    const items: BuiltFlightItem[] = [];
    const flyingIndices: number[] = [];
    let maxSpan = 0;

    for (const cap of captured) {
      const found = findChip(cap.sessionId);
      if (!found) {
        restoreOriginal(cap.boxEl, cap.prevVisibility);
        flyingIdsRef.current.delete(cap.sessionId);
        continue;
      }
      flyingIndices.push(found.idx);
      const { item, span } = buildFlightItem(cap, found.el, gap, children.length > 1, chromeBg);
      layerEl.appendChild(item.flyEl);
      maxSpan = Math.max(maxSpan, span);
      items.push(item);
    }

    if (items.length === 0) {
      flyingIdsRef.current.clear();
      return false;
    }

    const finalClosedW = closedWidthNow(geom.avail, geom.borderX);
    const toolsW = tools?.getBoundingClientRect().width ?? 0;
    const finalViewW = Math.max(0, finalClosedW - geom.borderX - (toolsW > 0 ? 4 + toolsW : 0) - startPad - endPad);
    const startScroll = Math.abs(scroll.scrollLeft);
    flyingIndices.sort((a, b) => a - b);
    const targetScroll = scrollTargetForNew(finalPlaces, flyingIndices, openIdx, finalViewW, startScroll, EDGE_FADE_PX);
    const needsScroll = Math.abs(targetScroll - startScroll) > 0.5;

    root.setAttribute('data-panel-moves', '');
    root.setAttribute('data-fork-flies', '');
    if (geom.openW > geom.borderX) content.style.width = `${(geom.openW - geom.borderX).toFixed(2)}px`;
    root.appendChild(layerEl);

    const moving: Moving = { at: 0, speed: 0 };
    const pixels = Math.max(geom.targetH, Math.abs(geom.openW - finalClosedW), maxSpan, MIN_FLIGHT_PIXELS);
    const sessionsWrap = scroll.parentElement;

    const liveAvail = (): number => {
      const parent = root.parentElement;
      if (!parent) return window.innerWidth;
      const csParent = getComputedStyle(parent);
      return parent.clientWidth - cssNum(csParent.paddingLeft) - cssNum(csParent.paddingRight);
    };

    const paint = (): void => {
      const x = clamp01(moving.at);
      const p = 1 - x;
      openPRef.current.at = p;
      openPRef.current.speed = -moving.speed;

      for (const item of items) {
        const live = findChip(item.sessionId)?.el ?? item.chipEl;
        item.chipEl = live;
        if (live) {
          live.setAttribute(FLYING_ATTR, '');
          live.style.opacity = '0';
          live.style.setProperty('margin-inline-end', `${(item.endMargin - item.room * (1 - x)).toFixed(2)}px`);
        }
      }

      const targetClosedW = closedWidthNow(liveAvail(), geom.borderX);
      if (Math.abs(geom.openW - targetClosedW) > 0.5) {
        root.style.width = `${(targetClosedW + (geom.openW - targetClosedW) * p).toFixed(2)}px`;
      } else if (window.innerWidth >= PANEL_WIDE && targetClosedW > 0) {
        root.style.width = `${targetClosedW.toFixed(2)}px`;
      }
      root.style.borderRadius = `${panelCorner(p).toFixed(2)}px`;
      const cap = maxHeightNow();
      const h = cap !== undefined ? Math.min(cap, geom.targetH * p) : geom.targetH * p;
      frame.style.height = `${Math.max(0, h).toFixed(2)}px`;
      frame.style.overflow = 'clip';
      lineWrap.style.opacity = forkLineOpacity(x).toFixed(3);
      content.style.opacity = panelRestOpacity(x).toFixed(3);

      if (needsScroll) scroll.scrollLeft = way * mix(startScroll, targetScroll, x);
      applyProgress(p);

      const rootRect = root.getBoundingClientRect();
      if (rootRect.width < 1) {
        cancel(true);
        return;
      }
      const originLeft = rootRect.left + root.clientLeft;
      const originTop = rootRect.top + root.clientTop;
      const sr = scroll.getBoundingClientRect();
      const heldStart = sessionsWrap ? cssNum(sessionsWrap.style.getPropertyValue('--nk-scb-held-start')) : 0;
      const heldEnd = sessionsWrap ? cssNum(sessionsWrap.style.getPropertyValue('--nk-scb-held-end')) : 0;
      const visEdges = rtl
        ? { left: sr.left + heldEnd, right: sr.right - heldStart }
        : { left: sr.left + heldStart, right: sr.right - heldEnd };
      const fullEdges = { left: sr.left, right: sr.right };

      const fromOp = rowContentOpacity(x).toFixed(3);
      const toOp = chipContentOpacity(x).toFixed(3);
      const pct = `${(x * 100).toFixed(2)}%`;

      for (const item of items) {
        const chipEl = item.chipEl;
        if (!chipEl) continue;
        const chipRect = toRect(chipEl.getBoundingClientRect());
        const fromVp: Rect = {
          left: item.fromDoc.left - window.scrollX,
          top: item.fromDoc.top - window.scrollY,
          width: item.fromDoc.width,
          height: item.fromDoc.height,
        };
        const isActive = chipEl.classList.contains('nk-cchip--on');
        const target = resolveFlightTarget(chipRect, isActive ? fullEdges : visEdges);
        const box = interpolateFlightBox(fromVp, target, x);

        const s = item.flyEl.style;
        s.left = `${(box.left - originLeft).toFixed(2)}px`;
        s.top = `${(box.top - originTop).toFixed(2)}px`;
        s.width = `${box.width.toFixed(2)}px`;
        s.height = `${box.height.toFixed(2)}px`;
        s.borderWidth = `${mix(item.fromBorderWidth, item.toBorderWidth, x).toFixed(2)}px`;
        s.borderRadius = `${mix(item.fromRadius, item.toRadius, x).toFixed(2)}px`;
        s.setProperty('--nk-fly-x', x.toFixed(4));
        s.setProperty('--nk-fly-p', pct);
        applyEdgeClip(s, box);
        item.fromLayer.style.opacity = fromOp;
        item.toLayer.style.opacity = toOp;
      }
    };

    const finish = (): void => {
      const flight = activeRef.current;
      activeRef.current = null;
      if (flight) cleanupDom(flight);
      if (needsScroll) scroll.scrollLeft = way * targetScroll;
      onFinish();
    };

    let stopRaf = (): void => {};
    const record: ActiveFlight = { items, layerEl, stop: () => stopRaf(), onFinish };
    activeRef.current = record;

    paint();
    if (activeRef.current !== record) return true;

    stopRaf = play(
      () => {
        pull(moving, 1, FORK_FLIGHT);
        return isStill(moving, 1, pixels);
      },
      paint,
      finish,
    );
    return true;
  }, [cancel, cleanupDom]);

  const isFlying = useCallback((id: string): boolean => flyingIdsRef.current.has(id), []);
  const hasPending = useCallback((): boolean => (pendingRef.current?.length ?? 0) > 0, []);
  const isActive = useCallback((): boolean => activeRef.current !== null, []);

  return useMemo(
    () => ({ isFlying, hasPending, isActive, startFlight, cancel }),
    [isFlying, hasPending, isActive, startFlight, cancel],
  );
}
