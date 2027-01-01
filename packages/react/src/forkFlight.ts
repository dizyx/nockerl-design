/**
 * forkFlight.ts: pure geometry, curves, color compositing, and scroll math for rows of a closing session panel
 * flying into their chips in the pill. No DOM and no React.
 */
import { comesInto, heldAt, wideOf, type RowPiece } from './sessionRow.js';
import type { Spring } from './spring.js';

/** The single spring for the whole fork flight: rows, slots, and panel closing together. */
export const FORK_FLIGHT: Spring = { stiffness: 95, damping: 0.95 };

/** Attribute placed by NockerlPanelRow to mark a row that can fly into a session chip. */
export const PANEL_ROW_ATTR = 'data-nk-panel-row';

/** Attribute placed on a real chip while its row is flying to it (visually hidden, kept for screen readers). */
export const FLYING_ATTR = 'data-nk-flying';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface VisibleEdges {
  left: number;
  right: number;
}

export interface FlightTarget {
  to: Rect;
  /** Horizontal edge behind which the chip extends, if any. */
  clipLeft: number | null;
  clipRight: number | null;
  /** Set when the chip lies wholly outside the visible scroll edges. */
  outOfView: 'left' | 'right' | null;
}

export interface FlightFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  cutLeft: number;
  cutRight: number;
  hidden: boolean;
}

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export const mix = (a: number, b: number, x: number): number => a + (b - a) * x;

/** Opacity of what stood in the row: 1.5 - 2.6x, gone after 58 percent. */
export const rowContentOpacity = (x: number): number => clamp01(1.5 - 2.6 * x);

/** Opacity of what stands in the chip (sign, name, line): 2.6x - 0.9, comes from 35 percent on. */
export const chipContentOpacity = (x: number): number => clamp01(2.6 * x - 0.9);

/** Opacity of everything else on the closing panel page: gone after a fifth (1 - 5x). */
export const panelRestOpacity = (x: number): number => clamp01(1 - 5 * x);

/** Opacity of the divider line while rows fly: gone with the rest of the panel so rows pass cleanly over it. */
export const forkLineOpacity = (x: number): number => clamp01(1 - 4 * x);

/** Intersection of `box` and `clip`. Returns null when less than 1 px is visible in either axis. */
export function visiblePortion(box: Rect, clip: Rect): Rect | null {
  const left = Math.max(box.left, clip.left);
  const top = Math.max(box.top, clip.top);
  const right = Math.min(box.left + box.width, clip.left + clip.width);
  const bottom = Math.min(box.top + box.height, clip.top + clip.height);
  const width = right - left;
  const height = bottom - top;
  if (width < 1 || height < 1) return null;
  return { left, top, width, height };
}

/**
 * Resolves where a row should fly for a chip at `chip` inside the pill's visible horizontal span `[left, right]`.
 * A chip past an edge aims for that edge and clips behind it, like every chip that scrolls out of view.
 */
export function resolveFlightTarget(chip: Rect, edges: VisibleEdges): FlightTarget {
  const chipRight = chip.left + chip.width;
  if (chip.left >= edges.right - 0.5) {
    return {
      to: { left: edges.right, top: chip.top, width: chip.width, height: chip.height },
      clipLeft: null,
      clipRight: edges.right,
      outOfView: 'right',
    };
  }
  if (chipRight <= edges.left + 0.5) {
    return {
      to: { left: edges.left - chip.width, top: chip.top, width: chip.width, height: chip.height },
      clipLeft: edges.left,
      clipRight: null,
      outOfView: 'left',
    };
  }
  return {
    to: chip,
    clipLeft: chip.left < edges.left ? edges.left : null,
    clipRight: chipRight > edges.right ? edges.right : null,
    outOfView: null,
  };
}

/**
 * Interpolates a flying row's rectangle and horizontal edge clip at progress `x` (0..1).
 * Edge clip boundaries interpolate from the row's own edges to the pill's scroll edges so the row is never
 * clipped while still down inside the panel, and clips cleanly behind the scroll edge as it enters the pill.
 */
