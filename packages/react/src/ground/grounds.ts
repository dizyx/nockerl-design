/**
 * grounds.ts: the grounds that there are. An app lets somebody choose one of them, right beside light and dark.
 */
import { lines } from './lines.js';
import { mountains } from './mountains.js';
import { needles } from './needles.js';
import { paper } from './paper.js';
import { plates } from './plates.js';
import { ribbons } from './ribbons.js';
import type { Shapes, View } from './shapes.js';
import { terraces } from './terraces.js';
import { twist } from './twist.js';

/** In the order in which somebody sees them. The first one is there as long as nobody has chosen. */
export const GROUNDS = { plates, paper, lines, mountains, terraces, twist, needles, ribbons } satisfies Record<string, (s: Shapes, view: View) => void>;
export type NockerlGround = keyof typeof GROUNDS;
export const NOCKERL_GROUNDS = Object.keys(GROUNDS) as readonly NockerlGround[];
/** What a ground that stands still shows, in seconds. Each of them looks good there. */
export const STILL = 24;

/** The ground that an element stands on: `data-ground` of itself or of what is around it, as with `data-theme`. */
export function groundOf(element: Element): NockerlGround {
  const name = element.closest('[data-ground]')?.getAttribute('data-ground');
  return name && Object.hasOwn(GROUNDS, name) ? (name as NockerlGround) : 'plates';
}
