/** growing.tsx: made-up widgets that somebody can make larger, one of each kind. For a scene, and for the tests of how they grow. */
import type { ReactNode } from 'react';
import { NockerlIcon, NockerlProductMark, type NockerlWidgetGridItem, type NockerlWidgetProps } from '../packages/react/src/index';

const icon = (path: string): ReactNode => <NockerlIcon path={path} />;
const SIGNS: Record<string, ReactNode> = {
  design: <NockerlProductMark product="design" size={22} ariaLabel={null} />,
  voice: <NockerlProductMark product="voice" size={22} ariaLabel={null} />,
  shop: 'Sh',
  mail: 'Ma',
  cpu: icon('M12 20v2m0-20v2m5 16v2m0-20v2M2 12h2m-2 5h2M2 7h2m16 5h2m-2 5h2M20 7h2M7 20v2M7 2v2M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 4h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z'),
  memory: icon('M6 19v-3m4 3v-3m4 3v-3m4 3v-3M2 15h20M4 5h16a2 2 0 0 1 2 2v9H2V7a2 2 0 0 1 2-2Z'),
  disk: icon('M22 12H2m3.45-6.89L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11ZM6 16h.01M10 16h.01'),
  net: icon('M4 14h6v6H4Zm10 0h6v6h-6ZM9 4h6v6H9ZM12 10v2M7 14v-2h10v2'),
};
export const sign = (word: string): ReactNode => SIGNS[word];
export const picture = (src: string): ReactNode => (
  <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMin slice" fill="currentColor">
    <rect width="160" height="120" opacity=".06" />
    <path d={src === 'a' ? 'M12 60 34 28 56 60 78 34 100 60 122 22 148 60Z' : 'M12 28h136v10H12Zm0 16h110v10H12Zm0 16h124v10H12Z'} opacity=".35" />
  </svg>
);

const HOURS = ['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM', '6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM', '7 PM', '8 PM', '9 PM', '10 PM', 'Now'];
const day = [21, 14, 9, 4, 3, 8, 26, 44, 71, 83, 78, 66, 52, 61, 74, 88, 92, 71, 63, 55, 58, 49, 37, 24].map((value, i) => ({ id: `${i}`, label: HOURS[i]!, value }));
const week = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'].map((label, i) => ({ id: label, label, value: [14, 22, 9, 17, 31, 26, 23][i]!, ...(i === 6 && { tone: 'runs' as const }) }));
const days = [31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 52].map((value, i) => ({ id: `${i}`, label: `Dec ${i + 2}`, value, said: `${value / 10} GB` }));
const marks = [
  { id: 'a', at: 0.22, label: '5:10 AM, shop' },
  { id: 'b', at: 0.58, label: '1:55 PM, mail' },
  { id: 'c', at: 0.83, label: '7:54 PM, website' },
];
const wrong = [
  { id: 'c', name: 'The answer took longer than 30 seconds', says: 'Website', end: '7:54 PM', state: 'failed' as const },
  { id: 'b', name: 'A page has not been found', says: 'Mail', end: '1:55 PM', state: 'failed' as const },
  { id: 'a', name: 'The connection was lost', says: 'Shop', end: '5:10 AM', state: 'failed' as const },
];
const disks = [['Website', 41], ['Photos', 88], ['Mail', 23], ['Shop', 62], ['Backups', 91], ['Music', 17], ['Letters', 9]].map(([label, value]) => ({ id: `${label}`, label: `${label}`, value: Number(value), said: `${value} %`, ...(value === 91 && { tone: 'waits' as const }) }));
const keys = ['Photos', 'Letters', 'Weather', 'Maps', 'Payments', 'Calendar', 'Translations', 'Post', 'Trains', 'Music', 'Search', 'Books'].map((name, i) => ({ id: name, name, end: `${2 + i * 3} min` }));
const works = [
  { id: 'a', sign: 'design', name: 'Two small graphs', says: 'Design', end: '4 min', state: 'runs' as const },
  { id: 'b', sign: 'shop', name: 'One look for the cards of all things that are on sale', says: 'Shop', end: '12 min', state: 'runs' as const },
  { id: 'c', sign: 'voice', name: 'Hears names better', says: 'Voice', end: '31 min', state: 'waits' as const },
];
const log = ['The order of a book went out, and the letter with it.', 'Could not reach the server of the letter. Next try in 5 minutes.', 'Build 214 is live.', 'Build 214 begins.', 'Somebody has written from the page with the questions.', 'The map of the shop is new.', 'A picture was too large, so it has been made smaller.', 'Build 213 is live.', 'The words of the week have been counted, and there are 12,000 of them.', 'Good morning.'].map((text, i) => ({
  id: `${i}`,
  of: ['shop', 'mail', 'website'][i % 3]!,
  at: `9:${41 - i} PM`,
  text,
  ...(i === 1 && { state: 'failed' as const }),
}));
const pictures = ['Website', 'Shop', 'Letter', 'Map'].map((of, i) => ({ id: of, src: i % 2 ? 'b' : 'a', of, at: `${8 - i}:06 PM` }));
const table = (rows: [name: string, ...values: string[]][]) => rows.map(([name, ...values]) => ({ id: name, name, values }));

