/**
 * InboxDemo.tsx: the inbox of a mountain hut. Every message opens, and is gray from then on. An answer takes the hand away, the magnifier also looks into
 * the texts, and the buttons above bring something new.
 */
import { useState } from 'react';
import { NockerlButton, NockerlInbox, type NockerlInboxEntry, type NockerlInboxOne, type NockerlInboxShow, type NockerlInboxState } from '@dizyx/nockerl-react';

const STYLES = `
.nk-ibd { max-width: var(--size-chat-banner-max); margin-inline: auto; }
.nk-ibd__buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-bottom: var(--space-4); }
.nk-ibd__room { display: flex; flex-direction: column; max-height: 40rem; }
`;

interface Message extends Omit<NockerlInboxEntry, 'words' | 'action' | 'found'> {
  text: string;
  /** What the button says that answers it. */
  answer?: string;
}
const CHECKS = 'The snow report has failed';
const MESSAGES: Message[] = [
  { id: 'stove', name: 'May the old stove go?', state: 'waits', from: 'Keeper', ago: '5 minutes', at: 'Today, 2:55 PM', answer: 'Yes', text: 'The new one needs half as much wood, and nothing else changes.' },
  { id: 'wood', name: 'The wood runs out tonight', state: 'new', flag: 'important', from: 'Mountain hut', ago: '3 hours', at: 'Today, 11:48 AM', text: 'There is enough until about nine. The next load comes tomorrow at ten.' },
  { id: 'checks', name: `${CHECKS} 6 times`, state: 'new', kind: 'failed', from: 'Weather', ago: '30 minutes', at: 'Today, 2:30 PM', text: 'The station on the ridge does not answer.' },
  { id: 'bell', name: 'The bell rings in ten minutes', state: 'new', kind: 'timer', from: 'Keeper, every evening', ago: '6 hours', at: 'Today, 8:50 AM', text: 'Whoever is still on the way hears it as far as the lake.' },
  {
    id: 'path', name: 'Half a meter of snow lies on the path to the lake', state: 'read', from: 'Lake hut', ago: '14 hours', at: 'Today, 12:20 AM',
    text: 'From the second bend on, there is no path any more. Whoever walks there sinks in up to the knee, and the marks on the stones are below the snow.\nThe plough comes on Friday. Until then there is a pole with a red ribbon every twenty steps, and a rope at the steep place behind the bridge.\nWhoever has to go takes the long way through the forest. It needs forty minutes more, and there is a lamp in the box beside the door. It has enough oil for one evening, so it goes back into the box when somebody is home.\nThe children of the school have built a hut out of snow beside the well. It has two rooms and a window, and nobody knows how long it lasts.',
  },
  { id: 'class', name: 'A school class wants to sleep in the room under the roof', state: 'read', outcome: 'Allowed', from: 'Lake hut', ago: 'yesterday', at: 'Yesterday, 5:02 PM', text: 'Nineteen children and two teachers, from Tuesday to Thursday.' },
  { id: 'report', name: 'Clear and cold until Saturday', state: 'read', from: 'Weather', ago: 'yesterday', at: 'Yesterday, 7:00 AM', text: 'In the night it goes down to twelve below zero.' },
  { id: 'bridge', name: 'The bridge is open again', state: 'archived', from: 'Mountain hut', ago: 'December 12', at: 'December 12, 9:41 AM', text: 'A tree lay on it for a day.' },
];
const HOUR = 3_600_000;
/** Where the snow report has failed, and how many hours ago. */
const FAILED: [string, number, string][] = [['The ridge', 0.5, '30 minutes'], ['The lake', 2.1, '2 hours'], ['The ridge', 2.4, '2 hours'], ['The forest', 7, '7 hours'], ['The lake', 11, '11 hours'], ['The upper station', 20, 'yesterday']];
const failures = (): NockerlInboxOne[] =>
  FAILED.map(([name, hours, ago], at) => ({ id: `${FAILED.length - at}`, name, ago, when: Date.now() - hours * HOUR, isNew: at < 2, words: <p>No number came from there. It is probably under the snow.</p> }));
const NEWS = [
  { name: 'Bread for thirty has come', from: 'Mountain hut', text: 'It lies in the cold room, behind the soup.' },
  { name: 'The path along the lake is free', from: 'Lake hut', text: 'There is still ice below the bridge.' },
  { name: 'Two guests come later', from: 'Mountain hut', text: 'They bring their own lamp.' },
];
const PLACES = ['Mountain hut', 'Lake hut', 'Weather', 'Keeper'].map((name) => ({ id: name, name }));

