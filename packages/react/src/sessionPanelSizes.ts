/**
 * sessionPanelSizes.ts: what the session pill measures for its panel: how wide it is when it is closed, and how high the panel may become.
 */
import { PANEL_WIDE } from './sessionPanelMovement.js';

/** The closed pill is never wider than this from 600 on. */
export const CLOSED_PILL_MAX = 680;

/** Space left on each side of the widest edge label so it ends about where the straight part of the edge ends. */
export const EDGE_SHOULDER = 35;

/** How wide the closed pill needs to be for its chips and its widest edge label, within `cap`. */
export function pillWidthForEdge(chipsW: number, labelW: number, cap: number, shoulder = EDGE_SHOULDER): number {
  const forLabel = labelW > 0 ? labelW + 2 * shoulder : 0;
  const wanted = Math.max(chipsW, forLabel);
  return cap > 0 ? Math.min(cap, wanted) : wanted;
}

/** The pieces that make the closed pill as wide as it is. */
export interface ClosedPill {
  /** The row with the sessions, and the plus at its end. */
  row: HTMLElement | null | undefined;
  tools: HTMLElement | null;
  /** The x of an open panel, when the closed pill has no plus there. */
  onlyOpen: HTMLElement | null | undefined;
  /** How much room the pill has, and both edges of it together. */
  avail: number;
  borderX: number;
  /** Minimum closed width needed for the widest edge label (label + 2 * shoulder), or 0 when none. */
  edgeWidth?: number | undefined;
}

/** How wide the closed pill's own content (chips, plus, tools, border) is, without widening for edge labels. */
export function closedContentWidth({ row, tools, onlyOpen, avail, borderX }: ClosedPill): number {
  const cap = avail > 0 ? avail : window.innerWidth;
  if (window.innerWidth < PANEL_WIDE) return cap;
  let rowW = row?.getBoundingClientRect().width ?? 0;
  if (!row || rowW <= 0) return Math.min(cap, CLOSED_PILL_MAX);
  if (onlyOpen && onlyOpen.parentElement === row) {
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    rowW -= onlyOpen.getBoundingClientRect().width + (row.children.length > 1 ? gap : 0);
  }
  const toolsW = tools?.getBoundingClientRect().width ?? 0;
  return Math.min(cap, CLOSED_PILL_MAX, borderX + Math.max(0, rowW) + (toolsW > 0 ? 4 + toolsW : 0));
}

/** How wide the closed pill would be right now. The row can change while it closes: a session that somebody has just started grows into it. */
export function closedWidth(pill: ClosedPill): number {
  const cap = pill.avail > 0 ? pill.avail : window.innerWidth;
  if (window.innerWidth < PANEL_WIDE) return cap;
  const contentW = closedContentWidth(pill);
  return Math.min(cap, CLOSED_PILL_MAX, Math.max(contentW, pill.edgeWidth ?? 0));
}

/** Extra horizontal offset to center chips when the closed pill is wider than its content due to an edge label. */
export function closedCenterShift(pill: ClosedPill): number {
  if (window.innerWidth < PANEL_WIDE || !(pill.edgeWidth && pill.edgeWidth > 0)) return 0;
  return Math.max(0, (closedWidth(pill) - closedContentWidth(pill)) / 2);
}

/** How much horizontal room the pill's parent gives it, excluding parent padding. */
export function availableWidth(root: HTMLElement): number {
  const parent = root.parentElement;
  if (!parent) return window.innerWidth;
  const cs = getComputedStyle(parent);
  return parent.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
}

/** How high the panel may become, so that `freeBelow` stays free under it, also above a keyboard on the screen. */
export function highestPanel(root: HTMLElement | null, frame: HTMLElement | null, freeBelow: number): number | undefined {
  if (!root || !frame || root.getClientRects().length === 0) return undefined;
  const view = window.visualViewport;
  const viewBottom = view ? view.offsetTop + view.height : window.innerHeight;
  if (viewBottom <= 0) return undefined;
  const borderBottom = parseFloat(getComputedStyle(root).borderBottomWidth) || 1.5;
  return Math.max(0, Math.floor(viewBottom - freeBelow - frame.getBoundingClientRect().top - borderBottom));
}
