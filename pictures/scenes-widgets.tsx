/** scenes-widgets.tsx: what stands in a card of a page with widgets, each as large as one of two on a phone. Rows, a table, and everything that is as high as its card. */
import type { ReactNode } from 'react';
import { NockerlBarList, NockerlIcon, NockerlMarkLine, NockerlPeakChart, NockerlProductMark, NockerlSurface, NockerlWidgetRows, NockerlWidgetTable, type NockerlPeak, type NockerlWidgetRow } from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => {};
interface CardProps {
  title: string;
  number?: string;
  about?: string;
  /** Two squares high, with the room between them. */
  isTall?: boolean;
  isWide?: boolean;
  children: ReactNode;
}
const Card = ({ title, number, about, isTall = false, isWide = false, children }: CardProps) => (
  <NockerlSurface level={1} style={{ gridRow: `span ${isTall ? 2 : 1}`, gridColumn: `span ${isWide ? 2 : 1}`, boxSizing: 'border-box', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '14px 16px 12px' }}>
    <h3 style={{ margin: 0, font: 'var(--font-weight-light) var(--font-size-16)/var(--font-line-height-20) var(--font-family-sans)' }}>{title}</h3>
    {number && <b style={{ font: '200 32px/36px var(--font-family-sans)' }}>{number}</b>}
    {about && <span style={{ color: 'var(--color-on-card-muted)', font: '400 13px/18px var(--font-family-sans)' }}>{about}</span>}
    {children}
  </NockerlSurface>
);
const Cards = ({ children }: { children: ReactNode }) => <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 203px)', gridAutoRows: 203, gridAutoFlow: 'dense', gap: 12 }}>{children}</div>;

const key = <NockerlIcon path="M2.6 17.4A2 2 0 0 0 2 18.8V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.2a2 2 0 0 0 1.4-.6l.8-.8a6.5 6.5 0 1 0-4-4zM16.5 7.5h.01" />;
const load = <NockerlIcon path="M12 20v2m0-20v2m5 16v2m0-20v2M2 12h2m-2 5h2M2 7h2m16 5h2m-2 5h2M20 7h2M7 20v2M7 2v2M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 4h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />;
const memory = <NockerlIcon path="M6 19v-3m4 3v-3m4 3v-3m4 3v-3M8 11V9m8 2V9m-4 2V9M2 15h20M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v1.1a2 2 0 0 0 0 3.8V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5.1a2 2 0 0 0 0-3.8Z" />;
const warmth = <NockerlIcon path="M14 4v10.5a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />;
const design = <NockerlProductMark product="design" size={22} ariaLabel={null} />;
const voice = <NockerlProductMark product="voice" size={22} ariaLabel={null} />;

const WEEKS: Record<string, number[]> = {
  shop: [31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 52],
  site: [4, 2, 1, 6, 9, 14, 22, 31, 47, 38, 52, 61, 44, 57],
  app: [0, 0, 0, 0, 12, 40, 0, 0, 0, 3, 0, 0, 0, 0],
};
const many = (count: number): NockerlWidgetRow[] => Array.from({ length: count }, (_, i) => ({ id: `${i}`, name: `Picture ${i + 1}`, state: 'done', end: `${i + 1} min` }));

