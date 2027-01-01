/** segment.tsx: the page for segment.browser.ts. One control with three words, and the middle one chosen. */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlSegmentedControl } from '../packages/react/src/index';

const nothing = (): void => {};
const root = createRoot(document.getElementById('picture')!);
const segments = [
  { value: 'garden', label: 'Garden' },
  { value: 'weather', label: 'Weather station' },
  { value: 'hut', label: 'Hut' },
];

async function show(fullWidth: boolean): Promise<void> {
  await fonts;
  flushSync(() => root.render(<></>));
  flushSync(() =>
    root.render(
      <div style={{ width: 360 }}>
        <NockerlSegmentedControl label="Where" segments={segments} value="weather" onChange={nothing} fullWidth={fullWidth} />
      </div>,
    ),
  );
  for (let i = 0; i < 4; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
}

Object.assign(globalThis, { showSegment: show });
