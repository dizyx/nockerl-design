/** graphs.tsx: the page for graphs.browser.ts, both small graphs in a box that is as wide as the test says, and as far down. */
import './page';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlBarList, NockerlPeakChart, type NockerlBarRow, type NockerlPeak } from '../packages/react/src/index';

export interface GraphsGiven { wide: number; down?: number; bars?: NockerlBarRow[]; peaks?: NockerlPeak[]; height?: number; opens?: boolean }
const opened: string[] = [];
let put: (next: GraphsGiven) => void;

function Page() {
  const [{ wide, down = 0, bars, peaks, height, opens }, setGiven] = useState<GraphsGiven>({ wide: 224 });
  put = setGiven;
  const onOpen = opens ? (id: string) => void opened.push(id) : undefined;
  return (
    <div style={{ width: wide, margin: `${down + 40}px 40px 400px` }}>
      {bars && <NockerlBarList bars={bars} onOpen={onOpen} />}
      {peaks && <NockerlPeakChart peaks={peaks} height={height} onOpen={onOpen} />}
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<Page />);
Object.assign(globalThis, { opened: () => opened.splice(0), put: (next: GraphsGiven) => flushSync(() => put(next)) });
