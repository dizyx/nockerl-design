/**
 * WidgetsDemo: the small cards of an overview, with everything that a server can say in them. Another moment brings other numbers and longer lists, and one sees what a
 * card looks like before the first answer, and when none comes.
 */
import { useState, type ReactNode } from 'react';
import { NockerlButton, NockerlIcon, NockerlProductMark, NockerlSegmentedControl, NockerlWidget, type NockerlWidgetBody, type NockerlWidgetState } from '@dizyx/nockerl-react';

const STYLES = `
.nk-wgd { font-family: var(--font-family-sans); color: var(--color-on-canvas); }
.nk-wgd__cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--size-container-xs) - var(--space-4))), 1fr)); grid-auto-rows: var(--size-container-xs); grid-auto-flow: dense; gap: var(--space-4); }
.nk-wgd__cards > * { margin: 0; }
.nk-wgd__cards > .nk-wgd__tall { grid-row: span 2; }
.nk-wgd__foot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); margin-top: var(--space-4); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
`;

/** What the app makes out of the words of the server. */
const SIGNS: Record<string, ReactNode> = {
  'project:design': <NockerlProductMark product="design" size={22} ariaLabel={null} />,
  'project:voice': <NockerlProductMark product="voice" size={22} ariaLabel={null} />,
  'project:books': 'Bo',
  'project:garden': 'Ga',
  'project:mail': 'Ma',
  cpu: <NockerlIcon path="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM9 9h6v6H9ZM12 2v2m5-2v2M7 2v2m5 16v2m5-2v2M7 20v2M2 12h2m-2 5h2M2 7h2m16 5h2m-2 5h2M20 7h2" />,
  'arrow-left-right': <NockerlIcon path="m16 3 4 4-4 4M20 7H4m4 14-4-4 4-4M4 17h16" />,
};

type Rows = Extract<NockerlWidgetBody, { kind: 'rows' }>['rows'];
const CHANGES: Rows = [
  { id: 'graphs', sign: 'project:design', name: 'Two small graphs', state: 'runs' },
  { id: 'search', sign: 'project:books', name: 'The list of books gets its own search', state: 'runs' },
  { id: 'cards', sign: 'project:books', name: 'One look for all cards', state: 'done' },
  { id: 'list', sign: 'project:garden', name: 'A faster list', state: 'failed' },
  { id: 'words', sign: 'project:voice', name: 'Fewer words while it listens', state: 'waits' },
  { id: 'dates', sign: 'project:garden', name: 'Dates as people say them', state: 'done' },
  { id: 'photos', sign: 'project:books', name: 'Photos of the first page', state: 'done' },
  { id: 'letters', sign: 'project:design', name: 'Letters that are easier to read', state: 'done' },
  { id: 'water', sign: 'project:garden', name: 'Water at night', state: 'done' },
  { id: 'prices', sign: 'project:books', name: 'Prices with their currency', state: 'done' },
];
const MARKS = [
  { id: 'night', at: 0.22, label: '5:17 AM, bookshop' },
  { id: 'noon', at: 0.58, label: '1:55 PM, mail' },
  { id: 'evening', at: 0.83, label: '7:02 PM, garden' },
];
const LOG = [
  { id: 'new', of: 'garden', at: '7:02 PM', text: 'The pump did not answer. Next try in 5 minutes.', state: 'failed' as const },
  { id: 'order', of: 'bookshop', at: '6:58 PM', text: 'Three books went out, and the letter with them.' },
  { id: 'live', of: 'bookshop', at: '6:41 PM', text: 'Build 214 is live.' },
  { id: 'mail', of: 'mail', at: '5:30 PM', text: 'The letter to a reader came back, because the address is not known any more.', state: 'waits' as const },
  { id: 'build', of: 'bookshop', at: '5:12 PM', text: 'Build 214 begins.' },
  { id: 'rain', of: 'garden', at: '4:47 PM', text: 'It rains, so there is no water today.' },
];
const VISITORS = [31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 5, 52, 47, 90, 64, 73, 18, 11, 58, 96, 77, 69, 102, 34, 15, 81, 54, 88];
const WEEKS: readonly [project: string, name: string, values: number[]][] = [
  ['design', 'Nockerl Design', [9, 14, 22, 18, 31, 12, 4, 27, 35, 29, 41, 38, 47, 52, 33]],
  ['voice', 'Nockerl Voice', [0, 3, 1, 0, 9, 24, 18, 0, 2, 0, 12, 31, 26, 7, 0]],
  ['books', 'Bookshop', [40, 35, 41, 22, 8, 12, 31, 28, 44, 51, 39, 20, 14, 29, 47]],
  ['garden', 'Garden', [2, 5, 11, 19, 32, 41, 38, 24, 12, 6, 3, 8, 15, 22, 30]],
  ['mail', 'Mail', [22, 28, 19, 31, 26, 9, 11, 24, 33, 29, 35, 27, 14, 12, 30]],
];

