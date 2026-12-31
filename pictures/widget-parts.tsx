/** widget-parts.tsx: the page for widget-parts.browser.ts. One part in a card that is as wide and as high as the test says, or as high as it wants. */
import { fonts } from './look';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlBarList,
  NockerlMarkLine,
  NockerlPeakChart,
  NockerlSurface,
  NockerlWidgetRows,
  NockerlWidgetTable,
  type NockerlBarListProps,
  type NockerlMarkLineProps,
  type NockerlPeakChartProps,
  type NockerlWidgetRowsProps,
  type NockerlWidgetTableProps,
} from '../packages/react/src/index';

export interface PartsGiven {
  wide: number;
  /** Without it, the card is as high as what is in it. */
  high?: number;
  rows?: NockerlWidgetRowsProps;
  table?: NockerlWidgetTableProps;
  marks?: NockerlMarkLineProps;
  peaks?: NockerlPeakChartProps;
  bars?: NockerlBarListProps;
}
const opened: string[] = [];
let put: (next: PartsGiven) => void;

function Page() {
  const [{ wide, high, rows, table, marks, peaks, bars }, setGiven] = useState<PartsGiven>({ wide: 171 });
  put = setGiven;
  const onOpen = (id: string): void => void opened.push(id);
  return (
    <NockerlSurface style={{ boxSizing: 'content-box', width: wide, height: high, margin: 40, padding: 16, display: 'flex', flexDirection: 'column' }}>
      {rows && <NockerlWidgetRows onOpen={onOpen} {...rows} />}
      {table && <NockerlWidgetTable onOpen={onOpen} {...table} />}
      {marks && <NockerlMarkLine onOpen={onOpen} {...marks} />}
      {peaks && <NockerlPeakChart height="fill" {...peaks} />}
      {bars && <NockerlBarList height="fill" onOpen={onOpen} {...bars} />}
    </NockerlSurface>
  );
}
createRoot(document.getElementById('picture')!).render(<Page />);
Object.assign(globalThis, { fonts, opened: () => opened.splice(0), put: (next: PartsGiven) => flushSync(() => put(next)) });
