/**
 * sessionPanelSizes.ts: what the session pill measures for its panel: how wide it is when it is closed, and how high the panel may become.
 */
import { PANEL_WIDE } from './sessionPanelMovement.js';

/** The closed pill is never wider than this from 600 on. */
export const CLOSED_PILL_MAX = 680;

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
}

/** How wide the closed pill would be right now. The row can change while it closes: a session that somebody has just started grows into it. */
export function closedWidth({ row, tools, onlyOpen, avail, borderX }: ClosedPill): number {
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
