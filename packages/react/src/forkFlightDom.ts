/**
 * forkFlightDom.ts: DOM capture, flying element construction, and edge-fade helpers for useForkFlight.
 */
import { cloneChipContent, cloneRowVisual, findRowBox } from './cloneForFlight.js';
import { FLYING_ATTR, PANEL_ROW_ATTR, visiblePortion, type FlightFrame, type Rect } from './forkFlight.js';
import type { NockerlSession } from './sessions.js';

export const EDGE_FADE_PX = 30;

export interface CapturedRow {
  sessionId: string;
  boxEl: HTMLElement;
  prevVisibility: string;
  /** Visible starting rectangle in document coordinates (viewport + scroll). */
  fromDoc: Rect;
  /** Offset of the full row box relative to its visible portion (non-zero when partially scrolled). */
  contentTopOffset: number;
  contentStartOffset: number;
  fromBg: string;
  fromBorderColor: string;
  fromBorderWidth: number;
  fromRadius: number;
  rowClone: HTMLElement;
  applyScroll: () => void;
}

export interface BuiltFlightItem extends CapturedRow {
  room: number;
  endMargin: number;
  toBorderWidth: number;
  toRadius: number;
  flyEl: HTMLDivElement;
  fromLayer: HTMLDivElement;
  toLayer: HTMLDivElement;
  chipEl: HTMLElement | null;
}

export const cssNum = (v: string): number => parseFloat(v) || 0;

export const toRect = (r: DOMRect): Rect => ({ left: r.left, top: r.top, width: r.width, height: r.height });

export function intersectRects(a: Rect, b: Rect): Rect {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.left + a.width, b.left + b.width);
  const bottom = Math.min(a.top + a.height, b.top + b.height);
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

export function restoreChip(el: HTMLElement | null): void {
  if (!el) return;
  el.removeAttribute(FLYING_ATTR);
  el.style.removeProperty('margin-inline-end');
  el.style.removeProperty('opacity');
}

export function restoreOriginal(boxEl: HTMLElement, prevVisibility: string): void {
  if (boxEl.isConnected) boxEl.style.visibility = prevVisibility;
}

/** Captures every visible panel row matching a newly arrived session's `from`, hiding originals so none show twice. */
export function captureForkRows(
  candidates: readonly NockerlSession[],
  content: HTMLElement,
  frame: HTMLElement,
  root: HTMLElement,
): CapturedRow[] {
  const viewport: Rect = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  const frameClip = intersectRects(toRect(frame.getBoundingClientRect()), viewport);
  const rtl = getComputedStyle(root).direction === 'rtl';
  const claimed = new Set<string>();
  const captured: CapturedRow[] = [];

  for (const session of candidates) {
    const fromId = session.from;
    if (!fromId || claimed.has(fromId)) continue;
    const rowEl = content.querySelector<HTMLElement>(`[${PANEL_ROW_ATTR}="${CSS.escape(fromId)}"]`);
    if (!rowEl) continue;
    const boxEl = findRowBox(rowEl);
    const rowRect = toRect(boxEl.getBoundingClientRect());
    if (rowRect.width < 1 || rowRect.height < 1) continue;

    const bodyEl = boxEl.closest<HTMLElement>('.nk-spn__body');
    let clipRect = bodyEl ? intersectRects(frameClip, toRect(bodyEl.getBoundingClientRect())) : frameClip;
    const footEl = bodyEl?.querySelector<HTMLElement>('.nk-spn__page:not(.nk-spn__page--leaving) > .nk-spn__foot');
    if (footEl) {
      const footTop = footEl.getBoundingClientRect().top;
      if (footTop < clipRect.top + clipRect.height) {
        clipRect = { ...clipRect, height: Math.max(0, footTop - clipRect.top) };
      }
    }
    const visRect = visiblePortion(rowRect, clipRect);
    if (!visRect) continue;

    claimed.add(fromId);
    const csRow = getComputedStyle(boxEl);
    const fromBorderWidth = cssNum(csRow.borderTopWidth) || 1;
    const fromRadius = Math.min(cssNum(csRow.borderTopLeftRadius) || 12, visRect.height / 2, visRect.width / 2);
    const cloned = cloneRowVisual(boxEl, rowRect);

    const prevVisibility = boxEl.style.visibility;
    boxEl.style.visibility = 'hidden';

    captured.push({
      sessionId: session.id,
      boxEl,
      prevVisibility,
      fromDoc: {
        left: visRect.left + window.scrollX,
        top: visRect.top + window.scrollY,
        width: visRect.width,
        height: visRect.height,
      },
      contentTopOffset: rowRect.top - visRect.top,
      contentStartOffset: rtl ? visRect.left + visRect.width - (rowRect.left + rowRect.width) : rowRect.left - visRect.left,
      fromBg: csRow.backgroundColor || 'transparent',
      fromBorderColor: csRow.borderTopColor || 'transparent',
      fromBorderWidth,
      fromRadius,
      rowClone: cloned.node,
      applyScroll: cloned.applyScroll,
    });
  }
  return captured;
}