const rows: Scene = {
  name: 'widget-rows',
  widths: [900],
  mouse: 'li:nth-child(2) > button.nk-wr__row',
  show: () => (
    <Cards>
      <Card title="Services">
        <NockerlWidgetRows
          ariaLabel="Services"
          rows={[
            { id: 'site', name: 'Website', state: 'done', end: '5 hours' },
            { id: 'mail', name: 'Mail', state: 'runs', end: 'starts' },
            { id: 'shop', name: 'Shop', state: 'failed', end: '4 min' },
          ]}
        />
      </Card>
      <Card title="Open changes" number="6" isTall>
        <NockerlWidgetRows
          lines={2}
          rows={[
            { id: 'a', sign: design, name: 'Two small graphs', state: 'runs' },
            { id: 'b', sign: design, name: 'The list of files gets its own search', state: 'runs' },
            { id: 'c', sign: 'Sh', name: 'One look for the cards of all things that are on sale', state: 'done' },
            { id: 'd', sign: 'Sh', name: 'A faster list', state: 'failed' },
            { id: 'e', sign: 'We', name: 'Internationalizations and what they need', state: 'waits' },
            { id: 'f', sign: voice, name: 'Fewer words', state: 'done' },
          ]}
        />
      </Card>
      <Card title="Newest changes" isTall>
        <NockerlWidgetRows
          rows={[
            { id: 'a', sign: design, name: 'Less words on a card', says: '8:06 PM' },
            { id: 'b', sign: design, name: 'Peaks on their line', says: '7:54 PM' },
            { id: 'c', sign: 'Sh', name: 'The names of files and folders', says: '7:41 PM' },
            { id: 'd', sign: 'We', name: 'Who wrote it', says: '7:12 PM' },
            { id: 'e', sign: 'Sh', name: 'Pages stay open', says: '6:55 PM, and it was a long day for all of them' },
            { id: 'f', sign: voice, name: 'Old words end', says: '5:20 PM' },
          ]}
        />
      </Card>
      <Card title="Keys">
        <NockerlWidgetRows
          rows={[
            { id: 'a', sign: key, name: 'Shop', end: 'now' },
            { id: 'b', sign: key, name: 'Old phone', end: '91 days', state: 'waits' },
            { id: 'c', sign: key, name: 'Wrong code', end: 'never', state: 'failed' },
          ]}
        />
      </Card>
      <Card title="More than there is room for">
        <NockerlWidgetRows rows={many(200)} />
      </Card>
      <Card title="Each is a button">
        <NockerlWidgetRows
          onOpen={nothing}
          rows={[
            { id: 'a', name: 'Send the letter', says: 'Shop', state: 'waits' },
            { id: 'b', name: 'Read the answer', says: 'Website', state: 'waits' },
            { id: 'c', name: 'Choose a picture', says: 'Voice', state: 'waits' },
          ]}
        />
      </Card>
      <Card title="Projects" about="The last two weeks" isTall>
        <NockerlWidgetRows
          rows={[
            { id: 'a', sign: design, name: 'Nockerl Design', values: WEEKS.shop },
            { id: 'b', sign: voice, name: 'Nockerl Voice', values: WEEKS.site },
            { id: 'c', sign: 'Sh', name: 'Shop', values: WEEKS.app },
            { id: 'd', sign: 'We', name: 'Website', values: [3] },
            { id: 'e', sign: 'Ph', name: 'Photos', values: [] },
          ]}
        />
      </Card>
      <Card title="Sites" about="The last two weeks" isTall>
        <NockerlWidgetRows
          onOpen={nothing}
          rows={[
            { id: 'a', name: 'shop.example', end: '18 GB', values: WEEKS.shop },
            { id: 'b', name: 'a-very-long-name.example', end: '7 GB', values: WEEKS.site },
            { id: 'c', name: 'photos.example', end: '91 GB', state: 'waits', values: WEEKS.app },
          ]}
        />
      </Card>
      <Card title="Only a few" isTall>
        <NockerlWidgetRows
          rows={[
            { id: 'a', name: 'Website', state: 'done', end: '5 hours' },
            { id: 'b', name: 'Mail', state: 'done', end: '20 hours' },
            { id: 'c', name: 'Shop', state: 'done', end: '41 days' },
          ]}
        />
      </Card>
      <Card title="Long words">
        <NockerlWidgetRows
          rows={[
            { id: 'a', name: 'Internationalizations and all others', state: 'failed', end: 'longer than a day' },
            { id: 'b', sign: 'ABCD', name: 'Internationalizations', end: '1 min' },
            { id: 'c', name: 'Nothing beside it, and no room for all of it' },
          ]}
        />
      </Card>
      <Card title="Not all were sent">
        <NockerlWidgetRows more={194} rows={many(3)} />
      </Card>
      <Card title="One alone">
        <NockerlWidgetRows rows={many(1)} />
      </Card>
      <Card title="In a wide card" isWide>
        <NockerlWidgetRows
          rows={[
            { id: 'a', sign: design, name: 'Two small graphs', says: 'Nockerl Design', end: '4 min' },
            { id: 'b', sign: 'Sh', name: 'A faster list', says: 'Shop', end: '2 hours', state: 'failed' },
          ]}
        />
      </Card>
      <Card title="Leads out">
        <NockerlWidgetRows
          rows={[
            { id: 'a', name: 'garden.example', href: 'https://garden.example', external: true },
            { id: 'b', name: 'pond.example', href: 'https://pond.example', external: true, end: '12 GB' },
            { id: 'c', name: 'A name much too long for this card', href: 'https://greenhouse.example', external: true },
          ]}
        />
      </Card>
    </Cards>
  ),
};

