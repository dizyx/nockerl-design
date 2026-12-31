/** scenes-widget-cards.tsx: the card of a page with widgets, with everything that a server can say in it, what it looks like while it loads and when it has failed, and a whole page of them. */
import type { ReactNode } from 'react';
import { NockerlIcon, NockerlProductMark, NockerlWidget, NockerlWidgetGrid, type NockerlWidgetBody, type NockerlWidgetProps, type NockerlWidgetShape } from '../packages/react/src/index';
import { GROWING, picture as pictureOf, sign as signOf } from './growing';
import type { Scene } from './scene';

const nothing = (): void => {};
interface OneProps extends Omit<NockerlWidgetProps, 'body'> {
  /** Two squares high, with the room between them. */
  isTall?: boolean;
  /** Not everything here is what the part expects, as from a server. */
  body?: unknown;
}
const One = ({ isTall = false, body, ...rest }: OneProps) => <NockerlWidget sign={sign} picture={picture} style={{ gridRow: `span ${isTall ? 2 : 1}` }} body={body as NockerlWidgetBody} {...rest} />;
const Cards = ({ children }: { children: ReactNode }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 203px)', gridAutoRows: 203, gridAutoFlow: 'dense', gap: 12, ['--nk-widget-room' as string]: '14px 16px 12px', ['--nk-widget-words' as string]: '13px' }}>{children}</div>
);

const SIGNS: Record<string, ReactNode> = {
  'project:design': <NockerlProductMark product="design" size={22} ariaLabel={null} />,
  'project:shop': 'Sh',
  cpu: <NockerlIcon path="M12 20v2m0-20v2m5 16v2m0-20v2M2 12h2m-2 5h2M2 7h2m16 5h2m-2 5h2M20 7h2M7 20v2M7 2v2M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 4h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />,
};
const sign = (word: string): ReactNode => SIGNS[word];
/** A made-up picture: a page with a head, a list and a graph. */
const picture = (src: string): ReactNode => (
  <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMin slice" fill="currentColor">
    <rect width="160" height="120" opacity=".06" />
    <rect x="12" y="10" width={src === 'a' ? 44 : 64} height="7" rx="3" opacity=".6" />
    <path d={src === 'a' ? 'M12 60 34 28 56 60 78 34 100 60 122 22 148 60Z' : 'M12 28h136v10H12Zm0 16h110v10H12Zm0 16h124v10H12Z'} opacity=".35" />
  </svg>
);

const week = [
  { id: 'thu', label: 'Thu', value: 14 },
  { id: 'fri', label: 'Fri', value: 22 },
  { id: 'sat', label: 'Sat', value: 9 },
  { id: 'sun', label: 'Sun', value: 17 },
  { id: 'mon', label: 'Mon', value: 31 },
  { id: 'tue', label: 'Tue', value: 26 },
  { id: 'wed', label: 'Wed', value: 23, tone: 'runs' },
];
const days = [31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 52].map((value, i) => ({ id: `${i}`, label: `Dec ${i + 2}`, value, said: `${value / 10} GB` }));
const marks = [
  { id: 'a', at: 0.22, label: '5:10 AM, shop' },
  { id: 'b', at: 0.58, label: '1:55 PM, mail' },
  { id: 'c', at: 0.83, label: '7:54 PM, website' },
];
const log = [
  { id: 'a', of: 'shop', at: '9:41 PM', text: 'The order of a book went out, and the letter with it.' },
  { id: 'b', of: 'mail', at: '9:38 PM', text: 'Could not reach the server of the letter. Next try in 5 minutes.', state: 'failed' },
  { id: 'c', of: 'website', at: '9:36 PM', text: 'Build 214 is live.' },
  { id: 'd', of: 'website', at: '9:31 PM', text: 'Build 214 begins.', state: 'waits' },
  { id: 'e', of: 'a service with a very long name', at: '9:30 PM', text: 'Internationalizationsandwhateverelsestandsinonewordwithoutanyspaceinit' },
];