/** Builds the flying overlay element for one captured row paired with its live chip element. */
export function buildFlightItem(
  cap: CapturedRow,
  chipEl: HTMLElement,
  gap: number,
  hasGap: boolean,
): { item: BuiltFlightItem; span: number } {
  const csChipEl = getComputedStyle(chipEl);
  const chipRect = toRect(chipEl.getBoundingClientRect());
  const startMargin = cssNum(csChipEl.marginInlineStart);
  const endMargin = cssNum(csChipEl.marginInlineEnd);
  const room = startMargin + chipRect.width + endMargin + (hasGap ? gap : 0);

  const chipBody = chipEl.querySelector<HTMLElement>('.nk-cchip__body') ?? chipEl;
  const csBody = getComputedStyle(chipBody);
  const toBg = csBody.backgroundColor || 'transparent';
  const toBorderColor = csBody.borderTopColor || 'transparent';
  const toBorderWidth = cssNum(csBody.borderTopWidth) || 1;
  const parsedRadius = cssNum(csBody.borderTopLeftRadius);
  const toRadius = Math.min(parsedRadius > 0 ? parsedRadius : chipRect.height / 2, chipRect.height / 2, chipRect.width / 2);
  const isActive = chipEl.classList.contains('nk-cchip--on');

  const flyEl = document.createElement('div');
  flyEl.className = isActive ? 'nk-scb__fly nk-scb__fly--on' : 'nk-scb__fly';
  flyEl.style.setProperty('--nk-fly-from-bg', cap.fromBg);
  flyEl.style.setProperty('--nk-fly-to-bg', toBg);
  flyEl.style.setProperty('--nk-fly-from-bd', cap.fromBorderColor);
  flyEl.style.setProperty('--nk-fly-to-bd', toBorderColor);

  const fromLayer = document.createElement('div');
  fromLayer.className = 'nk-scb__fly-from';
  fromLayer.style.top = `${(cap.contentTopOffset - cap.fromBorderWidth).toFixed(2)}px`;
  fromLayer.style.insetInlineStart = `${(cap.contentStartOffset - cap.fromBorderWidth).toFixed(2)}px`;
  fromLayer.appendChild(cap.rowClone);

  const toLayer = document.createElement('div');
  toLayer.className = 'nk-scb__fly-to';
  toLayer.appendChild(cloneChipContent(chipEl, chipRect.width - 2 * toBorderWidth));

  flyEl.append(fromLayer, toLayer);

  const dx = chipRect.left - (cap.fromDoc.left - window.scrollX);
  const dy = chipRect.top - (cap.fromDoc.top - window.scrollY);
  const span = Math.max(Math.hypot(dx, dy), Math.abs(chipRect.width - cap.fromDoc.width), Math.abs(chipRect.height - cap.fromDoc.height));

  return { item: { ...cap, room, endMargin, toBorderWidth, toRadius, flyEl, fromLayer, toLayer, chipEl }, span };
}

/** Applies horizontal edge clipping and fade mask when a flying row crosses behind a scroll edge. */
export function applyEdgeClip(s: CSSStyleDeclaration, box: FlightFrame): void {
  if (box.hidden) {
    s.visibility = 'hidden';
    return;
  }
  s.visibility = '';
  if (box.cutLeft > 0 || box.cutRight > 0) {
    s.clipPath = `inset(-20px ${box.cutRight.toFixed(2)}px -20px ${box.cutLeft.toFixed(2)}px)`;
    if (box.cutRight > 0 && box.cutLeft <= 0) {
      const visEnd = Math.max(0, box.width - box.cutRight);
      const fadeStart = Math.max(0, visEnd - EDGE_FADE_PX);
      s.maskImage = `linear-gradient(90deg, #000 ${fadeStart.toFixed(1)}px, transparent ${visEnd.toFixed(1)}px)`;
    } else if (box.cutLeft > 0 && box.cutRight <= 0) {
      const visStart = Math.max(0, box.cutLeft);
      const fadeEnd = visStart + EDGE_FADE_PX;
      s.maskImage = `linear-gradient(90deg, transparent ${visStart.toFixed(1)}px, #000 ${fadeEnd.toFixed(1)}px)`;
    } else {
      s.maskImage = '';
    }
  } else {
    s.clipPath = '';
    s.maskImage = '';
  }
}
