/** opens.tsx: the page for opens.browser.ts. Fields that open something below themselves, and a line of text below all of it. */
import './look';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlOpeningFields } from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);
/** What stands in a field is as high as this. */
const HIGH = { model: 100, how: 220, sampling: 60 };

function Fields({ names }: { names: string[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const fields = names.map((id) => ({ id, label: id, content: <div style={{ height: HIGH[id as keyof typeof HIGH] }}>{`Everything about ${id}`}</div> }));
  return <NockerlOpeningFields fields={fields} open={open} onOpenChange={setOpen} />;
}

let turn = 0;
Object.assign(globalThis, {
  show: (names: string[], width: number) =>
    flushSync(() =>
      root.render(
        <div key={turn++} style={{ width }}>
          <Fields names={names} />
          <p id="after" style={{ margin: 0 }}>Below all of it</p>
        </div>,
      ),
    ),
});
