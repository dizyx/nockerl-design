/**
 * WidgetsDemo: what stands in the small cards of an overview. Another moment brings other numbers and longer lists, so one sees that every card shows as many rows as
 * have room, and says how many more there are.
 */
import { useState, type ReactNode } from 'react';
import {
  NockerlBarList,
  NockerlButton,
  NockerlIcon,
  NockerlMarkLine,
  NockerlPeakChart,
  NockerlProductMark,
  NockerlSurface,
  NockerlWidgetRows,
  NockerlWidgetTable,
  type NockerlMark,
  type NockerlPeak,
  type NockerlWidgetRow,
} from '@dizyx/nockerl-react';

const STYLES = `
.nk-wgd { font-family: var(--font-family-sans); color: var(--color-on-canvas); }
.nk-wgd__cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--size-container-xs) - var(--space-4))), 1fr)); grid-auto-rows: var(--size-container-xs); grid-auto-flow: dense; gap: var(--space-4); }
.nk-wgd__card.nk-wgd__card { box-sizing: border-box; display: flex; flex-direction: column; min-width: 0; min-height: 0; margin: 0; padding: var(--space-4) calc(var(--space-4) + var(--space-0-5)) calc(var(--space-3) + var(--space-0-5)); }
.nk-wgd__card--tall.nk-wgd__card--tall { grid-row: span 2; }
.nk-wgd__title.nk-wgd__title { margin: 0; font-size: var(--font-size-16); line-height: var(--font-line-height-20); font-weight: var(--font-weight-light); color: var(--color-on-card); }
.nk-wgd__number { font-size: var(--font-size-32); line-height: var(--font-line-height-36); font-weight: var(--font-weight-extralight); }
.nk-wgd__about { font-size: calc(var(--font-size-12) + var(--space-px)); line-height: calc(var(--font-line-height-16) + var(--space-0-5)); color: var(--color-on-card-muted); }
.nk-wgd__foot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); margin-top: var(--space-4); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
`;

const load = <NockerlIcon path="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM9 9h6v6H9ZM12 2v2m5-2v2M7 2v2m5 16v2m5-2v2M7 20v2M2 12h2m-2 5h2M2 7h2m16 5h2m-2 5h2M20 7h2" />;
const traffic = <NockerlIcon path="m16 3 4 4-4 4M20 7H4m4 14-4-4 4-4M4 17h16" />;
const design = <NockerlProductMark product="design" size={22} ariaLabel={null} />;
const voice = <NockerlProductMark product="voice" size={22} ariaLabel={null} />;

const CHANGES: NockerlWidgetRow[] = [
  { id: 'graphs', sign: design, name: 'Two small graphs', state: 'runs' },
  { id: 'search', sign: 'Bo', name: 'The list of books gets its own search', state: 'runs' },
  { id: 'cards', sign: 'Bo', name: 'One look for all cards', state: 'done' },
  { id: 'list', sign: 'Ga', name: 'A faster list', state: 'failed' },
  { id: 'words', sign: voice, name: 'Fewer words while it listens', state: 'waits' },
  { id: 'dates', sign: 'Ga', name: 'Dates as people say them', state: 'done' },
  { id: 'photos', sign: 'Bo', name: 'Photos of the first page', state: 'done' },
  { id: 'letters', sign: design, name: 'Letters that are easier to read', state: 'done' },
  { id: 'water', sign: 'Ga', name: 'Water at night', state: 'done' },
  { id: 'prices', sign: 'Bo', name: 'Prices with their currency', state: 'done' },
];
const MARKS: NockerlMark[] = [
  { id: 'night', at: 0.22, label: '5:17 AM, bookshop' },
  { id: 'noon', at: 0.58, label: '1:55 PM, mail' },
  { id: 'evening', at: 0.83, label: '7:02 PM, garden' },
];
const VISITORS = [31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 5, 52, 47, 90, 64, 73, 18, 11, 58, 96, 77, 69, 102, 34, 15, 81, 54, 88];
const WEEKS = {
  design: [9, 14, 22, 18, 31, 12, 4, 27, 35, 29, 41, 38, 47, 52, 33],
  voice: [0, 3, 1, 0, 9, 24, 18, 0, 2, 0, 12, 31, 26, 7, 0],
  books: [40, 35, 41, 22, 8, 12, 31, 28, 44, 51, 39, 20, 14, 29, 47],
  garden: [2, 5, 11, 19, 32, 41, 38, 24, 12, 6, 3, 8, 15, 22, 30],
  mail: [22, 28, 19, 31, 26, 9, 11, 24, 33, 29, 35, 27, 14, 12, 30],
};