type Growing = Omit<NockerlWidgetGridItem, 'id' | 'name'> & Omit<NockerlWidgetProps, 'title'> & { title: string };
export const GROWING: Record<string, Growing> = {
  errors: {
    ...{ shape: 'square', grows: 'large', title: 'Errors', value: '3', says: 'today', state: 'failed', body: { kind: 'marks', from: '12 AM', to: 'Now', marks } },
    largeBody: [{ kind: 'marks', from: '12 AM', to: 'Now', marks }, { kind: 'rows', rows: wrong }],
  },
  working: {
    ...{ shape: 'tall', grows: 'large', title: 'Working now', value: '3', says: 'sessions' },
    body: { kind: 'rows', lines: 2, rows: works.map(({ says: _, end: __, ...one }) => one) },
    largeBody: [{ kind: 'rows', rows: works }],
  },
  servers: {
    ...{ shape: 'square', grows: 'large', title: 'Servers' },
    body: { kind: 'table', columns: ['cpu', 'memory', 'disk'].map((word) => ({ sign: word, label: word })), rows: table([['website', '41 %', '63 %', '38 %'], ['shop', '12 %', '44 %', '71 %'], ['mail', '3 %', '29 %', '55 %']]) },
    largeBody: [
      { kind: 'table', columns: ['cpu', 'memory', 'disk', 'net'].map((word) => ({ sign: word, label: word })), rows: table([['website', '41 %', '63 %', '38 %', '18 GB'], ['shop', '12 %', '44 %', '71 %', '6 GB'], ['mail', '3 %', '29 %', '55 %', '1 GB']]).map((row, i) => ({ ...row, says: `${8 / 2 ** i} cores, ${16 / 2 ** i} GB` })) },
      { kind: 'table', title: 'Backups', rows: table([['website', '5:12 AM', '2.7 GB'], ['shop', '5:14 AM', '17 GB'], ['mail', '5:15 AM', '40 MB']]) },
    ],
  },
  messages: { shape: 'square', grows: 'wide', title: 'Messages', value: '1,161', says: 'today', body: { kind: 'peaks', peaks: day }, largeBody: [{ kind: 'peaks', peaks: day }] },
  finished: { shape: 'square', grows: 'wide', title: 'Finished tasks', value: '142', says: 'this week', body: { kind: 'peaks', peaks: week }, largeBody: [{ kind: 'peaks', peaks: week }] },
  disks: { shape: 'square', grows: 'tall', title: 'Disk space', body: { kind: 'bars', max: 100, bars: disks.slice(0, 3), more: 4 }, largeBody: [{ kind: 'bars', max: 100, bars: disks }] },
  news: { shape: 'square', title: 'The newest one', body: { kind: 'words', text: 'The letter to the reader could not be sent, because its address is not known any more.', by: 'mail, 9:38 PM', state: 'failed' } },
  traffic: {
    ...{ shape: 'square', grows: 'large', title: 'Traffic', value: '62 GB', says: 'in two weeks', body: { kind: 'peaks', peaks: days } },
    largeBody: [{ kind: 'peaks', peaks: days }, { kind: 'bars', title: 'By place', bars: [['Vienna', 44], ['Graz', 31], ['Linz', 11], ['Salzburg', 6]].map(([label, value]) => ({ id: `${label}`, label: `${label}`, value: Number(value) })) }],
  },
  keys: { shape: 'square', grows: 'tall', title: 'Keys', value: '12', body: { kind: 'rows', rows: keys }, largeBody: [{ kind: 'rows', rows: keys }] },
  log: { shape: 'tall', grows: 'large', title: 'Log', body: { kind: 'log', lines: log.slice(0, 5), more: 40 }, largeBody: [{ kind: 'log', lines: log }] },
  pictures: { shape: 'tall', grows: 'large', title: 'New pictures', body: { kind: 'pictures', pictures: pictures.slice(0, 3) }, largeBody: [{ kind: 'pictures', pictures }] },
  long: { shape: 'square', grows: 'wide', title: 'A title that is a little longer than its card', value: '7', body: { kind: 'words', text: 'Short.' }, largeBody: [{ kind: 'words', text: 'Short, and now there is a second sentence, too.' }] },
};
