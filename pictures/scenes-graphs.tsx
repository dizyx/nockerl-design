/** scenes-graphs.tsx: the two small graphs, a bar below each name, and one line with a peak for each value. */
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
const MONTH: NockerlPeak[] = Array.from({ length: 30 }, (_, i) => ({ id: `${i}`, label: `${i + 1} Dec`, value: Math.round(900 * Math.abs(Math.sin(i * 1.7 + 1)) + 60 * (i % 7)) }));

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
      <Card title="A whole month" wide={443}>
        <NockerlPeakChart peaks={MONTH} />
      </Card>
      <Card title="Small, without words">
        <div style={{ display: 'grid', gap: 16 }}>
          <NockerlPeakChart peaks={DAYS} height={22} ariaLabel="This week" />
          <NockerlPeakChart peaks={DAYS} height={40} style={{ width: 120 }} />
          <NockerlPeakChart peaks={MONTH} height={32} />
        </div>
      </Card>
    </Cards>
  ),
};

export const GRAPHS: Scene[] = [barList, peakChart];