const NODES = [[72, 81, 61], [68, 80, 58], [71, 81, 60], [58, 79, 55], [74, 82, 63], [66, 80, 57]].map(([a, b, c], i) => ({ id: `${i}`, name: `Node ${i + 1}`, values: [`${a} %`, `${b} %`, `${c}°`] }));
const table: Scene = {
  name: 'widget-table',
  widths: [900],
  mouse: '[data-row]:nth-child(2) button.nk-wt__name',
  show: () => (
    <Cards>
      <Card title="Servers">
        <NockerlWidgetTable
          ariaLabel="Servers"
          columns={[{ sign: load, label: 'Load' }, { sign: memory, label: 'Memory' }]}
          rows={[
            { id: 'site', name: 'website', values: ['41 %', '18 GB'] },
            { id: 'shop', name: 'shop', values: ['62 %', '7 GB'] },
            { id: 'mail', name: 'mail', values: ['8 %', '1 GB'] },
          ]}
        />
      </Card>
      <Card title="Cluster" number="68 %" isTall>
        <NockerlWidgetTable columns={[{ sign: load, label: 'Load' }, { sign: memory, label: 'Memory' }, { sign: warmth, label: 'How warm it is' }]} rows={NODES} />
      </Card>
      <Card title="Domains">
        <NockerlWidgetTable
          rows={[
            { id: 'a', name: 'shop.example', values: [{ text: '9 days', state: 'waits' }] },
            { id: 'b', name: 'photos.example', values: ['51 days'] },
            { id: 'c', name: 'mail.example', values: [{ text: 'ended', state: 'failed' }] },
          ]}
        />
      </Card>
      <Card title="Only a few" isTall>
        <NockerlWidgetTable
          rows={[
            { id: 'a', name: 'Design', values: ['2.13.0'] },
            { id: 'b', name: 'Voice', values: ['1.9.2'] },
            { id: 'c', name: 'Shop', values: ['0.4.1'] },
          ]}
        />
      </Card>
      <Card title="Checks, each a button">
        <NockerlWidgetTable
          onOpen={nothing}
          rows={[
            { id: 'a', name: 'Two small graphs', values: [{ state: 'runs' }] },
            { id: 'b', name: 'Fewer words', values: [{ state: 'done' }] },
            { id: 'c', name: 'A faster list of all things', values: [{ state: 'failed' }] },
          ]}
        />
      </Card>
      <Card title="More than there is room for">
        <NockerlWidgetTable columns={[{ sign: load, label: 'Load' }]} rows={Array.from({ length: 200 }, (_, i) => ({ id: `${i}`, name: `Server ${i + 1}`, values: [`${(i * 37) % 100} %`] }))} />
      </Card>
      <Card title="Long words">
        <NockerlWidgetTable
          rows={[
            { id: 'a', name: 'Internationalizations', values: ['longer than a day', '4'] },
            { id: 'b', name: 'All others', values: [{ text: 'nobody has asked', state: 'waits' }] },
          ]}
        />
      </Card>
      <Card title="In a wide card" isWide>
        <NockerlWidgetTable
          columns={[{ sign: load, label: 'Load' }, { sign: memory, label: 'Memory' }, { sign: warmth, label: 'How warm it is' }]}
          rows={NODES.slice(0, 3)}
          more={3}
        />
      </Card>
      <Card title="Sites">
        <NockerlWidgetTable
          rows={[
            { id: 'a', name: 'garden.example', values: ['41 GB', '94 %'], href: 'https://garden.example', external: true },
            { id: 'b', name: 'pond.example', values: ['12 GB', '88 %'], href: 'https://pond.example', external: true },
            { id: 'c', name: 'greenhouse.example', values: ['1 GB', '90 %'], href: 'https://greenhouse.example', external: true },
          ]}
        />
      </Card>
    </Cards>
  ),
};

