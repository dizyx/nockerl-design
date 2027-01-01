/** segment.tsx: the page for segment.browser.ts. One control with three words, and the middle one chosen, also a small one with signs and little room. */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlSegmentedControl } from '../packages/react/src/index';
import type { NockerlSegmentedControlProps } from '../packages/react/src/index';

const nothing = (): void => {};
const root = createRoot(document.getElementById('picture')!);
const segments = [
  { value: 'garden', label: 'Garden' },
  { value: 'weather', label: 'Weather station' },
  { value: 'hut', label: 'Hut' },
];

const withSigns = [
  { value: 'greenhouse', label: 'Greenhouse', icon: 'sun' as const },
  { value: 'weather', label: 'Cloud agent', icon: 'moon' as const },
  { value: 'hut', label: 'Mountain hut', icon: 'grid' as const },
];

async function show(wide: number, control: Partial<NockerlSegmentedControlProps>): Promise<void> {
  await fonts;
  flushSync(() => root.render(<></>));
  flushSync(() =>
    root.render(
      <div style={{ width: wide }}>
        <NockerlSegmentedControl label="Where" segments={segments} value="weather" onChange={nothing} {...control} />
      </div>,
    ),
  );
  for (let i = 0; i < 4; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
}

Object.assign(globalThis, {
  showSegment: (fullWidth: boolean) => show(360, { fullWidth }),
  showWithSigns: (wide: number) => show(wide, { fullWidth: true, size: 'sm', segments: withSigns }),
});
