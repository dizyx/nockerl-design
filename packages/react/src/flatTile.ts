/**
 * flatTile.ts: the look of a small flat tile that somebody can choose. It lies beside others of its kind, on a card or in a panel. So it has a ground and
 * an edge, and no shadow. The tiles of a radio group and those of several numbers both take it from here.
 */
import { IS_SOLID } from './onTriangles.js';

/** Its ground, its edge and its corners, and what it does under a mouse, a finger and the keys. */
export const flatTile = (name: string): string => `
.${name} { ${IS_SOLID} position: relative; box-sizing: border-box; border: var(--space-px) solid var(--color-chrome-hairline); border-radius: var(--radius-control);
  background: var(--color-canvas-alt); color: var(--color-on-chrome); text-align: start; overflow-wrap: break-word;
  cursor: pointer; -webkit-tap-highlight-color: transparent; transition: border-color .16s, filter .12s, transform .12s var(--motion-easing-standard); }
.${name}:hover { filter: brightness(1.04); }
.${name}:active { transform: scale(.99); }
.${name}:is(:focus-visible, :has(:focus-visible)) { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: var(--space-0-5); }
@media (prefers-reduced-motion: reduce) { .${name} { transition: none; } }
`;

/** Chosen: an outline of 1.5, and no other ground. Nothing moves by it. */
export const CHOSEN_TILE = 'border-color: var(--color-accent-primary); box-shadow: inset 0 0 0 calc(var(--border-width-floating) - var(--space-px)) var(--color-accent-primary);';
