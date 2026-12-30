/** inbox-each.tsx: the page for inbox-each.browser.ts, a row for several messages in a pane that is as high as a phone. */
import './page';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlInbox, type NockerlInboxOne } from '../packages/react/src/index';
import { MESSAGES } from './inbox-messages';

const HOUR = 3_600_000;
/** `hours` says when each of them came, the newest first. The oldest is number 0, so one more changes nothing about the others. */
interface Shown {
  hours: number[];
  /** So many are new. */
  fresh?: number;
  turn?: number;
}
const each = ({ hours, fresh = 2 }: Shown): NockerlInboxOne[] =>
  hours.map((one, at) => ({
    id: `${hours.length - 1 - at}`, name: `Report ${hours.length - 1 - at}`, ago: `${Math.floor(one)} hours`, when: Date.now() - one * HOUR, isNew: at < fresh,
    words: <p>It says how much snow lies on the way, and who has seen it. Most of these need more than a single line in a row like this one here.</p>,
  }));
let set: (next: Shown) => void;
const opened: string[] = [];
const Page = () => {
  const [shown, setShown] = useState<Shown>({ hours: [] });
  set = setShown;
  return (
    <div key={shown.turn} style={{ width: 419, height: 700, display: 'flex', flexDirection: 'column' }}>
      <NockerlInbox
        entries={[{ id: 'reports', name: 'The snow report has failed', state: 'new', kind: 'failed', from: 'Cable car', ago: 'now', at: 'Today, 2:54 PM', each: each(shown) }, ...MESSAGES.slice(4)]}
        onOpenEach={(row, one) => opened.push(`${row} ${one}`)}
      />
    </div>
  );
};
createRoot(document.getElementById('picture')!).render(<Page />);

/** Where something is in each picture, until nothing has changed for a while. */
async function film(find: string): Promise<(number | undefined)[]> {
  const all: (number | undefined)[] = [];
  for (let still = 0, last = ''; still < 12; ) {
    await new Promise(requestAnimationFrame);
    all.push(document.querySelector(find)?.getBoundingClientRect().top);
    const now = `${all.at(-1)} ${document.querySelector('.nk-ib__rows')!.getBoundingClientRect().height} ${document.querySelector('.nk-ibe__line path')?.getAttribute('d')}`;
    still = now === last ? still + 1 : 0;
    last = now;
  }
  return all;
}
Object.assign(globalThis, { show: (next: Shown) => flushSync(() => set(next)), film, opened });
