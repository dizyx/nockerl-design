/**
 * scenes-inbox.tsx: the inbox as it opens, with its menu, with one message open, and while somebody searches. And every sign that a row can have.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { NockerlInbox, type NockerlInboxEntry } from '../packages/react/src/index';
import { ARCHIVE, FILTERS, MESSAGES, REPORTS, SNOW } from './inbox-messages';
import type { Scene } from './scene';

const nothing = (): void => undefined;
const does = { count: 4, onShow: nothing, onOpen: nothing, onRead: nothing, onArchive: nothing, onReadAll: nothing, onArchiveRead: nothing, onSearch: nothing, onFilter: nothing };

const opens: Scene = { name: 'inbox', widths: [443, 400], show: () => <NockerlInbox {...does} entries={MESSAGES} /> };
const one: Scene = { name: 'inbox-open', widths: [443, 400], show: () => <NockerlInbox {...does} entries={MESSAGES.slice(0, 5)} firstOpen="snow" /> };

/** A row for several messages, and the first of them is open. */
function First({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current!.querySelector<HTMLElement>('.nk-ibe__head')!.click(), []);
  return <div ref={box}>{children}</div>;
}
const each: Scene = {
  name: 'inbox-each',
  widths: [443, 400],
  show: () => (
    <First>
      <NockerlInbox {...does} entries={[REPORTS, ...MESSAGES.slice(3, 5)]} firstOpen="reports" />
    </First>
  ),
};

/** Presses the three dots, like a mouse. */
function Dots({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => void box.current!.querySelector('[aria-haspopup="menu"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })), []);
  return <div ref={box}>{children}</div>;
}
const menu: Scene = {
  name: 'inbox-menu',
  widths: [443, 400],
  show: () => (
    <Dots>
      <NockerlInbox {...does} entries={MESSAGES.slice(0, 5)} />
    </Dots>
  ),
};

const [project, ...others] = FILTERS;
const search: Scene = {
  name: 'inbox-search',
  widths: [443, 400],
  show: () => (
    <NockerlInbox
      {...does} search="snow" filters={[{ ...project!, chosen: 'lake' }, ...others]}
      entries={[SNOW, ...ARCHIVE, { id: 'door', name: 'The back door stays closed', state: 'archived', from: 'Lake hut', ago: 'November 2', at: 'November 2, 8:00 AM', found: 'until the last snow is gone. Whoever wants to go into the cellar takes the stairs in the hall' }]}
    />
  ),
};

/** The mouse stands on a row, and the arrow at its end is a check and a box. */
const mouse: Scene = { name: 'inbox-mouse', widths: [472], mouse: '.nk-ibr:nth-child(3) .nk-ibr__says', show: () => <NockerlInbox {...does} onClose={nothing} entries={MESSAGES.slice(1, 7)} /> };

const row = (id: string, name: string, more: Partial<NockerlInboxEntry>): NockerlInboxEntry => ({ id, name, state: 'new', from: 'Cable car', ago: '30 minutes', at: 'Today, 2:30 PM', ...more });
const SIGNS: NockerlInboxEntry[] = [
  row('waits', 'A question about the old stove', { state: 'waits', from: 'Keeper' }),
  row('failed', 'The snow report has failed 6 times', { kind: 'failed', ago: 'now', fresh: '1 new' }),
  row('timer', 'The bell rings in ten minutes', { kind: 'timer', from: 'Keeper, every evening' }),
  row('urgent', 'The last car goes in ten minutes', { flag: 'urgent' }),
  row('loads', 'The wood runs out tonight', { flag: 'important', from: 'Mountain hut' }),
  row('answered', 'A school class wants to sleep in the room under the roof', { state: 'read', outcome: 'Allowed', from: 'Lake hut' }),
  row('failed before', 'The snow report has failed', { state: 'read', kind: 'failed' }),
  row('timer before', 'The bread is done in an hour', { state: 'read', kind: 'timer' }),
  row('archived', 'The first car goes at eight', { state: 'archived', ago: 'December 4' }),
];
const signs: Scene = {
  name: 'inbox-signs',
  widths: [900],
  waitFor: '.nk-ib__gray',
  show: () => (
    <div className="row" style={{ alignItems: 'start', gap: 16 }}>
      <div style={{ width: 419 }}>
        <NockerlInbox {...does} count={5} show="all" entries={SIGNS} firstOpen="loads" />
      </div>
      <div className="column" style={{ width: 419 }}>
        <NockerlInbox {...does} count={0} show="archived" entries={[]} />
        <NockerlInbox {...does} count={0} search="stairs" entries={[]} />
        <NockerlInbox {...does} count={1} entries={[SIGNS[3]!]} hasFailed onRetry={nothing} />
        <NockerlInbox {...does} count={undefined} entries={[]} isLoading />
      </div>
    </div>
  ),
};

export const INBOX: Scene[] = [opens, one, each, menu, search, mouse, signs];
