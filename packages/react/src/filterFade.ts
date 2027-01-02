/**
 * filterFade.ts: what lies behind the lower edge of a page, and how strongly the cards there fade towards its filter.
 *
 * The strip that does the fading is in behaviors/FilterFade.tsx. This is what it decides without the browser: how strong it is, and which ground or colour it
 * copies.
 */

/** From this far above the pill on, a card is whole again. With the pill and what stands below it, that is how high the strip is. */
export const FADE_ABOVE = 82;

/** What lies behind the page at its lower edge: a ground to copy, or a colour to lay over it. */
export type Behind = { kind: 'ground'; canvas: HTMLCanvasElement } | { kind: 'color'; color: string };

/**
 * How strongly the cards fade, from 0 to 1. It goes with the pill while that falls off the page, and with what of the page is still below: at the end of the
 * page nothing fades, so its last card is never faint, and a page that does not scroll has no fading at all.
 */
export function fadeStrength(rest: number, stands: number, high: number): number {
  if (!(high > 0) || !(stands > 0) || !(rest > 0)) return 0;
  return Math.min(1, stands) * Math.min(1, rest / high);
}

/** Whether a colour of a box hides everything behind it. */
export function isOpaque(color: string): boolean {
  if (color === '' || color === 'transparent') return false;
  const parts = color.match(/^rgba?\(([^)]+)\)$/)?.[1]?.split(/[\s,/]+/).filter(Boolean);
  if (parts) return parts.length < 4 || Number(parts[3]) >= 1;
  const alpha = color.match(/\/\s*([^)]+)\)$/)?.[1];
  if (alpha !== undefined) return Number(alpha) >= 1;
  const hex = color.match(/^#([\da-f]{4}|[\da-f]{8})$/i)?.[1];
  if (hex) return parseInt(hex.length === 4 ? hex[3]! + hex[3]! : hex.slice(6, 8), 16) >= 255;
  return true;
}

/** The ground that lies in a box: a bare one beside what is on it, or one that is the box itself. */
function groundIn(box: Element): HTMLCanvasElement | null {
  const isSurface = box.classList.contains('nk-fb-surface');
  for (const child of box.children) {
    if (child.classList.contains('nk-fb--bare')) {
      for (const one of child.children) if (one.tagName === 'CANVAS') return one as HTMLCanvasElement;
    }
    if (isSurface && child.tagName === 'CANVAS') return child as HTMLCanvasElement;
  }
  return null;
}

/**
 * Goes up from the filter, one box after the other. A box with a colour of its own that hides everything behind it, or one with a ground in it, is what lies
 * behind the page. Nothing found: the colour of the page.
 */
export function behindOf(own: Element | null): Behind {
  for (let at = own?.parentElement ?? null; at; at = at.parentElement) {
    const color = getComputedStyle(at).backgroundColor;
    if (isOpaque(color)) return { kind: 'color', color };
    const ground = groundIn(at);
    if (ground) return { kind: 'ground', canvas: ground };
  }
  return { kind: 'color', color: 'var(--color-canvas)' };
}
