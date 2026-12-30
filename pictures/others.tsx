/** others.tsx: the page for others.browser.ts, a message from somewhere else with one text after the other in it. */
import { fonts } from './look';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlCodeBlock, NockerlMessage, NockerlProse, NockerlProseTable, type NockerlMessageSender } from '../packages/react/src/index';

const LONG = 'The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait at 30 seconds and add a little randomness, so that not every client comes back at the same moment.';
const ITEMS = ['the prices of the used books', LONG, 'the opening hours', 'the page about the shop'];
const TEXTS: Record<string, ReactNode> = {
  'plain words': `${LONG} ${LONG}`,
  paragraphs: [<p key="1">It is out.</p>, <p key="2">{LONG}</p>, <p key="3">{LONG}</p>],
  'a list': (
    <NockerlProse>
      <p>
        Four things are <strong>left</strong>, and <code>none</code> of them is urgent:
      </p>
      <ul>
        {ITEMS.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </NockerlProse>
  ),
  'a heading': (
    <NockerlProse>
      <h2>The new version</h2>
      <p>{LONG}</p>
      <p>{LONG}</p>
    </NockerlProse>
  ),
  'a table': (
    <NockerlProse>
      <NockerlProseTable>
        <tbody>
          {ITEMS.map((item, i) => (
            <tr key={item}>
              <td>{item}</td>
              <td>{i}</td>
            </tr>
          ))}
        </tbody>
      </NockerlProseTable>
    </NockerlProse>
  ),
  code: <NockerlCodeBlock filename="Output" code={Array.from({ length: 30 }, (_, i) => `${i + 1} tests completed`).join('\n')} />,
  // Its fourth line saves less than the button takes.
  'four lines': ['One.', 'Two.', 'Three.', 'Four.'].map((line) => <div key={line}>{line}</div>),
  'five lines': ['One.', 'Two.', 'Three.', 'Four.', 'Five.'].map((line) => <div key={line}>{line}</div>),
  'a link at the end': (
    <p>
      {LONG} {LONG} <a href="#end">All of it</a>
    </p>
  ),
};

const root = createRoot(document.getElementById('picture')!);
document.getElementById('picture')!.className = 'chat';
let shown = 0;
let opened = 0;
async function show(name: string, sender: NockerlMessageSender = { name: 'Releases', of: 'Bookshop' }): Promise<void> {
  await fonts;
  shown++;
  flushSync(() =>
    root.render(
      <div key={shown}>
        <div style={{ height: 40 }} />
        <NockerlMessage from="other" sender={{ ...sender, onOpen: () => void opened++ }}>
          {TEXTS[name]}
        </NockerlMessage>
        <div style={{ height: 1600 }} />
      </div>,
    ),
  );
}
Object.assign(globalThis, { show, opened: () => opened });