/** One widget, as the server sends it. */
interface Sent {
  id: string;
  title: string;
  value?: string;
  says?: string;
  about?: string;
  state?: NockerlWidgetState;
  isTall?: boolean;
  body: NockerlWidgetBody;
}
/** All of them at one of two moments, 0 or 1. */
function widgetsAt(moment: number): Sent[] {
  const isLater = moment === 1;
  const errors = MARKS.slice(0, 2 + moment);
  return [
    {
      id: 'services',
      title: 'Services',
      body: {
        kind: 'rows',
        rows: [
          { id: 'bookshop', name: 'Bookshop', state: 'done', end: '5 hours' },
          { id: 'mail', name: 'Mail', state: isLater ? 'done' : 'runs', end: isLater ? '2 min' : 'starts' },
          { id: 'garden', name: 'Garden', state: isLater ? 'failed' : 'done', end: isLater ? '1 min' : '41 days' },
        ],
      },
    },
    // Of all changes, the server has sent only the first ten.
    { id: 'changes', title: 'Open changes', value: isLater ? '24' : '6', isTall: true, body: { kind: 'rows', lines: 2, rows: isLater ? CHANGES : CHANGES.slice(0, 6), more: isLater ? 14 : 0 } },
    { id: 'errors', title: 'Errors', value: `${errors.length}`, says: 'today', state: 'failed', body: { kind: 'marks', marks: errors, from: '12 AM', to: 'Now' } },
    {
      id: 'projects',
      title: 'Projects',
      about: 'The last two weeks',
      isTall: true,
      body: { kind: 'rows', rows: WEEKS.map(([project, name, values]) => ({ id: project, sign: `project:${project}`, name, values: values.slice(moment, moment + 14) })) },
    },
    {
      id: 'servers',
      title: 'Servers',
      body: {
        kind: 'table',
        columns: [{ sign: 'cpu', label: 'Load' }, { sign: 'arrow-left-right', label: 'Traffic' }],
        rows: [
          { id: 'books', name: 'books', values: [isLater ? '44 %' : '41 %', '18 GB'] },
          { id: 'mail', name: 'mail', values: [isLater ? { text: '97 %', state: 'waits' } : '62 %', '7 GB'] },
          { id: 'garden', name: 'garden', values: ['8 %', '1 GB'] },
        ],
      },
    },
    { id: 'log', title: 'Log', isTall: true, body: { kind: 'log', lines: isLater ? LOG : LOG.slice(1), more: isLater ? 212 : 0 } },
    {
      id: 'visitors',
      title: 'Visitors',
      value: isLater ? '1,240' : '1,183',
      says: 'in 30 days',
      body: { kind: 'peaks', peaks: VISITORS.slice(moment, moment + 30).map((value, i) => ({ id: `${i}`, label: i === 29 ? 'Today' : `Dec ${1 + i + moment}`, value })) },
    },
    {
      id: 'left',
      title: 'What is left',
      body: {
        kind: 'bars',
        max: 100,
        bars: [
          { id: 'disk', label: 'Disk', value: isLater ? 55 : 61, said: isLater ? '55 %' : '61 %' },
          { id: 'photos', label: 'Photos', value: 88, said: '88 %' },
          { id: 'mail', label: 'Mail', value: isLater ? 4 : 7, said: isLater ? '4 %' : '7 %', tone: 'waits' },
        ],
      },
    },
    { id: 'newest', title: 'The newest error', body: { kind: 'words', text: isLater ? 'The pump did not answer' : 'The letter to a reader came back', by: isLater ? 'Garden, 7:02 PM' : 'Mail, 5:30 PM', state: 'failed' } },
  ];
}

type Answer = 'first' | 'there' | 'none';
const ANSWERS: { value: Answer; label: string }[] = [
  { value: 'first', label: 'First look' },
  { value: 'there', label: 'Answer' },
  { value: 'none', label: 'No answer' },
];

export default function WidgetsDemo() {
  const [moment, setMoment] = useState(0);
  const [answer, setAnswer] = useState<Answer>('there');
  const [opened, setOpened] = useState<string>();
  return (
    <div className="nk-wgd not-content">
      <style>{STYLES}</style>
      <div className="nk-wgd__cards">
        {widgetsAt(moment).map(({ id, title, isTall, ...sent }) => {
          // Two of them never had an answer, so there is no old one to show.
          const isUnknown = answer === 'first' || (answer === 'none' && (id === 'services' || id === 'log'));
          return (
            <NockerlWidget
              key={id}
              className={isTall ? 'nk-wgd__tall' : undefined}
              title={title}
              {...(!isUnknown && sent)}
              isLoading={answer === 'first'}
              hasFailed={answer === 'none'}
              asOf="6:40 PM"
              onRetry={() => setAnswer('there')}
              sign={(word) => SIGNS[word]}
              onOpen={(row) => setOpened(row ? `${title}, ${row}` : title)}
            />
          );
        })}
      </div>
      <div className="nk-wgd__foot">
        <NockerlSegmentedControl size="sm" label="What the server says" segments={ANSWERS} value={answer} onChange={(next) => setAnswer(next as Answer)} />
        <NockerlButton size="sm" variant="secondary" text="Another moment" onClick={() => setMoment((now) => 1 - now)} />
        <span role="status">{opened ? `An app would open "${opened}" now.` : 'A click on a card opens it, and one on a row opens that.'}</span>
      </div>
    </div>
  );
}
