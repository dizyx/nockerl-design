/** inbox-messages.tsx: what stands in the inbox of a mountain hut, and a little app that sorts it. For the pictures and for the tests in a browser. */
import { useState } from 'react';
import { NockerlInbox, type NockerlInboxEntry, type NockerlInboxOne, type NockerlInboxProps, type NockerlInboxShow, type NockerlInboxState } from '../packages/react/src/index';

const words = (...all: string[]) => (
  <>
    {all.map((one) => (
      <p key={one}>{one}</p>
    ))}
  </>
);
const nothing = (): void => undefined;

export const STOVE: NockerlInboxEntry = {
  id: 'stove', name: 'A question about the old stove', state: 'waits', from: 'Keeper', ago: '5 minutes', at: 'Today, 2:55 PM', action: { label: 'Open it', onSelect: nothing },
  words: words('May it go? The new one stands in the hall already, and it warms the room under the roof, too.'),
};
export const WOOD: NockerlInboxEntry = { id: 'wood', name: 'The wood runs out tonight', state: 'new', flag: 'important', from: 'Mountain hut', ago: '3 hours', at: 'Today, 11:48 AM', words: words('There is enough until about nine. The next load comes tomorrow at ten.') };
export const SNOW: NockerlInboxEntry = {
  id: 'snow', name: 'Half a meter of snow lies on the path to the lake', state: 'new', from: 'Lake hut', ago: '14 hours', at: 'Today, 12:20 AM', action: { label: 'Open the chat', onSelect: nothing },
  words: words(
    'From the second bend on, there is no path any more. Whoever walks there sinks in up to the knee, and the marks on the stones are below the snow.',
    'Both guests from yesterday are back, and they have had soup.',
    'The plough comes on Friday. Until then there is a pole with a red ribbon every twenty steps, and a rope at the steep place behind the bridge.',
    'Whoever has to go takes the long way through the forest. It needs forty minutes more, and there is a lamp in the box beside the door.',
  ),
};
export const MAP: NockerlInboxEntry = { id: 'map', name: 'The new map is there, with all paths', state: 'new', from: 'Trail map', ago: 'last night', at: 'Yesterday, 10:31 PM', words: words('The last one was the path along the lake.') };
const BRIDGE: NockerlInboxEntry = { id: 'bridge', name: 'The bridge stays closed until Sunday, there is ice on it', state: 'read', from: 'Lake hut', ago: '16 hours', at: 'Yesterday, 10:40 PM', words: words('A new one hangs there from May on.') };
const SCHOOL: NockerlInboxEntry = { id: 'school', name: 'A school class wants to sleep in the room under the roof', state: 'read', from: 'Lake hut', ago: 'yesterday', at: 'Yesterday, 5:02 PM', words: words('Nineteen children and two teachers, from Tuesday to Thursday.') };
const WEATHER: NockerlInboxEntry = { id: 'weather', name: 'Clear and cold until Saturday', state: 'read', from: 'Weather', ago: 'yesterday', at: 'Yesterday, 7:00 AM', words: words('In the night it goes down to twelve below zero.') };
const CAR: NockerlInboxEntry = { id: 'car', name: 'The first car goes at eight', state: 'read', from: 'Cable car', ago: 'yesterday', at: 'Yesterday, 6:15 AM', words: words('It was nine until now.') };
export const MESSAGES = [STOVE, WOOD, SNOW, MAP, BRIDGE, SCHOOL, WEATHER, CAR];

export const ARCHIVE: NockerlInboxEntry[] = [
  { id: 'first', name: 'The first snow of this winter', state: 'read', from: 'Lake hut', ago: '3 days', at: 'December 26, 9:41 AM', words: words('It came in the night.') },
  { id: 'roof', name: 'The snow has come off the roof', state: 'archived', from: 'Lake hut', ago: 'December 12', at: 'December 12, 9:41 AM', words: words('All of it at once, and nobody stood below.') },
  { id: 'shovel', name: 'Two more shovels for the snow stand in the storeroom', state: 'archived', from: 'Lake hut', ago: 'December 4', at: 'December 4, 3:20 PM', words: words('Behind the skis.') },
];

