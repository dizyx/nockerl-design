/** combobox.tsx: the page for combobox.browser.ts. Includes awkward containers, dialog, window, multi-select, and 264 entries. */
import './page';
import { StrictMode, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlButton, NockerlCombobox, NockerlDialog, NockerlTextField, NockerlWindow, type NockerlComboboxOption } from '../packages/react/src/index';

const heard: string[] = [];
const hear = (what: string) => (): void => void heard.push(what);

const PLANTS: NockerlComboboxOption[] = [
  { value: 'm-pine', label: 'Mountain pine', secondary: 'North ridge', group: 'Trees', status: 'success' },
  { value: 'p-cone', label: 'Pine cone', secondary: 'Dry seed', group: 'Trees', status: 'info' },
  { value: 'dead', label: 'Dead spruce', secondary: 'Winter storm', group: 'Trees', status: 'error', disabled: true },
  { value: 'uber', label: 'Überwinterung', secondary: 'Frost care', group: 'Care', status: 'warning' },
  { value: 'mint', label: 'Café mint', secondary: 'South garden bed', group: 'Herbs', status: 'idle' },
  { value: 'sage', label: 'Sage', secondary: 'Pine companion', group: 'Herbs' },
];

const TAGS: NockerlComboboxOption[] = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'kt', label: 'Kotlin' },
  { value: 'sw', label: 'Swift' },
  { value: 'css', label: 'CSS' },
  { value: 'sql', label: 'SQL' },
];

const MANY_264: NockerlComboboxOption[] = Array.from({ length: 264 }, (_, i) => ({
  value: `st-${i + 1}`,
  label: i === 240 ? 'Station Übersee 241' : `Weather station ${i + 1}`,
  secondary: i % 3 === 0 ? `North ridge · ${600 + i * 5}m` : `Valley meadow · ${300 + i * 4}m`,
  group: i < 88 ? 'High ridge' : i < 176 ? 'Mid slope' : 'Valley',
  status: i % 7 === 0 ? 'warning' : 'success',
}));

const AWKWARD: CSSProperties = {
  width: 220,
  height: 90,
  overflow: 'auto',
  transform: 'translateX(40px)',
  filter: 'brightness(1)',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
};

function Page() {
  const [clipped, setClipped] = useState<string | null>('m-pine');
  const [plant, setPlant] = useState<string | null>('mint');
  const [tags, setTags] = useState<string[]>(['ts', 'kt']);
  const [station, setStation] = useState<string | null>(null);
  const [watched, setWatched] = useState<string[]>([]);
  const [bottomVal, setBottomVal] = useState<string | null>('p-cone');
  const [dlgOpen, setDlgOpen] = useState(false);
  const [dlgVal, setDlgVal] = useState<string | null>(null);
  const [winOpen, setWinOpen] = useState(false);
  const [winVal, setWinVal] = useState<string | null>(null);

  Object.assign(globalThis, { heard: () => heard.splice(0) });

  return (
    <div style={{ height: 1400, position: 'relative' }}>
      <div id="row" style={AWKWARD} onClick={hear('the row')} onPointerDown={hear('the row, down')}>
        <div style={{ width: 200, height: 300 }}>
          <NockerlCombobox label="Clipped" options={PLANTS} value={clipped} onChange={(v) => { hear(`Clipped:${v}`)(); setClipped(v); }} />
        </div>
      </div>

      <div style={{ position: 'absolute', left: 320, top: 20, width: 280, display: 'grid', gap: 16 }}>
        <div id="single-wrap">
          <NockerlCombobox label="Plant" options={PLANTS} value={plant} onChange={(v) => { hear(`Plant:${v}`)(); setPlant(v); }} grouped helperText="Pick one" />
        </div>
        <div id="multi-wrap">
          <NockerlCombobox label="Tags" options={TAGS} multiple value={tags} onChange={(v) => { hear(`Tags:${v.join(',')}`)(); setTags(v); }} />
        </div>
        <div id="many-wrap">
          <NockerlCombobox label="Stations 264" options={MANY_264} value={station} onChange={setStation} grouped />
        </div>
        <div id="watched-wrap">
          <NockerlCombobox label="Watched" options={MANY_264} multiple value={watched} onChange={setWatched} />
        </div>
        <div id="sm-wrap">
          <NockerlCombobox label="Small" options={PLANTS} value={null} onChange={() => {}} size="sm" />
        </div>
        <NockerlTextField label="Next field" value="" onChange={() => {}} />
        <div style={{ display: 'flex', gap: 8 }}>
          <NockerlButton id="open-dlg" text="Dialog" onClick={() => setDlgOpen(true)} />
          <NockerlButton id="open-win" text="Window" onClick={() => setWinOpen(true)} />
        </div>
      </div>

      <div id="bottom-wrap" style={{ position: 'absolute', left: 660, top: 530, width: 220 }}>
        <NockerlCombobox label="At bottom" options={PLANTS} value={bottomVal} onChange={setBottomVal} helperText="Near edge" />
      </div>

      <NockerlDialog open={dlgOpen} title="Choose in dialog" onDismiss={() => setDlgOpen(false)} onConfirm={() => setDlgOpen(false)}>
        <NockerlCombobox label="Dialog plant" options={PLANTS} value={dlgVal} onChange={(v) => { hear(`Dialog:${v}`)(); setDlgVal(v); }} />
      </NockerlDialog>

      <NockerlWindow open={winOpen} title="Choose in window" onDismiss={() => setWinOpen(false)}>
        <NockerlCombobox label="Window plant" options={PLANTS} value={winVal} onChange={(v) => { hear(`Window:${v}`)(); setWinVal(v); }} />
      </NockerlWindow>
    </div>
  );
}

createRoot(document.getElementById('picture')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
