/** scenes-filter.tsx: the filter of a page, as a pill and open. */
import { useState } from 'react';
import { NockerlFacetedBackground, NockerlFilterPill, type NockerlFilterValue } from '../packages/react/src/index';
import { GROUPS, kindsFor, LAST, PROJECTS, shownFor, Widgets } from './filter-data';
import type { Scene } from './scene';

const HIGH = 860;
/** The window has room for the whole picture, with the 16 pixels around the page. Without that, the browser gives it another size for a moment, and the filter moves. */
const WINDOW = HIGH + 2 * 16;

function Page({ value: first = {}, isOpen = false }: { value?: NockerlFilterValue; isOpen?: boolean }) {
  const [value, setValue] = useState(first);
  const shown = shownFor(value);
  return (
    <div style={{ position: 'relative', height: HIGH, overflow: 'hidden', isolation: 'isolate' }}>
      <NockerlFacetedBackground bare reduced />
      <div style={{ position: 'absolute', inset: 0, overflow: 'auto', padding: '24px 12px', boxSizing: 'border-box' }}>
        <h1 style={{ margin: '0 0 16px', font: '200 32px/40px var(--font-family-sans)' }}>Widgets</h1>
        <Widgets of={shown} />
        <NockerlFilterPill count={shown.length} says="widgets" kinds={kindsFor(value)} groups={GROUPS} projects={PROJECTS} last={LAST} value={value} onChange={setValue} defaultExpanded={isOpen} />
      </div>
    </div>
  );
}

export const FILTER: Scene[] = [
  { name: 'filter-pill', widths: [443], high: WINDOW, show: () => <Page /> },
  { name: 'filter-pill-open', widths: [443, 1280], high: WINDOW, show: () => <Page isOpen value={{ kind: 'code', projects: ['garden-design'] }} /> },
  { name: 'filter-pill-several', widths: [443], high: WINDOW, show: () => <Page isOpen value={{ projects: ['garden-design', 'garden-voice', 'kitchen', 'sails'] }} /> },
];