const HOURS = [0.1, 1.2, 1.7, 3.2, 5.4, 9.1, 9.3, 9.6, 12.5, 13.1, 13.4, 15.2, 20.1, 20.6, 23.9];
const PLACES = ['The upper station', 'The middle station, where the small car hangs', 'The bridge behind the second pole, on which the wind blows from both sides at once', 'The lake', 'The forest'];
const agoOf = (hours: number): string => (hours < 1 ? 'now' : hours > 20 ? 'yesterday' : `${Math.floor(hours)} ${hours < 2 ? 'hour' : 'hours'}`);
/** So many reports that came during the last day, the newest first. Two of them are new. */
export const reports = (many: number): NockerlInboxOne[] =>
  HOURS.slice(0, many).map((hours, at) => ({
    id: `report ${at}`, name: PLACES[at % PLACES.length]!, ago: agoOf(hours), when: Date.now() - hours * 3_600_000, isNew: at < 2,
    words: at % 4 === 3 ? null : words('No number came from there. The one from before still stands on the board in the valley.'),
    action: at % 4 === 3 ? undefined : { label: 'Open the report', onSelect: nothing },
  }));
export const REPORTS: NockerlInboxEntry = { id: 'reports', name: 'The snow report has failed 15 times', state: 'new', kind: 'failed', from: 'Cable car', ago: 'now', fresh: '2 new', at: 'Today, 2:54 PM', each: reports(15) };

export const FILTERS = [
  { id: 'project', name: 'Project', choices: [{ id: 'lake', name: 'Lake hut' }, { id: 'hut', name: 'Mountain hut' }, { id: 'map', name: 'Trail map' }] },
  { id: 'from', name: 'From', choices: [{ id: 'keeper', name: 'Keeper' }, { id: 'weather', name: 'Weather' }] },
  { id: 'priority', name: 'Priority', choices: [{ id: 'urgent', name: 'Urgent' }, { id: 'important', name: 'Important' }] },
];

const PLACE: Record<NockerlInboxState, number> = { waits: 0, new: 1, read: 2, archived: 3 };
/** What waits comes first, then what is new, then what has been read. In between, the newest one comes first. */
export const sorted = (entries: readonly NockerlInboxEntry[]): NockerlInboxEntry[] => entries.toSorted((one, other) => PLACE[one.state] - PLACE[other.state]);
const SHOWN: Record<NockerlInboxShow, (entry: NockerlInboxEntry) => boolean> = {
  open: ({ state }) => state !== 'archived',
  new: ({ state }) => state === 'waits' || state === 'new',
  archived: ({ state }) => state === 'archived',
  all: () => true,
};

/** An app with an inbox: it marks as read what somebody opens, sorts, and searches in the names. */
export function InboxApp({ messages, ...rest }: { messages: readonly NockerlInboxEntry[] } & Partial<NockerlInboxProps>) {
  const [all, setAll] = useState(messages);
  const [show, setShow] = useState<NockerlInboxShow>('open');
  const [search, setSearch] = useState<string>();
  const [chosen, setChosen] = useState<Record<string, string | undefined>>({});
  const become = (state: NockerlInboxState, is: (entry: NockerlInboxEntry) => boolean): void => setAll((now) => now.map((entry) => (is(entry) ? { ...entry, state, fresh: undefined } : entry)));
  const letters = search?.trim().toLowerCase();
  const isSearch = Boolean(letters) || (search !== undefined && Object.values(chosen).some(Boolean));
  const filters = FILTERS.map((filter) => ({ ...filter, chosen: chosen[filter.id] }));
  const names = filters.flatMap(({ choices, chosen: one }) => choices.filter(({ id }) => id === one).map(({ name }) => name));
  const entries = sorted(all).filter((entry) => (isSearch ? (letters ?? '').split(' ').every((word) => entry.name.toLowerCase().includes(word)) && (names.length === 0 || names.includes(entry.from)) : SHOWN[show](entry)));
  return (
    <NockerlInbox
      entries={entries} count={all.filter(SHOWN.new).length} show={show} onShow={setShow}
      onOpen={(id) => become('read', (entry) => entry.id === id && entry.state === 'new')} onRead={(id) => become('read', (entry) => entry.id === id)} onArchive={(id) => become('archived', (entry) => entry.id === id)}
      onReadAll={() => become('read', ({ state }) => state === 'new')} onArchiveRead={() => become('archived', ({ state }) => state === 'read')}
      search={search} filters={filters} onFilter={(filter, choice) => setChosen((now) => ({ ...now, [filter]: choice }))}
      onSearch={(to) => {
        setSearch(to);
        if (to === undefined) setChosen({});
      }}
      {...rest}
    />
  );
}
