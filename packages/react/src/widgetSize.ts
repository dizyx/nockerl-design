/** widgetSize.ts: how a card, and what stands in it, learn from their grid that somebody has made the card larger. */
import { createContext } from 'react';
import type { NockerlWidgetShape } from './widgetGrid.js';

/** So much of an edge of a list fades in a large card, in pixels, as long as there is more behind it. */
export const FADES = 26;

/** While a graph glides, this says how wide it will be. A word that has no room there goes at once, and not in the last moment. */
export const ENDS = '--nk-ends';

/** Whether a card is large now. It is undefined where nobody can change that. */
export const IsLarge = createContext<boolean | undefined>(undefined);

/** Which shape the card has in its grid right now. It is undefined outside of a grid. */
export const WidgetShape = createContext<NockerlWidgetShape | undefined>(undefined);

/** How far a row inside the card is open right now, from 0 to 1, so a graph above the list can give room along with it. */
export const RowOpens = createContext<((part: number) => void) | undefined>(undefined);

/** Makes a card large, or small again. It gets anything that stands in it. */
export const ChangesSize = createContext<(inside: Element) => void>(() => {});
