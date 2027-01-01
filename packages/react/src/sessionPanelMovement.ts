/**
 * sessionPanelMovement.ts: the springs, geometry and curves of the panel that opens out of the session pill.
 * Pure numbers, with no DOM and no React. Used by both NockerlSessionChipsBar and NockerlSessionPanel.
 */
import { rises, type Spring } from './spring.js';

/** The panel opens out of the pill, and closes back into it. */
export const PANEL_OPEN: Spring = { stiffness: 300, damping: 0.9 };
export const PANEL_CLOSE: Spring = { stiffness: 460, damping: 0.96 };
/** Another page in the panel, and the peak moving to another session. */
export const PANEL_SWITCH: Spring = { stiffness: 380, damping: 0.9 };

/** How round the corners are when closed (pill) and when open (panel). */
export const CORNER_CLOSED = 31;
export const CORNER_OPEN = 28;

/** The small peak in the divider line: 22 wide and 11 high, with straight sides. */
export const PEAK_HALF_W = 11;
export const PEAK_HEIGHT = 11;
export const LINE_HEIGHT = 12;

/** Width of the panel from 600 on, and the threshold itself. */
export const PANEL_WIDE = 600;
export const PANEL_MAX_WIDTH = 860;
/** Default space left below the panel in the window, for the message box. */
export const DEFAULT_FREE_BELOW = 96;

/** How round the box corner is at open progress `p` (0 = closed, 1 = open). */
export const panelCorner = (p: number): number => CORNER_CLOSED + (CORNER_OPEN - CORNER_CLOSED) * Math.min(1, Math.max(0, p));

/** Opacity of the panel content: fades in from 30 percent of the way on. */
export const panelOpacity = (p: number): number => rises(p, 0.3, 1);

/** Opacity of the divider line while opening or closing. */
export const lineOpacity = (p: number): number => rises(p, 0.05, 0.35);

/** Opacity of the lower runsOn label: gone by a third of opening, and back on the last third of closing. */
export const runsOpacity = (p: number): number => (p >= 1 / 3 ? 0 : 1 - rises(p, 0, 1 / 3));

/** How far the plus has turned into an x, in degrees. */
export const plusAngle = (p: number): number => 45 * Math.min(1, Math.max(0, p));

/**
 * Opacities of the leaving and entering pages during a page switch (0 to 1).
 * The old page is gone after a third of the way, and the new one comes from 40 percent on.
 * So both are never seen at once.
 */
export function pageOpacities(progress: number): { oldOpacity: number; newOpacity: number } {
  const oldOpacity = progress >= 1 / 3 ? 0 : 1 - rises(progress, 0, 1 / 3);
  const newOpacity = progress <= 0.4 ? 0 : rises(progress, 0.4, 1);
  return { oldOpacity, newOpacity };
}

/**
 * Where the peak tip stands along the divider line, in pixels from the line's left end.
 * When the target session is scrolled out of view, the peak stops at the corresponding end of the line.
 */
export function clampedTipX(targetCenter: number, scrollLeft: number, scrollRight: number, lineLeft: number, lineWidth: number): number {
  const minX = Math.min(PEAK_HALF_W, lineWidth / 2);
  const maxX = Math.max(minX, lineWidth - PEAK_HALF_W);
  if (targetCenter < scrollLeft) return minX;
  if (targetCenter > scrollRight) return maxX;
  return Math.min(maxX, Math.max(minX, targetCenter - lineLeft));
}

const short = (n: number): string => (Math.round(n * 100) / 100).toString();

/**
 * SVG path for the 1px divider line of `width` px with an upward peak of 22x11 at `tipX`.
 * Without `tipX`, or when the line is narrower than the peak, draws a straight horizontal line.
 */
export function peakPath(width: number, tipX: number | undefined): string {
  const w = Math.max(0, width);
  const baseY = PEAK_HEIGHT + 0.5;
  if (tipX === undefined || w < PEAK_HALF_W * 2) return `M0 ${baseY} H${short(w)}`;
  const clamped = Math.min(w - PEAK_HALF_W, Math.max(PEAK_HALF_W, tipX));
  const left = clamped - PEAK_HALF_W;
  const right = clamped + PEAK_HALF_W;
  return `M0 ${baseY} H${short(left)} L${short(clamped)} 0.5 L${short(right)} ${baseY} H${short(w)}`;
}
