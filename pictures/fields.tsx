/** fields.tsx: the page for fields.browser.ts. One of each field, in a form, a dialog, a sheet and a drawer, and cards to choose from. */
import { fonts } from './look';
import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlBottomSheet,
  NockerlCheckbox,
  NockerlDialog,
  NockerlDrawer,
  NockerlNumberTiles,
  NockerlRadioGroup,
  NockerlSelect,
  NockerlSlider,
  NockerlSwitch,
  NockerlTextArea,
  NockerlTextField,
} from '../packages/react/src/index';

const nothing = (): void => {};
const root = createRoot(document.getElementById('picture')!);
const two = [{ value: 'a', label: 'First' }, { value: 'b', label: 'Second' }];

function Numbers() {
  const [values, set] = useState<Record<string, number>>({});
  const one = (id: string, label: string, own: number, max: number) => ({ id, label, own, value: values[id], min: 0, max, step: 0.05 });
  const numbers = [one('temperature', 'Temperature', 1, 2), one('top_p', 'Top P', 1, 1), one('min_p', 'Min P', 0, 1), one('repetition', 'Repetition', 1, 2)];
  return <NockerlNumberTiles label="Sampling" numbers={numbers} onChange={(id, value) => set((before) => ({ ...before, [id]: value }))} onReset={() => set({})} />;
}

const fields = [
  <NockerlTextField key="1" label="Name" value="First" />,
  <NockerlTextField key="2" label="Branch" value="First" />,
  <NockerlSelect key="3" label="Model" options={two} value="a" onChange={nothing} />,
  <NockerlTextArea key="4" label="Message" value="First" />,
  <NockerlTextArea key="5" label="Note" value="First" helperText="For everybody" />,
  <NockerlRadioGroup key="6" label="Where it runs" options={two} value="a" />,
  <NockerlCheckbox key="7" checked label="Remember it" />,
  <NockerlSwitch key="8" checked label="Wake me up" />,
  <NockerlSlider key="9" label="Volume" value={40} onChange={nothing} />,
  <NockerlSelect key="10" label="Voice" options={two} value="a" onChange={nothing} />,
];
const PLACES = {
  form: <form style={{ display: 'grid', gap: 'var(--space-5)' }}>{fields}</form>,
  dialog: <NockerlDialog open title="New session" onDismiss={nothing} onConfirm={nothing}>{fields}</NockerlDialog>,
  sheet: <NockerlBottomSheet open title="New session" onDismiss={nothing}>{fields}</NockerlBottomSheet>,
  drawer: <NockerlDrawer open title="New session" onDismiss={nothing}>{fields}</NockerlDrawer>,
};

async function show(what: ReactNode): Promise<void> {
  await fonts;
  flushSync(() => root.render(<></>));
  flushSync(() => root.render(what));
  for (let i = 0; i < 4; i++) await new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn)));
}

Object.assign(globalThis, {
  showFields: (where: keyof typeof PLACES) => show(PLACES[where]),
  // Three beside each other, and no room for their words.
  showRow: (width: number) =>
    show(
      <div id="row" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, width }}>
        <NockerlTextField label="Name" value="api-server" />
        <NockerlTextArea label="Note" value="api-server" />
        <NockerlSelect label="Model" options={[{ value: 'a', label: 'DeepSeek: DeepSeek V4.1 Flash 1017' }]} value="a" onChange={nothing} />
      </div>,
    ),
  showTiles: (howMany: number, width: number | 'fit-content') =>
    show(
      <div style={{ width }}>
        <NockerlRadioGroup label="Account" showLabel={false} variant="tile" value="0" options={Array.from({ length: howMany }, (_, i) => ({ value: `${i}`, label: 'Studio', used: 0.6, description: '40% left', note: 'until Sun' }))} />
      </div>,
    ),
  showNumbers: (width: number) =>
    show(
      <div style={{ width }}>
        <Numbers />
      </div>,
    ),
  showCards: (howMany: number, width: number) =>
    show(
      <div style={{ width }}>
        <NockerlRadioGroup label="Notifications" variant="card" orientation="horizontal" value="0" options={Array.from({ length: howMany }, (_, i) => ({ value: `${i}`, label: 'Questions', description: 'Only when somebody waits' }))} />
      </div>,
    ),
});
