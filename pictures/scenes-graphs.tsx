/** scenes-graphs.tsx: the two small graphs, a bar below each name, and one line with a peak for each value, or with mountains when there are many. */
import type { ReactNode } from 'react';
import { NockerlBarList, NockerlPeakChart, NockerlSurface, NockerlTaskSign, type NockerlBarRow, type NockerlPeak } from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => {};
/** A card of the start page: 224 for what is in it. */
const Card = ({ title, wide = 272, children }: { title: string; wide?: number; children: ReactNode }) => (
  <NockerlSurface level={1} style={{ width: wide, boxSizing: 'border-box', padding: '20px 24px 24px' }}>
    <h3 style={{ margin: '0 0 16px', font: 'var(--font-weight-light) var(--font-size-18)/var(--font-line-height-24) var(--font-family-sans)' }}>{title}</h3>
    {children}
  </NockerlSurface>
);
/** One of two beside each other on a phone: 168 for what is in it. */
const Narrow = ({ title, children }: { title: string; children: ReactNode }) => (
  <NockerlSurface level={1} style={{ width: 200, boxSizing: 'border-box', padding: 16 }}>
    <h3 style={{ margin: '0 0 8px', font: 'var(--font-weight-label) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans)' }}>{title}</h3>
    {children}
  </NockerlSurface>
);
const Cards = ({ children }: { children: ReactNode }) => <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>{children}</div>;

const STATUS: NockerlBarRow[] = [
  { id: 'backlog', label: 'Backlog', value: 31, icon: <NockerlTaskSign state="backlog" size="sm" ariaLabel={null} /> },
  { id: 'todo', label: 'To do', value: 113, icon: <NockerlTaskSign state="todo" size="sm" ariaLabel={null} /> },
  { id: 'inProgress', label: 'In progress', value: 32, tone: 'runs', icon: <NockerlTaskSign state="inProgress" size="sm" ariaLabel={null} /> },
  { id: 'inReview', label: 'In review', value: 5, tone: 'runs', icon: <NockerlTaskSign state="inReview" size="sm" ariaLabel={null} /> },
];
const PRIORITY = [
  { id: 'urgent', label: 'Urgent', value: 4, tone: 'urgent' as const },
  { id: 'high', label: 'High', value: 41 },
  { id: 'medium', label: 'Medium', value: 93 },
  { id: 'low', label: 'Low', value: 32 },
  { id: 'none', label: 'None', value: 11 },
];
const gray = (all: readonly { id: string; label: string; value: number }[]): NockerlPeak[] => all.map(({ id, label, value }) => ({ id, label, value }));
const DAYS: NockerlPeak[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, i) => ({ id: label, label, value: [12, 31, 0, 18, 44, 7, 23][i]!, ...(label === 'Sun' && { tone: 'runs' as const }) }));
const inOrder = (values: readonly number[], name: (i: number) => string): NockerlPeak[] => values.map((value, i) => ({ id: `${i}`, label: name(i), value }));
const MONTH = inOrder([31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 5, 52, 47, 90, 64, 73, 18, 11, 58, 96, 77, 69, 102, 34, 15, 81, 54], (i) => (i === 29 ? 'Today' : `Dec ${i + 1}`));
const HOURS = inOrder([4, 2, 1, 6, 9, 14, 22, 31, 47, 38, 52, 61, 44, 57, 73, 66, 49, 35, 58, 71, 84, 62, 40, 17], (i) => (i === 23 ? 'Now' : `${i % 12 || 12} ${i < 12 ? 'AM' : 'PM'}`));

const barList: Scene = {
  name: 'bar-list',
  widths: [980],
  mouse: 'li:nth-child(2) > button.nk-bl__row',
  show: () => (
    <Cards>
      <Card title="Open tasks">
        <NockerlBarList bars={STATUS} over="2,967 done, 588 cancelled" ariaLabel="Open tasks" />
      </Card>
      <Card title="Their priority">
        <NockerlBarList bars={PRIORITY} ariaLabel="Their priority" />
      </Card>
      <Card title="Each row is a button">
        <NockerlBarList bars={STATUS.slice(1)} onOpen={nothing} />
      </Card>
      <Card title="What is not usual">
        <NockerlBarList
          bars={[
            { id: 'a', label: 'One that is a thousand times as large as all others', value: 5000 },
            { id: 'b', label: 'Very small', value: 5, tone: 'runs' },
            { id: 'c', label: 'Internationalization', value: 0 },
          ]}
        />
      </Card>
      <Card title="In a wide card" wide={443}>
        <NockerlBarList bars={PRIORITY} max={200} />
      </Card>
    </Cards>
  ),
};

