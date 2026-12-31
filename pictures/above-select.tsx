/** above-select.tsx: the page for above-select.browser.ts. It has a select in awkward places, and writes down what the page hears. */
import './page';
import { StrictMode, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlButton, NockerlDialog, NockerlSelect, NockerlTextField, type NockerlSelectProps } from '../packages/react/src/index';

const heard: string[] = [];
const hear = (what: string) => (): void => void heard.push(what);
const nothing = (): void => {};
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) heard.push('the page heard Escape'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') heard.push('a library heard Escape'); }, true);

const SIZES = ['Tiny', 'Small', 'Large'].map((label) => ({ value: label, label }));
const MANY = Array.from({ length: 30 }, (_, n) => ({ value: `m${n + 1}`, label: `Model ${n + 1}`, group: n < 15 ? 'In the cloud' : 'On your own machines' }));
const LONG = ['Small', 'Large 4.1 Flash, the one of October'].map((label) => ({ value: label, label }));
const VERY_LONG = [...LONG, { value: 'v', label: 'A name that is longer than the widest list, so that it goes on in a second line', secondary: 'And what stands below it is as long, because it says so much about it' }];

function Select(props: Partial<NockerlSelectProps> & { label: string }) {
  const [value, setValue] = useState<string | null>(props.value ?? null);
  return <NockerlSelect options={SIZES} {...props} value={value} onChange={(next) => { hear(`${props.label}: ${next}`)(); setValue(next); }} />;
}

/** A row that can be clicked, in a box that scrolls, cuts off and is turned a little. */
const AWKWARD: CSSProperties = { width: 200, height: 90, overflow: 'auto', transform: 'translateX(40px)', filter: 'brightness(1)', textTransform: 'uppercase', whiteSpace: 'nowrap' };

function Page() {
  const [high, setHigh] = useState(60);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  Object.assign(globalThis, { heard: () => heard.splice(0), grow: (to: number) => setHigh(to), load: () => setLoaded(true) });
  return (
    <div style={{ height: 3000, position: 'relative' }}>
      <div id="above" style={{ height: high }} />
      <div id="row" style={AWKWARD} onClick={hear('the row')} onPointerDown={hear('the row, down')}>
        <div style={{ width: 180, height: 400 }}><Select label="Size" value="Small" helperText="For all" /></div>
      </div>
      <div style={{ position: 'absolute', left: 300, top: 60, width: 260 }}>
        <Select label="Model" options={MANY} value="m20" grouped />
        <NockerlButton id="below" text="Below" onClick={hear('below')} />
        <NockerlTextField name="page-field" label="A field of the page" value="" onChange={nothing} />
        <NockerlButton id="opener" text="Open" onClick={() => setOpen(true)} />
        {/* Safari on a Mac gives a button no focus when somebody clicks on it. */}
        <div onMouseDown={(e) => e.preventDefault()} style={{ marginTop: 20 }}><Select label="As in Safari" /></div>
      </div>
      <div style={{ position: 'absolute', left: 620, top: 520, width: 200 }}><Select label="At the bottom" value="Large" helperText="A line of help" /></div>
      <div style={{ position: 'absolute', left: 620, top: 400, width: 200 }}><Select label="Still loading" options={loaded ? MANY : SIZES} /></div>
      <div style={{ position: 'absolute', left: 620, top: 60, width: 140 }}><Select label="Long names" options={LONG} value="Small" /></div>
      <div style={{ position: 'absolute', left: 820, top: 60, width: 140 }}><Select label="Near the edge" options={LONG} /></div>
      <div style={{ position: 'absolute', left: 20, top: 400, width: 240 }}><Select label="In two lines" options={VERY_LONG} /></div>
      <NockerlDialog open={open} title="New session" onDismiss={() => setOpen(false)} onConfirm={() => setOpen(false)}>
        <Select label="Engine" options={MANY.slice(0, 5)} />
      </NockerlDialog>
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<StrictMode><Page /></StrictMode>);
