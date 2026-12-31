/** _widgets.tsx: made-up widgets, as a server would send them. More than one demo shows them. */
import type { ReactNode } from 'react';
import { NockerlIcon, NockerlProductMark, type NockerlWidgetBody, type NockerlWidgetGridItem, type NockerlWidgetLargeBody, type NockerlWidgetState } from '@dizyx/nockerl-react';

/** What the app makes out of the words of the server. */
export const SIGNS: Record<string, ReactNode> = {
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
const WRONG: Rows = [
  { id: 'evening', sign: 'project:garden', name: 'The pump did not answer', says: 'Next try in 5 minutes', end: '7:02 PM' },
  { id: 'noon', sign: 'project:mail', name: 'A letter came back', says: 'Its address is not known any more', end: '1:55 PM' },
  { id: 'night', sign: 'project:books', name: 'A page took longer than 30 seconds', says: 'The search for a book', end: '5:17 AM' },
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
export interface Sent {
  id: string;
  title: string;
  value?: string;
  says?: string;
  about?: string;
  state?: NockerlWidgetState;
  isTall?: boolean;
  body: NockerlWidgetBody;
  /** How large it gets with a tap, and what it says then. */
  grows?: NockerlWidgetGridItem['grows'];
  largeBody?: NockerlWidgetLargeBody[];
}
/** All of them at one of two moments, 0 or 1. */
export function widgetsAt(moment: number): Sent[] {
  const isLater = moment === 1;
  const errors = MARKS.slice(0, 2 + moment);
  const visitors = VISITORS.slice(moment, moment + 30).map((value, i) => ({ id: `${i}`, label: i === 29 ? 'Today' : `Dec ${1 + i + moment}`, value }));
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
    {
      ...{ id: 'changes', title: 'Open changes', value: isLater ? '24' : '6', isTall: true, body: { kind: 'rows', lines: 2, rows: isLater ? CHANGES : CHANGES.slice(0, 6), more: isLater ? 14 : 0 } },
      grows: 'large',
      largeBody: [{ kind: 'rows', rows: CHANGES.map((one, i) => ({ ...one, says: ['Design', 'Bookshop', 'Bookshop', 'Garden', 'Voice', 'Garden', 'Bookshop', 'Design', 'Garden', 'Bookshop'][i]!, end: `${4 + i * 7} min` })), more: isLater ? 14 : 0 }],
    },
    {
      ...{ id: 'errors', title: 'Errors', value: `${errors.length}`, says: 'today', state: 'failed', body: { kind: 'marks', marks: errors, from: '12 AM', to: 'Now' } },
      grows: 'large',
      largeBody: [{ kind: 'marks', marks: errors, from: '12 AM', to: 'Now' }, { kind: 'rows', rows: WRONG.slice(1 - moment) }],
    },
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
      grows: 'large',
      largeBody: [
        {
          kind: 'table',
          columns: [{ sign: 'cpu', label: 'Load' }, { sign: 'arrow-left-right', label: 'Traffic' }],
          rows: [
            { id: 'books', name: 'books', says: 'Runs since 5 hours', values: [isLater ? '44 %' : '41 %', '18 GB'] },
            { id: 'mail', name: 'mail', says: 'Runs since 12 days', values: [isLater ? { text: '97 %', state: 'waits' } : '62 %', '7 GB'] },
            { id: 'garden', name: 'garden', says: 'Runs since 41 days', values: ['8 %', '1 GB'] },
          ],
        },
        {
          kind: 'table',
          title: 'Backups',
          rows: [
            { id: 'books', name: 'books', values: ['5:12 AM', '2.7 GB'] },
            { id: 'mail', name: 'mail', values: ['5:14 AM', '17 GB'] },
            { id: 'garden', name: 'garden', values: ['5:15 AM', '40 MB'] },
          ],
        },
      ],
    },
    { id: 'log', title: 'Log', isTall: true, body: { kind: 'log', lines: isLater ? LOG : LOG.slice(1), more: isLater ? 212 : 0 } },
    {
      id: 'visitors',
      title: 'Visitors',
      value: isLater ? '1,240' : '1,183',
      says: 'in 30 days',
      body: { kind: 'peaks', peaks: visitors },
      grows: 'large',
      largeBody: [
        { kind: 'peaks', peaks: visitors },
        { kind: 'bars', title: 'What they read', bars: [['The new books', 512], ['The garden in winter', 388], ['Questions', 190], ['Everything else', 150]].map(([label, value]) => ({ id: `${label}`, label: `${label}`, value: Number(value) })) },
      ],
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
      grows: 'tall',
      largeBody: [{ kind: 'bars', max: 100, bars: [['Disk', 61], ['Photos', 88], ['Mail', 7], ['Books', 42], ['Music', 73], ['Letters', 94], ['Films', 29]].map(([label, value]) => ({ id: `${label}`, label: `${label}`, value: Number(value), said: `${value} %`, tone: Number(value) < 10 ? 'waits' : undefined })) }],
    },
    { id: 'newest', title: 'The newest error', body: { kind: 'words', text: isLater ? 'The pump did not answer' : 'The letter to a reader came back', by: isLater ? 'Garden, 7:02 PM' : 'Mail, 5:30 PM', state: 'failed' } },
  ];
}
