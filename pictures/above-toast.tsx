/** above-toast.tsx: the page for above-toast.browser.ts. A small app with a field, a dialog and a host for messages, which come from outside of React. */
import './page';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlButton, NockerlDialog, NockerlTextField, NockerlToastHost, nockerlToast, type NockerlToastPlace } from '../packages/react/src/index';

const heard: string[] = [];
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) heard.push('the page heard Escape'); });

function App() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [place, setPlace] = useState<NockerlToastPlace | ''>('');
  Object.assign(globalThis, { say: nockerlToast, heard: () => heard.splice(0), hostAt: setPlace, act: () => nockerlToast({ message: 'Deleted', actionLabel: 'Undo', onAction: () => heard.push('Undo') }) });
  return (
    <main style={{ height: 1500 }} onClick={() => heard.push('a click on the page')}>
      <NockerlTextField label="Message" name="message" value={text} onChange={setText} />
      <NockerlButton id="opener" text="Open" onClick={() => setOpen(true)} />
      <section>
        <NockerlDialog open={open} title="New task" onDismiss={() => setOpen(false)} onConfirm={() => nockerlToast({ intent: 'error', title: 'Failed to create task', message: 'The server does not answer.', duration: 0 })}>
          <NockerlTextField label="Title" name="title" value={text} onChange={setText} />
        </NockerlDialog>
        <div>{place && <NockerlToastHost place={place} />}</div>
      </section>
    </main>
  );
}
createRoot(document.getElementById('picture')!).render(<StrictMode><App /></StrictMode>);