export function interpolateFlightBox(from: Rect, target: FlightTarget, x: number): FlightFrame {
  const left = mix(from.left, target.to.left, x);
  const top = mix(from.top, target.to.top, x);
  const width = Math.max(0, mix(from.width, target.to.width, x));
  const height = Math.max(0, mix(from.height, target.to.height, x));
  const right = left + width;

  let cutLeft = 0;
  let cutRight = 0;
  if (target.clipLeft !== null) {
    const edge = mix(Math.min(from.left, target.clipLeft), target.clipLeft, x);
    cutLeft = Math.max(0, edge - left);
  }
  if (target.clipRight !== null) {
    const edge = mix(Math.max(from.left + from.width, target.clipRight), target.clipRight, x);
    cutRight = Math.max(0, right - edge);
  }
  const hidden = width - cutLeft - cutRight < 0.5;
  return { left, top, width, height, cutLeft, cutRight, hidden };
}

/**
 * Computes the target scroll offset (non-negative magnitude along reading direction) that brings all newly
 * forked chips into view, or at least the first one when all of them together do not fit.
 */
export function scrollTargetForNew(
  places: readonly RowPiece[],
  newIndices: readonly number[],
  openIndex: number,
  viewWidth: number,
  currentScroll: number,
  fade: number,
): number {
  if (newIndices.length === 0 || viewWidth <= 0) return currentScroll;
  const firstIdx = newIndices[0]!;
  const lastIdx = newIndices[newIndices.length - 1]!;
  const first = places[firstIdx];
  const last = places[lastIdx];
  if (!first || !last) return currentScroll;

  const openOne = openIndex >= 0 ? places[openIndex] : undefined;
  const group: RowPiece = { from: Math.min(first.from, last.from), to: Math.max(first.to, last.to) };

  const solveFor = (piece: RowPiece): number => {
    const seen: RowPiece = { from: currentScroll, to: currentScroll + viewWidth };
    const held = openOne && openIndex !== firstIdx ? heldAt(openOne, seen) : undefined;
    const openW = openOne ? wideOf(openOne) : 0;
    const startHeld = held === 'start' ? openW : 0;
    const endHeld = held === 'end' ? openW : 0;
    const free: RowPiece = { from: seen.from + startHeld, to: seen.to - endHeld };
    let next = Math.max(0, comesInto(piece, free, fade) - startHeld);
    // Re-check whether scrolling to `next` causes the open chip to stick at start and cover the target.
    if (openOne && openIndex < firstIdx) {
      const afterSeen: RowPiece = { from: next, to: next + viewWidth };
      if (heldAt(openOne, afterSeen) === 'start') {
        const maxWithoutCover = Math.max(0, piece.from - openW);
        if (next > maxWithoutCover) next = maxWithoutCover;
      }
    }
    return next;
  };

  return solveFor(group);
}

/** Parses `rgb(r, g, b)` or `rgba(r, g, b, a)` (comma or space syntax) into 0..255 channels and 0..1 alpha. */
export function parseRgb(input: string): [number, number, number, number] | null {
  const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(input.trim());
  if (!m) return null;
  const r = Number(m[1]);
  const g = Number(m[2]);
  const b = Number(m[3]);
  let a = 1;
  if (m[4] !== undefined) {
    a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  }
  if (![r, g, b, a].every(Number.isFinite)) return null;
  return [r, g, b, clamp01(a)];
}

/**
 * Guarantees a solid (alpha = 1) RGB color by compositing `color` over `under` whenever `color` is translucent.
 * Falls back to `under` when `color` is transparent or unparseable.
 */
export function opaqueColor(color: string, under: string): string {
  const fg = parseRgb(color);
  const bg = parseRgb(under);
  if (!fg) return bg ? `rgb(${Math.round(bg[0])}, ${Math.round(bg[1])}, ${Math.round(bg[2])})` : under;
  if (fg[3] >= 0.999) return `rgb(${Math.round(fg[0])}, ${Math.round(fg[1])}, ${Math.round(fg[2])})`;
  if (!bg) return `rgb(${Math.round(fg[0])}, ${Math.round(fg[1])}, ${Math.round(fg[2])})`;
  const a = fg[3];
  const r = Math.round(fg[0] * a + bg[0] * (1 - a));
  const g = Math.round(fg[1] * a + bg[1] * (1 - a));
  const b = Math.round(fg[2] * a + bg[2] * (1 - a));
  return `rgb(${r}, ${g}, ${b})`;
}