const ORDER: NockerlInboxState[] = ['waits', 'new', 'read', 'archived'];
const SHOWS: Record<NockerlInboxShow, readonly NockerlInboxState[]> = { open: ['waits', 'new', 'read'], new: ['waits', 'new'], archived: ['archived'], all: ORDER };

/** The words around the first one of a search, when it is not in the name. */
function around(text: string, words: string[]): string | undefined {
  const at = Math.min(...words.map((word) => text.toLowerCase().indexOf(word)).filter((place) => place >= 0));
  if (at === Infinity) return undefined;
  const from = at < 24 ? 0 : text.indexOf(' ', at - 24) + 1;
  const to = text.length < from + 90 ? text.length : text.lastIndexOf(' ', from + 90);
  return `${from ? '… ' : ''}${text.slice(from, to)}${to < text.length ? ' …' : ''}`;
}

export default function InboxDemo() {
  const [all, setAll] = useState(MESSAGES);
  const [show, setShow] = useState<NockerlInboxShow>('open');
  const [search, setSearch] = useState<string>();
  const [from, setFrom] = useState<string>();
  const [added, setAdded] = useState(0);
  const [each, setEach] = useState(failures);

  const become = (state: NockerlInboxState, is: (message: Message) => boolean, more: Partial<Message> = {}): void =>
    setAll((now) => now.map((message) => (is(message) ? { ...message, ...more, state, fresh: undefined } : message)));
  const add = (message: Pick<Message, 'id' | 'name' | 'from' | 'text'> & Partial<Message>): void => setAll((now) => [{ state: 'new', ago: 'now', at: 'Just now', ...message }, ...now.filter(({ id }) => id !== message.id)]);

  const words = (search ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const isSearch = words.length > 0 || from !== undefined;
  const has = ({ name, text }: Message): boolean => words.every((word) => `${name} ${text}`.toLowerCase().includes(word));
  const shown = all.filter((message) => (isSearch ? has(message) && (from ?? message.from) === message.from.split(',')[0] : SHOWS[show].includes(message.state)));
  const entries = ORDER.flatMap((state) => shown.filter((message) => message.state === state)).map(({ text, answer, ...message }): NockerlInboxEntry => ({
    ...message,
    found: words.length === 0 || words.every((word) => message.name.toLowerCase().includes(word)) ? undefined : around(text, words),
    words: text.split('\n').map((one) => <p key={one}>{one}</p>),
    each: message.id === 'checks' ? each : undefined,
    action: message.state === 'waits' && answer ? { label: answer, onSelect: () => become('read', ({ id }) => id === message.id, { outcome: 'Allowed' }) } : undefined,
  }));

  const failed = all.find(({ id }) => id === 'checks')!;
  const failsAgain = (): void => {
    // Whoever has read the others sees only this one as new.
    const before = failed.state === 'new' ? each : each.map((one) => ({ ...one, isNew: false }));
    const now = [{ ...each[0]!, id: `${each.length + 1}`, ago: 'now', when: Date.now(), isNew: true }, ...before];
    setEach(now);
    add({ ...failed, name: `${CHECKS} ${now.length} times`, state: 'new', fresh: `${now.filter(({ isNew }) => isNew).length} new`, ago: 'now', at: 'Just now' });
  };
  return (
    <div className="nk-ibd">
      <style>{STYLES}</style>
      <div className="nk-ibd__buttons">
        <NockerlButton
          variant="secondary" size="sm" text="A new message"
          onClick={() => {
            add({ ...NEWS[added % NEWS.length]!, id: `new ${added}` });
            setAdded(added + 1);
          }}
        />
        <NockerlButton variant="tertiary" size="sm" text="It fails once more" onClick={failsAgain} />
      </div>
      <div className="nk-ibd__room">
        <NockerlInbox
          entries={entries}
          count={all.filter(({ state }) => SHOWS.new.includes(state)).length}
          show={show}
          onShow={setShow}
          onOpen={(id) => become('read', (message) => message.id === id && message.state === 'new')}
          onRead={(id) => become('read', (message) => message.id === id)}
          onArchive={(id) => become('archived', (message) => message.id === id)}
          onReadAll={() => become('read', ({ state }) => state === 'new')}
          onArchiveRead={() => become('archived', ({ state }) => state === 'read')}
          search={search}
          onSearch={(to) => {
            setSearch(to);
            if (to === undefined) setFrom(undefined);
          }}
          filters={[{ id: 'from', name: 'From', chosen: from, choices: PLACES }]}
          onFilter={(_, choice) => setFrom(choice)}
        />
      </div>
    </div>
  );
}
