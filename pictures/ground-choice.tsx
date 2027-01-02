/**
 * ground-choice.tsx: browser harness for ground-choice.browser.ts.
 * Tests @container switching (narrow container inside a wide window vs wide container),
 * chosen strip expansion, keyboard navigation, and visible :focus-visible ring on an unselected strip.
 */
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlGroundChoice, NockerlSurface, type NockerlGround } from '../packages/react/src/index';
import './look';

const root = createRoot(document.getElementById('picture')!);

function Controlled({ initial = 'plates', boxWidth }: { initial?: NockerlGround; boxWidth: number }) {
  const [value, setValue] = useState<NockerlGround>(initial);
  return (
    <div style={{ width: boxWidth }}>
      <NockerlSurface level={1} style={{ padding: 16 }}>
        <NockerlGroundChoice value={value} onChange={setValue} />
      </NockerlSurface>
    </div>
  );
}

function Fixed({ initial = 'plates', boxWidth }: { initial?: NockerlGround; boxWidth: number }) {
  return (
    <div style={{ width: boxWidth }}>
      <NockerlSurface level={1} style={{ padding: 16 }}>
        <NockerlGroundChoice value={initial} onChange={() => undefined} />
      </NockerlSurface>
    </div>
  );
}

function mountChoice(boxWidth: number, controlled = true, initial: NockerlGround = 'plates'): void {
  flushSync(() =>
    root.render(controlled ? <Controlled initial={initial} boxWidth={boxWidth} /> : <Fixed initial={initial} boxWidth={boxWidth} />),
  );
}

Object.assign(globalThis, { mountChoice });