const inOrder = (values: readonly number[], name: (i: number) => string): NockerlPeak[] => values.map((value, i) => ({ id: `${i}`, label: name(i), value }));
const DAYS = inOrder([14, 22, 9, 17, 31, 26, 23], (i) => ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'][i]!).map((one, i) => ({ ...one, ...(i === 6 && { tone: 'runs' as const }) }));
const MONTH = inOrder([...WEEKS.shop!, ...WEEKS.site!, 81, 54], (i) => (i === 29 ? 'Today' : `Dec ${i + 2}`));
const MARKS = [
  { id: 'a', at: 0.22, label: '5:17 AM, website' },
  { id: 'b', at: 0.58, label: '1:55 PM, mail' },
  { id: 'c', at: 0.83, label: '7:02 PM, shop' },
];
const graphs: Scene = {
  name: 'widget-graphs',
  widths: [900],
  mouse: 'li:nth-child(2) > button.nk-ml__room',
  show: () => (
    <Cards>
      <Card title="Finished tasks" number="23">
        <NockerlPeakChart height="fill" peaks={DAYS} />
      </Card>
      <Card title="Without a number">
        <NockerlPeakChart height="fill" peaks={DAYS} />
      </Card>
      <Card title="In a tall one" number="142" isTall>
        <NockerlPeakChart height="fill" peaks={DAYS} />
      </Card>
      <Card title="Visitors" number="1,204" isTall>
        <NockerlPeakChart height="fill" peaks={MONTH} />
      </Card>
      <Card title="Traffic" number="12 GB">
        <NockerlPeakChart height="fill" peaks={MONTH.map((one) => ({ ...one, said: one.value > 60 ? `${one.value / 10} GB` : `${one.value * 100} MB` }))} />
      </Card>
      <Card title="Hardly any room" number="4" about="The last seven days">
        <div style={{ height: 60, marginTop: 'auto' }}>
          <NockerlPeakChart height="fill" peaks={DAYS} />
        </div>
      </Card>
      <Card title="What is left">
        <NockerlBarList
          height="fill"
          max={100}
          bars={[
            { id: 'a', label: 'Website', value: 61, said: '61 %' },
            { id: 'b', label: 'Photos', value: 88, said: '88 %' },
            { id: 'c', label: 'Mail', value: 7, said: '7 %', tone: 'waits' },
          ]}
        />
      </Card>
      <Card title="Costs" number="€ 64" isTall>
        <NockerlBarList
          height="fill"
          onOpen={nothing}
          bars={[
            { id: 'a', label: 'Servers', value: 41, said: '€ 41' },
            { id: 'b', label: 'Pictures', value: 14, said: '€ 14' },
            { id: 'c', label: 'Mail', value: 5, said: '€ 5' },
            { id: 'd', label: 'Domains', value: 3, said: '€ 3' },
            { id: 'e', label: 'All others', value: 1, said: '€ 1' },
          ]}
        />
      </Card>
      <Card title="Countries" number="12">
        <NockerlBarList height="fill" bars={['Austria', 'Germany', 'Finland', 'Singapore', 'Italy', 'Spain'].map((label, i) => ({ id: label, label, value: 44 - i * 7 }))} />
      </Card>
      <Card title="Errors" number="3">
        <NockerlMarkLine marks={MARKS} from="12 AM" to="Now" />
      </Card>
      <Card title="A good day" number="0">
        <NockerlMarkLine marks={[]} from="12 AM" to="Now" />
      </Card>
      <Card title="Each is a button" number="3">
        <NockerlMarkLine onOpen={nothing} marks={MARKS} from="12 AM" to="Now" />
      </Card>
      <Card title="Close to each other" number="14" isWide>
        <NockerlMarkLine marks={[0, 0.02, 0.05, 0.3, 0.33, 0.345, 0.36, 0.5, 0.505, 0.62, 0.66, 0.9, 0.99, 1].map((at, i) => ({ id: `${i}`, at, label: `Mark ${i + 1}` }))} from="Dec 2" to="Today" />
      </Card>
    </Cards>
  ),
};

export const WIDGETS: Scene[] = [rows, table, graphs];