const peakChart: Scene = {
  name: 'peak-chart',
  widths: [980],
  mouse: 'li:nth-child(5) > .nk-pkc__room',
  show: () => (
    <Cards>
      <Card title="Their priority">
        <NockerlPeakChart peaks={gray(PRIORITY)} ariaLabel="Their priority" />
      </Card>
      <Card title="This week, each a button">
        <NockerlPeakChart peaks={DAYS} onOpen={nothing} ariaLabel="This week" />
      </Card>
      <Card title="All of them are zero">
        <NockerlPeakChart peaks={gray(PRIORITY).map((one) => ({ ...one, value: 0 }))} />
      </Card>
      <Card title="What is not usual">
        <NockerlPeakChart peaks={[{ id: 'a', label: 'Internationalization', value: 1 }, { id: 'b', label: 'In progress', value: 5000 }, { id: 'c', label: 'None', value: 0 }, { id: 'd', label: 'Low', value: 40, tone: 'runs' }]} height={96} />
      </Card>
      <Card title="Only one">
        <NockerlPeakChart peaks={[{ id: 'a', label: 'Done', value: 2967 }]} height={96} />
      </Card>
      <Card title="Numbers without room">
        <NockerlPeakChart peaks={DAYS.map((one) => ({ ...one, value: one.value * 997 }))} height={96} />
      </Card>
      <Card title="In a wide card" wide={443}>
        <NockerlPeakChart peaks={DAYS} />
      </Card>
      <Card title="Small, without words">
        <div style={{ display: 'grid', gap: 16 }}>
          <NockerlPeakChart peaks={DAYS} height={22} ariaLabel="This week" />
          <NockerlPeakChart peaks={DAYS} height={40} style={{ width: 120 }} />
        </div>
      </Card>
      <Narrow title="Names in two lines">
        <NockerlPeakChart peaks={gray(PRIORITY)} height={96} />
      </Narrow>
      <Narrow title="Names in one line">
        <NockerlPeakChart peaks={DAYS} height={72} />
      </Narrow>
    </Cards>
  ),
};

const mountains: Scene = {
  name: 'peak-chart-many',
  widths: [980],
  mouse: '.nk-pkc--many',
  show: () => (
    <Cards>
      <Card title="With the mouse in its middle" wide={443}>
        <NockerlPeakChart peaks={MONTH} height={110} ariaLabel="Messages of the last 30 days" />
      </Card>
      <Card title="24 hours" wide={443}>
        <NockerlPeakChart peaks={HOURS} height={110} />
      </Card>
      <Narrow title="30 days">
        <NockerlPeakChart peaks={MONTH} height={96} />
      </Narrow>
      <Narrow title="24 hours, with a unit">
        <NockerlPeakChart peaks={HOURS.map((one) => ({ ...one, value: one.value / 40 }))} height={72} valueFormat={(value) => `${value.toFixed(1)} GB`} />
      </Narrow>
      <Narrow title="A high one beside a low one">
        <NockerlPeakChart peaks={[3, 80, 9, 0, 22, 0, 31, 47, 38, 52, 61, 90, 4].map((value, i) => ({ id: `${i}`, label: `Internationalization ${i + 1}`, value }))} height={96} />
      </Narrow>
      <Narrow title="One of a thousand">
        <NockerlPeakChart peaks={MONTH.map((one, i) => ({ ...one, value: i === 6 ? 90_000 : one.value }))} height={96} />
      </Narrow>
      <Narrow title="All of them are zero">
        <NockerlPeakChart peaks={MONTH.map((one) => ({ ...one, value: 0 }))} height={48} />
      </Narrow>
      <Card title="Beside names, without words" wide={272}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 132px', gap: '12px 16px', alignItems: 'end' }}>
          <span>Pictures</span>
          <NockerlPeakChart peaks={MONTH.slice(0, 14)} height={26} ariaLabel="Pictures, the last two weeks" />
          <span>Letters</span>
          <NockerlPeakChart peaks={HOURS.slice(0, 14)} height={26} ariaLabel="Letters, the last two weeks" />
        </div>
      </Card>
    </Cards>
  ),
};

export const GRAPHS: Scene[] = [barList, peakChart, mountains];