const cards: Scene = {
  name: 'widget-cards',
  widths: [900],
  mouse: 'a.nk-wdg__open',
  show: () => (
    <Cards>
      <One title="Errors" value="3" says="today" state="failed" body={{ kind: 'marks', from: '12 AM', to: 'Now', marks }} />
      <One title="Working now" value="4" says="sessions" isTall body={{ kind: 'rows', lines: 2, rows: [{ id: 'a', sign: 'project:design', name: 'Two small graphs', state: 'runs' }, { id: 'b', sign: 'project:shop', name: 'One look for the cards of all things that are on sale', state: 'runs' }, { id: 'c', sign: 'nobody knows it', name: 'Its sign is a word that nobody knows', state: 'done' }] }} />
      <One title="Log" isTall body={{ kind: 'log', lines: log, more: 40 }} />
      <One title="Waits for you" value="2" state="waits" href="#" body={{ kind: 'rows', rows: [{ id: 'a', sign: 'project:shop', name: 'Send the letter', says: 'Shop' }, { id: 'b', name: 'Choose a picture', says: 'Website', state: 'waits' }] }} />
      <One title="Errors" value="0" says="today" state="failed" body={{ kind: 'marks', from: '12 AM', to: 'Now', marks: [] }} />
      <One title="Finished tasks" value="142" says="this week" onOpen={nothing} body={{ kind: 'peaks', peaks: week }} />
      <One title="Traffic" value="12 GB" says="in two weeks, and that is more than ever" about="The last two weeks" body={{ kind: 'peaks', peaks: days }} />
      <One title="What is left" body={{ kind: 'bars', bars: [{ id: 'a', label: 'Website', value: 61, said: '61 %' }, { id: 'b', label: 'Photos', value: 88, said: '88 %' }, { id: 'c', label: 'Mail', value: 7, said: '7 %', tone: 'waits' }], max: 100 }} />
      <One title="Servers" about="Asked every minute" body={{ kind: 'table', columns: [{ sign: 'cpu', label: 'Load' }, { sign: 'nobody knows it', label: 'Mail' }], rows: [{ id: 'a', name: 'website', values: ['41 %', 18] }, { id: 'b', name: 'shop', values: ['62 %', { text: '7', state: 'failed' }] }] }} />
      <One title="New pictures" isTall body={{ kind: 'pictures', pictures: [{ id: 'a', src: 'a', of: 'Website', at: '8:06 PM' }, { id: 'b', src: 'b', of: 'A shop with a long name', at: '7:54 PM' }, { id: 'c', src: 'a', of: 'Shop', at: '7:41 PM' }] }} />
      <One title="The newest error" body={{ kind: 'words', text: 'The letter to the reader could not be sent, because its address is not known any more.', by: 'mail, 9:38 PM', state: 'failed' }} />
      <One title="A title that is longer than its card" value="1,204,000,000" says="visitors" body={{ kind: 'something new', rows: 4 }} />
    </Cards>
  ),
};
const quiet: Scene = {
  name: 'widget-cards-quiet',
  widths: [900],
  show: () => (
    <Cards>
      <One title="Errors" isLoading />
      <One title="Working now" isLoading isTall />
      <One title="Messages" hasFailed onRetry={nothing} />
      <One title="Log" hasFailed isTall onRetry={nothing} />
      <One title="Loads, and has a number" value="23" says="today" isLoading body={{ kind: 'peaks', peaks: week }} />
      <One title="It is an old one" value="3" says="today" state="failed" about="It stands there no longer" hasFailed asOf="6:40 PM" body={{ kind: 'marks', from: '12 AM', to: 'Now', marks }} />
      <One title="Nobody knows how old" value="23" hasFailed body={{ kind: 'peaks', peaks: week }} />
      <One title="It tries again" hasFailed isLoading onRetry={nothing} />
      <One title="Nobody can try again" hasFailed />
      <One title="Nothing in it" />
      <One title="Only a number" value="68 %" about="The last 30 days" href="#" />
    </Cards>
  ),
};

const rowsOf = (...names: string[]) => names.map((name, i) => ({ id: name, name, state: i === 1 ? 'runs' : 'done', end: `${i + 2} hours` }));
/** Each shape at least once. The last ones go up into the places that the large and the wide one have left free. */
const PAGE: (Pick<OneProps, 'title' | 'value' | 'says' | 'state' | 'body'> & { shape: NockerlWidgetShape })[] = [
  { title: 'Errors', shape: 'square', value: '3', says: 'today', state: 'failed', body: { kind: 'marks', from: '12 AM', to: 'Now', marks } },
  { title: 'Services', shape: 'tall', body: { kind: 'rows', rows: rowsOf('Shop', 'Mail', 'Website', 'Photos', 'Search', 'Backup') } },
  { title: 'Log', shape: 'large', body: { kind: 'log', lines: log, more: 40 } },
  { title: 'Traffic', shape: 'wide', value: '12 GB', says: 'in two weeks', body: { kind: 'peaks', peaks: days } },
  { title: 'Servers', shape: 'square', body: { kind: 'table', columns: [{ sign: 'cpu', label: 'Load' }, { sign: 'nobody knows it', label: 'Mail' }], rows: [{ id: 'a', name: 'website', values: ['41 %', '118'] }, { id: 'b', name: 'shop', values: ['100 %', '7'] }] } },
  { title: 'Finished tasks', shape: 'square', value: '142', says: 'this week', body: { kind: 'peaks', peaks: week } },
];
const page: Scene = {
  name: 'widget-grid',
  widths: [443, 1000],
  show: () => (
    <NockerlWidgetGrid widgets={PAGE.map(({ title, shape }) => ({ id: title, name: title, shape }))} onOrder={nothing} onRemove={nothing} onAdd={nothing}>
      {(id) => {
        const { shape: _, body, ...rest } = PAGE.find(({ title }) => title === id)!;
        return <NockerlWidget sign={sign} body={body as NockerlWidgetBody} {...rest} />;
      }}
    </NockerlWidgetGrid>
  ),
};

/** Somebody has made some of them larger. One at the right edge has grown to the left, and the last one of them has nothing more to say. */
const grown: Scene = {
  name: 'widget-grown',
  widths: [443, 1000],
  show: () => (
    <NockerlWidgetGrid
      widgets={['keys', 'errors', 'servers', 'disks', 'messages', 'traffic', 'news'].map((id) => ({ id, name: GROWING[id]!.title, shape: GROWING[id]!.shape, grows: GROWING[id]!.grows }))}
      large={['errors', 'servers', 'disks', 'messages']}
    >
      {(id) => {
        const { shape: _, grows: __, ...rest } = GROWING[id]!;
        return <NockerlWidget sign={signOf} picture={pictureOf} {...rest} />;
      }}
    </NockerlWidgetGrid>
  ),
};

export const WIDGET_CARDS: readonly Scene[] = [cards, quiet, page, grown];