/** The numbers of the last days, and the last one is today. */
const days = (moment: number): NockerlPeak[] => VISITORS.slice(moment, moment + 30).map((value, i) => ({ id: `${i}`, label: i === 29 ? 'Today' : `Dec ${1 + i + moment}`, value }));

interface CardProps {
  title: string;
  number?: string;
  about?: string;
  isTall?: boolean;
  children: ReactNode;
}
const Card = ({ title, number, about, isTall, children }: CardProps) => (
  <NockerlSurface level={1} className={isTall ? 'nk-wgd__card nk-wgd__card--tall' : 'nk-wgd__card'}>
    <h3 className="nk-wgd__title">{title}</h3>
    {number && <span className="nk-wgd__number">{number}</span>}
    {about && <span className="nk-wgd__about">{about}</span>}
    {children}
  </NockerlSurface>
);

export default function WidgetsDemo() {
  const [moment, setMoment] = useState<0 | 1>(0);
  const [opened, setOpened] = useState<string>();
  const isLater = moment === 1;
  // Of all of them, the server has sent only the first ten.
  const [changes, more] = isLater ? [CHANGES, 14] : [CHANGES.slice(0, 6), 0];
  const services: NockerlWidgetRow[] = [
    { id: 'Bookshop', name: 'Bookshop', state: 'done', end: '5 hours' },
    { id: 'Mail', name: 'Mail', state: isLater ? 'done' : 'runs', end: isLater ? '2 min' : 'starts' },
    { id: 'Garden', name: 'Garden', state: isLater ? 'failed' : 'done', end: isLater ? '1 min' : '41 days' },
  ];
  const values = (all: readonly number[]): number[] => all.slice(moment, moment + 14);
  return (
    <div className="nk-wgd not-content">
      <style>{STYLES}</style>
      <div className="nk-wgd__cards">
        <Card title="Services">
          <NockerlWidgetRows ariaLabel="Services" rows={services} onOpen={setOpened} />
        </Card>
        <Card title="Open changes" number={`${changes.length + more}`} isTall>
          <NockerlWidgetRows ariaLabel="Open changes" lines={2} rows={changes} more={more} />
        </Card>
        <Card title="Errors" number={isLater ? '3' : '2'}>
          <NockerlMarkLine ariaLabel="Errors of today" marks={isLater ? MARKS : MARKS.slice(0, 2)} from="12 AM" to="Now" />
        </Card>
        <Card title="Projects" about="The last two weeks" isTall>
          <NockerlWidgetRows
            ariaLabel="Projects"
            rows={[
              { id: 'design', sign: design, name: 'Nockerl Design', values: values(WEEKS.design) },
              { id: 'voice', sign: voice, name: 'Nockerl Voice', values: values(WEEKS.voice) },
              { id: 'books', sign: 'Bo', name: 'Bookshop', values: values(WEEKS.books) },
              { id: 'garden', sign: 'Ga', name: 'Garden', values: values(WEEKS.garden) },
              { id: 'mail', sign: 'Ma', name: 'Mail', values: values(WEEKS.mail) },
            ]}
          />
        </Card>
        <Card title="Servers">
          <NockerlWidgetTable
            ariaLabel="Servers"
            columns={[{ sign: load, label: 'Load' }, { sign: traffic, label: 'Traffic' }]}
            rows={[
              { id: 'books', name: 'books', values: [isLater ? '44 %' : '41 %', '18 GB'] },
              { id: 'mail', name: 'mail', values: [isLater ? { text: '97 %', state: 'waits' } : '62 %', '7 GB'] },
              { id: 'garden', name: 'garden', values: ['8 %', '1 GB'] },
            ]}
          />
        </Card>
        <Card title="Visitors" number={isLater ? '1,240' : '1,183'}>
          <NockerlPeakChart ariaLabel="Visitors of the last 30 days" height="fill" peaks={days(moment)} />
        </Card>
        <Card title="What is left">
          <NockerlBarList
            ariaLabel="What is left"
            height="fill"
            max={100}
            bars={[
              { id: 'disk', label: 'Disk', value: isLater ? 55 : 61, said: isLater ? '55 %' : '61 %' },
              { id: 'photos', label: 'Photos', value: 88, said: '88 %' },
              { id: 'mail', label: 'Mail', value: isLater ? 4 : 7, said: isLater ? '4 %' : '7 %', tone: 'waits' },
            ]}
          />
        </Card>
      </div>
      <div className="nk-wgd__foot">
        <NockerlButton size="sm" variant="secondary" text="Another moment" onClick={() => setMoment((now) => (now === 0 ? 1 : 0))} />
        <span role="status">{opened ? `An app would open "${opened}" now.` : 'A click on a service opens it.'}</span>
      </div>
    </div>
  );
}
