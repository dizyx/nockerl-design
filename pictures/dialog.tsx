/** dialog.tsx: the page for dialog.browser.ts, a dialog with one of each field in it. It writes down what it was asked to do. */
import './page';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlCheckbox, NockerlDialog, NockerlSelect, NockerlTextArea, NockerlTextField } from '../packages/react/src/index';

const asked: string[] = [];

function Page() {
  const [stage, setStage] = useState<HTMLElement | null>(null);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [model, setModel] = useState('large');
  const [sure, setSure] = useState(false);
  const [works, setWorks] = useState(false);
  Object.assign(globalThis, { works: setWorks });
  return (
    <div ref={setStage} style={{ position: 'relative', height: 720 }}>
      <NockerlDialog open stage={stage} title="Rename the session" loading={works} onConfirm={() => asked.push('yes')} onDismiss={() => asked.push('no')}>
        <p>Some words.</p>
        <NockerlTextField label="Name" value={name} onChange={setName} />
        <NockerlTextArea label="Note" value={note} onChange={setNote} />
        <NockerlSelect label="Model" value={model} onChange={setModel} options={[{ value: 'large', label: 'Large' }, { value: 'small', label: 'Small' }]} />
        <NockerlCheckbox label="For every device" checked={sure} onChange={() => setSure(!sure)} />
      </NockerlDialog>
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<Page />);
Object.assign(globalThis, { asked: () => asked.splice(0) });
