/** widget-grid.tsx: the page for widget-grid.browser.ts: a page with widgets that scrolls, like the one of an app. Each letter is a card, and shape-of.ts says which shape it has. */
import { fonts } from './look';
import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlWidget, NockerlWidgetGrid, type NockerlWidgetGridItem, type NockerlWidgetShape } from '../packages/react/src/index';
import { shapeOf } from './shape-of';

export interface GridGiven {
  /** Its own width, and how high the window of the page is. */
  wide: number;
  high?: number;
  widgets: string;
  shown?: string;
  /** These have another shape than the one of their name. */
  shapes?: Record<string, NockerlWidgetShape>;
  /** What the app can do: change the order (o), take one away (r) and show what there still is (a). */
  can?: string;
  /** The app hears of a new order, and does nothing. */
  isDeaf?: boolean;
  isMirrored?: boolean;
  /** How large the letters are, in percent. */
  letters?: number;
  /** In each card is a small table with three numbers in a row. */
  hasTables?: boolean;
  /** Nothing in a card opens anything. */
  isStill?: boolean;
  /** Nothing stands below the grid. */
  isLast?: boolean;
  /** This one falls over as long as it is there. */
  fails?: string;
  /** Somebody has gone to another page. */
  isGone?: boolean;
}
export type Box = [x: number, y: number, wide: number, high: number];
const calls: string[] = [];
let put: (next: GridGiven) => void;
let given: GridGiven = { wide: 0, widgets: '' };

const itemOf = (id: string): NockerlWidgetGridItem => ({ id, name: id, shape: given.shapes?.[id] ?? shapeOf(id) });
const ROWS = Array.from({ length: 6 }, (_, i) => ({ id: `${i}`, name: `Node ${i + 1}`, values: ['72 %', i === 3 ? '100 %' : '80 %', '66°'] }));
function One({ id, isStill }: { id: string; isStill: boolean | undefined }) {
  const [many, setMany] = useState(0);
  // Like a graph that asks how much room it has: the browser calculates the whole page for that, before the grid has moved anything.
  const link = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => void link.current?.offsetHeight);
  if (given.fails === id) throw new Error('This one falls over on purpose.');
  if (given.hasTables) return <NockerlWidget title={id} body={{ kind: 'table', rows: ROWS }} />;
  return (
    <NockerlWidget title={id} value={`${many}`} says="clicks" onOpen={isStill ? undefined : () => (calls.push(`open ${id}`), setMany(many + 1))}>
      <a ref={link} href="#nowhere" onClick={(event) => (event.preventDefault(), calls.push(`link ${id}`))}>
        A link
      </a>
      <input aria-label={`Text of ${id}`} defaultValue="text" style={{ width: 60 }} />
    </NockerlWidget>
  );
}

function Page() {
  const [now, setNow] = useState<GridGiven>(given);
  put = (next) => setNow((given = next));
  const { wide, high = 700, widgets, shown, can = 'ora', isDeaf, isMirrored, letters = 100, isStill, isLast, isGone } = now;
  const app = (next: Partial<GridGiven>): void => put({ ...given, ...next });
  return (
    <div id="page" dir={isMirrored ? 'rtl' : 'ltr'} style={{ width: wide, height: high, padding: '0 20px', overflowY: 'auto', ['--type-body-medium-font-size' as string]: `${(14 * letters) / 100}px`, ['--type-body-medium-line-height' as string]: `${(20 * letters) / 100}px` }}>
      <h1 tabIndex={-1} style={{ height: 80, margin: 0 }}>Widgets</h1>
      {!isGone && <NockerlWidgetGrid
        id="grid"
        widgets={[...widgets].map(itemOf)}
        shown={shown === undefined ? undefined : [...shown]}
        onOrder={
          can.includes('o')
            ? (ids) => {
                calls.push(`order ${ids.join('')}`);
                if (!isDeaf) app({ widgets: ids.join('') });
              }
            : undefined
        }
        onRemove={
          can.includes('r')
            ? (id) => {
                calls.push(`remove ${id}`);
                app({ widgets: given.widgets.replace(id, '') });
              }
            : undefined
        }
        onAdd={can.includes('a') ? () => void calls.push('add') : undefined}
      >
        {(id) => <One id={id} isStill={isStill} />}
      </NockerlWidgetGrid>}
      {!isLast && <p style={{ height: 60, margin: 0 }}>Below it</p>}
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<Page />);

/** Where each one is, from the corner of the grid: also those that fade, and the last place as "+". */
function places(): Record<string, Box> {
  const from = document.querySelector('.nk-wg__list')!.getBoundingClientRect();
  const round = (one: number): number => Math.round(one * 10) / 10;
  return Object.fromEntries(
    [...document.querySelectorAll<HTMLElement>('.nk-wg__cell')].map((cell) => {
      const { left, top, width, height } = cell.getBoundingClientRect();
      const name = cell.querySelector('.nk-wdg__title')?.textContent ?? '+';
      return [`${name}${cell.inert ? ' gone' : ''}`, [round(left - from.left), round(top - from.top), round(width), round(height)]];
    }),
  );
}
/** All of them as the page has them, and what somebody hears. */
const order = (): string => [...document.querySelectorAll<HTMLElement>('.nk-wg__cell:not([inert])')].map((cell) => cell.querySelector('.nk-wdg__title')?.textContent ?? '+').join('');
Object.assign(globalThis, { fonts, places, order, calls: () => calls.splice(0), put: (next: GridGiven) => flushSync(() => put(next)), given: () => given });
