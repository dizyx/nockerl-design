/** above-dialog.tsx: the page for above-dialog.browser.ts. It opens a dialog, a drawer or a sheet, above the page or in a stage, and writes down what the page hears. */
import './page';
import { StrictMode, useState, type CSSProperties, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlBottomSheet, NockerlButton, NockerlCopyButton, NockerlDialog, NockerlDrawer, NockerlTextField } from '../packages/react/src/index';

const heard: string[] = [];
const hear = (what: string) => (): void => void heard.push(what);
const nothing = (): void => {};
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) heard.push('the page heard Escape'); });
// Which field a letter went into.
document.addEventListener('input', (e) => heard.push(`typed in ${(e.target as HTMLElement).getAttribute('name')}`), true);
// Some libraries listen on the way down, and would close a dialog of theirs around ours.
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') heard.push('a library heard Escape'); }, true);

/** A name that turns into a field. Escape ends only that. */
function Name() {
  const [edits, setEdits] = useState(false);
  if (!edits) return <NockerlButton id="edit" text="Change the name" onClick={() => setEdits(true)} />;
  return <NockerlTextField name="name" label="Name" value="api-server" onChange={nothing} autoFocus onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setEdits(false); } }} />;
}

/** Where the dialog is written in the page: a row that can be clicked, in a box that is turned and cuts off. */
const AWKWARD: CSSProperties = { width: 60, height: 30, overflow: 'hidden', transform: 'rotate(1deg)', filter: 'brightness(1)', textTransform: 'uppercase', fontSize: 9, whiteSpace: 'nowrap' };

function Page() {
  const [open, setOpen] = useState('');
  const [asks, setAsks] = useState(false);
  const [stage, setStage] = useState<HTMLElement | null>(null);
  const [staged, setStaged] = useState(false);
  const [late, setLate] = useState(false);
  Object.assign(globalThis, {
    show: (what: string, inStage = false) => { setStaged(inStage); setOpen(what); },
    heard: () => heard.splice(0),
    addField: () => setLate(true),
  });
  const close = (): void => setOpen('');
  const where = staged ? { stage } : {};
  const fields = Array.from({ length: 12 }, (_, n) => <NockerlTextField key={n} name={`field-${n + 1}`} label={`Field ${n + 1}`} value="" onChange={nothing} />);
  const parts: Record<string, ReactNode> = {
    dialog: <NockerlDialog open {...where} title="Rename the session" onDismiss={close} onConfirm={close}><NockerlTextField name="first" label="Name" value="api-server" onChange={nothing} /></NockerlDialog>,
    left: <NockerlDrawer open {...where} title="Nockerl" subtitle="dizyx workspace" onDismiss={close}>A list</NockerlDrawer>,
    right: <NockerlDrawer open {...where} edge="right" title="Files" onDismiss={close} footer={<NockerlButton text="Done" onClick={close} />}>A list</NockerlDrawer>,
    stays: <NockerlDialog open title="It stays" onDismiss={nothing} onConfirm={nothing}>Whatever somebody does.</NockerlDialog>,
    sheet: <NockerlBottomSheet open {...where} title="Settings" onDismiss={close}>A list</NockerlBottomSheet>,
  };
  return (
    <div style={{ height: 3000 }}>
      <NockerlButton id="opener" text="Open" onClick={() => setOpen('row')} />
      <NockerlButton id="below" text="Below" onClick={hear('below')} />
      <NockerlCopyButton onCopy={nothing} />
      <NockerlTextField name="page-field" label="A field of the page" value="" onChange={nothing} />
      {late && <NockerlTextField name="late-field" label="A field that arrives late" value="" onChange={nothing} autoFocus />}
      <div style={AWKWARD} onClick={hear('the row')} onPointerDown={hear('the row, down')}>
        <NockerlDialog open={open === 'row'} title="In a row" onDismiss={() => setAsks(true)} onConfirm={close} confirmLabel="Save">
          <p id="words">Some words.</p>
          <Name />
          <NockerlCopyButton onCopy={nothing} />
          <NockerlDialog open={asks} title="Throw it away?" confirmLabel="Throw away" onDismiss={() => setAsks(false)} onConfirm={() => { setAsks(false); close(); }}><p>It is not saved.</p></NockerlDialog>
        </NockerlDialog>
      </div>
      <NockerlDialog open={open === 'high'} title="New task" onDismiss={() => { close(); document.querySelector<HTMLElement>('[name=page-field]')!.focus(); }} onConfirm={close}>{fields}</NockerlDialog>
      {!staged && parts[open]}
      <div ref={setStage} style={{ position: 'fixed', inset: 0, pointerEvents: 'none', willChange: 'transform' }}>{staged && parts[open]}</div>
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<StrictMode><Page /></StrictMode>);
