/** waits.tsx: the page for waits.browser.ts, a long message that waits while somebody writes the next one. It writes down what somebody has chosen. */
import './page';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlMessage, NockerlTextField, type NockerlMessageWaits } from '../packages/react/src/index';

interface State { waits: NockerlMessageWaits | undefined; waitsReason?: string; waitsUntil?: string; canGoBack?: boolean }
const chosen: string[] = [];
let put: (next: State) => void;

function Page() {
  const [{ canGoBack, ...state }, setState] = useState<State>({ waits: 'nextStep' });
  const [draft, setDraft] = useState('');
  put = setState;
  return (
    <div style={{ padding: '0 12px 600px' }}>
      <NockerlMessage
        from="user"
        status="sent"
        meta={['3:20 PM']}
        // Its beginning is above the window when somebody is at its end.
        media={<div style={{ height: 1200 }} />}
        {...state}
        onWaitsChange={(waits) => {
          chosen.push(waits);
          setState({ waits });
        }}
        onTakeBack={canGoBack ? () => {
          chosen.push('back');
          setState({ waits: undefined });
        } : undefined}
        actions={[{ label: 'Discard', onClick: () => chosen.push('discard') }]}
      >
        <p>Leave the login alone</p>
      </NockerlMessage>
      <NockerlTextField label="Next message" value={draft} onChange={setDraft} />
    </div>
  );
}
createRoot(document.getElementById('picture')!).render(<Page />);
Object.assign(globalThis, { chosen: () => chosen.splice(0), put: (next: State) => flushSync(() => put(next)) });
