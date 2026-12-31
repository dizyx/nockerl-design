/** shape-of.ts: which shape a card has on the page of the tests, from its name: a small letter is a square, a capital one is tall, 1 to 5 are wide, and 6 to 9 are large. */
import type { NockerlWidgetShape } from '../packages/react/src/widgetGrid';

export function shapeOf(id: string): NockerlWidgetShape {
  if (/^[1-9]$/.test(id)) return Number(id) < 6 ? 'wide' : 'large';
  return /^[A-Z]$/.test(id) ? 'tall' : 'square';
}
