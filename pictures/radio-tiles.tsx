/** radio-tiles.tsx: the page for radio-tiles.browser.ts. Three tiles in every kind of place they can stand. */
import './page';
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import { NockerlRadioGroup } from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);
const OPTIONS = Array.from({ length: 3 }, (_, i) => ({ value: `${i}`, label: 'Studio', used: 0.6, description: '40% left', note: 'until Sun' }));
const group = () => <NockerlRadioGroup label="Account" showLabel={false} variant="tile" value="0" options={OPTIONS} />;

/** A grid, a flex row, a grid with a box in its cell, a block, a box that fits its content in a block, and one that fits in 337. */
const PLACES: Record<string, ReactNode> = {
  grid: <div id="place" style={{ display: 'grid', width: 337 }}>{group()}</div>,
  flex: <div id="place" style={{ display: 'flex', width: 337 }}>{group()}</div>,
  cell: (
    <div id="place" style={{ display: 'grid', width: 337 }}>
      <div>{group()}</div>
    </div>
  ),
  block: <div id="place" style={{ width: 800 }}>{group()}</div>,
  fit: (
    <div style={{ width: 800 }}>
      <div id="place" style={{ width: 'fit-content' }}>{group()}</div>
    </div>
  ),
  narrow: (
    <div style={{ width: 337 }}>
      <div id="place" style={{ width: 'fit-content' }}>{group()}</div>
    </div>
  ),
};

async function show(where: string): Promise<void> {
  await fonts;
  flushSync(() => root.render(<></>));
  flushSync(() => root.render(PLACES[where]!));
  for (let i = 0; i < 4; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
}

Object.assign(globalThis, { show });
