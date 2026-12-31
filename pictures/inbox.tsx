/** inbox.tsx: the page for inbox.browser.ts, an inbox in a pane that is as high as a phone. */
import './page';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlInbox, type NockerlInboxEntry } from '../packages/react/src/index';
import { ARCHIVE, InboxApp, MESSAGES } from './inbox-messages';

/** Every fourth name needs two lines, and the text of every fifth message is much longer than twelve. */
const message = (i: number): NockerlInboxEntry => ({
  id: `${i}`,
  name: i % 4 ? `Message ${i}` : `Message ${i} has a name that is so long that it needs a second line`,
  state: i < 4 || i >= 200 ? 'new' : 'read',
  from: 'Mountain hut',
  ago: `${i} hours`,
  at: `Today, ${i}:00 AM`,
  words: Array.from({ length: i % 5 ? 1 : 9 }, (_, at) => <p key={at}>Paragraph {at} says how much snow lies on the way, and who has seen it. Most of them need more than a single line here.</p>),
});

type Changes = Record<number, Partial<NockerlInboxEntry>>;
interface Shown {
  order: number[];
  changes?: Changes | undefined;
  more?: { width?: number; firstOpen?: string } | undefined;
}
const entriesOf = ({ order, changes }: Shown): NockerlInboxEntry[] => order.map((i) => ({ ...message(i), ...changes?.[i] }));
const nothing = (): void => undefined;
/** The rows as the app has them, or an app that sorts and searches by itself. With another number, the inbox was away in between. */
let set: (next: Shown & { app?: boolean; turn: number }) => void;
let turn = 0;
const Page = () => {
  const [shown, setShown] = useState<Parameters<typeof set>[0]>({ order: [], turn });
  set = setShown;
  return (
    <div key={shown.turn} id="pane" style={{ width: shown.more?.width ?? 419, height: 700, display: 'flex', flexDirection: 'column' }}>
      {shown.app ? <InboxApp messages={[...MESSAGES, ...ARCHIVE, ...entriesOf(shown)]} /> : <NockerlInbox entries={entriesOf(shown)} firstOpen={shown.more?.firstOpen} onOpen={nothing} onRead={nothing} onArchive={nothing} />}
    </div>
  );
};
createRoot(document.getElementById('picture')!).render(<Page />);

type Places = Record<string, number>;
const near = (one: number): number => Math.round(one * 10) / 10;
/** Where the rows are that somebody sees. */
function places(): Places {
  const view = document.querySelector('.nk-ib__scrolls')!.getBoundingClientRect();
  const rows = [...document.querySelectorAll<HTMLElement>('.nk-ibr')].map((row) => [/^Message \d+/.exec(row.textContent ?? '')?.[0] ?? '', row.getBoundingClientRect()] as const);
  return Object.fromEntries(rows.filter(([, { bottom, top, height }]) => height > 0 && bottom > view.top && top < view.bottom).map(([name, { top }]) => [name.replace('Message ', '#'), near(top)]));
}
/** Calls `look` in each picture, until nothing has moved for a while. */
async function film<What>(look: () => What): Promise<What[]> {
  const all: What[] = [];
  for (let still = 0, last = ''; still < 12; ) {
    await new Promise(requestAnimationFrame);
    all.push(look());
    const now = JSON.stringify([places(), all.at(-1)]);
    still = now === last ? still + 1 : 0;
    last = now;
  }
  return all;
}

Object.assign(globalThis, {
  places,
  film,
  rest: () => film(() => 0),
  app: (order: number[]) => flushSync(() => set({ order, app: true, turn: ++turn })),
  show: (order: number[], changes?: Changes, more?: Shown['more']) => flushSync(() => set({ order, changes, more, turn: ++turn })),
  /** The rows after a change: where each one is in the same moment, and where it is when everything has come to rest. */
  async change(order: number[], changes?: Changes, more?: Shown['more']): Promise<{ before: Places; at: Places; after: Places }> {
    const before = places();
    flushSync(() => set({ order, changes, more, turn }));
    const at = places();
    await film(() => 0);
    return { before, at, after: places() };
  },
});
