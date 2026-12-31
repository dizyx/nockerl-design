/**
 * SmallGraphsDemo: the two small graphs in cards, as a start page has them. Another moment brings other numbers, so one sees how they move. A click on a day or on
 * a row says what an app would open then.
 */
import { useState, type ReactNode } from 'react';
import { NockerlBarList, NockerlButton, NockerlPeakChart, NockerlSurface, NockerlTaskSign, type NockerlBarRow, type NockerlPeak, type NockerlTaskState } from '@dizyx/nockerl-react';

const STYLES = `
.nk-smg { font-family: var(--font-family-sans); color: var(--color-on-canvas); }
.nk-smg__cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-container-md)), 1fr)); gap: var(--space-4); align-items: start; }
.nk-smg__card.nk-smg__card { box-sizing: border-box; display: grid; gap: var(--space-4); min-width: 0; padding: var(--space-5) var(--space-6) var(--space-6); }
.nk-smg__title.nk-smg__title { margin: 0; font-size: var(--font-size-18); line-height: var(--font-line-height-24); font-weight: var(--font-weight-light); color: var(--color-on-card); }
.nk-smg__row { display: grid; grid-template-columns: minmax(0, 1fr) var(--size-chart-min); gap: var(--space-4); align-items: center; font-size: var(--font-size-14); line-height: var(--font-line-height-20); color: var(--color-on-card); }
.nk-smg__foot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); margin-top: var(--space-4); font-size: var(--font-size-14); line-height: var(--font-line-height-20); }
`;

/** Two moments. */
const TASKS = [
  { backlog: 31, todo: 113, inProgress: 32, inReview: 5 },
  { backlog: 58, todo: 74, inProgress: 41, inReview: 12 },
] as const;
const PRIORITIES = [
  { urgent: 4, high: 41, medium: 93, low: 32, none: 11 },
  { urgent: 9, high: 64, medium: 71, low: 41, none: 0 },
] as const;
const WEEK = [
  [12, 31, 0, 18, 44, 7, 23],
  [31, 0, 18, 44, 7, 23, 36],
] as const;
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** One day more than a month has here, so another moment is the next day. */
const MONTH = [31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 5, 52, 47, 90, 64, 73, 18, 11, 58, 96, 77, 69, 102, 34, 15, 81, 54, 88];
const PROJECTS = [
  { name: 'Bookshop', numbers: [9, 14, 22, 18, 31, 12, 4, 27, 35, 29, 41, 38, 47, 52, 33] },
  { name: 'Garden', numbers: [0, 3, 1, 0, 9, 24, 18, 0, 2, 0, 12, 31, 26, 7, 0] },
] as const;

const sign = (state: NockerlTaskState): ReactNode => <NockerlTaskSign state={state} size="sm" ariaLabel={null} />;
/** The numbers of the last days, and the last one is today. */
const days = (numbers: readonly number[], many: number, moment: number): NockerlPeak[] =>
  numbers.slice(moment, moment + many).map((value, i) => ({ id: `${i}`, label: i === many - 1 ? 'Today' : `Dec ${31 - many + i + moment}`, value }));
const week = (numbers: readonly number[]): NockerlPeak[] => numbers.map((value, i) => ({ id: DAYS[i]!, label: DAYS[i]!, value, tone: i === numbers.length - 1 ? 'runs' : undefined }));

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <NockerlSurface level={1} className="nk-smg__card">
    <h3 className="nk-smg__title">{title}</h3>
    {children}
  </NockerlSurface>
);

export default function SmallGraphsDemo() {
  const [moment, setMoment] = useState<0 | 1>(0);
  const [opened, setOpened] = useState<string>();
  const [tasks, priorities] = [TASKS[moment], PRIORITIES[moment]];
  const bars: NockerlBarRow[] = [
    { id: 'Backlog', label: 'Backlog', value: tasks.backlog, icon: sign('backlog') },
    { id: 'To do', label: 'To do', value: tasks.todo, icon: sign('todo') },
    { id: 'In progress', label: 'In progress', value: tasks.inProgress, icon: sign('inProgress'), tone: 'runs' },
    { id: 'In review', label: 'In review', value: tasks.inReview, icon: sign('inReview'), tone: 'runs' },
  ];
  return (
    <div className="nk-smg not-content">
      <style>{STYLES}</style>
      <div className="nk-smg__cards">
        <Card title="Open tasks">
          <NockerlBarList ariaLabel="Open tasks" bars={bars} over="2,967 done, 588 cancelled" onOpen={setOpened} />
        </Card>
        <Card title="Their priority">
          <NockerlPeakChart
            ariaLabel="Their priority"
            peaks={[
              { id: 'urgent', label: 'Urgent', value: priorities.urgent },
              { id: 'high', label: 'High', value: priorities.high },
              { id: 'medium', label: 'Medium', value: priorities.medium },
              { id: 'low', label: 'Low', value: priorities.low },
              { id: 'none', label: 'None', value: priorities.none },
            ]}
          />
        </Card>
        <Card title="Done in this week">
          <NockerlPeakChart ariaLabel="Done in this week" height={96} peaks={week(WEEK[moment])} onOpen={setOpened} />
        </Card>
        <Card title="Messages of the last 30 days">
          <NockerlPeakChart ariaLabel="Messages of the last 30 days" height={96} peaks={days(MONTH, 30, moment)} />
        </Card>
        <Card title="The last two weeks">
          {PROJECTS.map(({ name, numbers }) => (
            <div className="nk-smg__row" key={name}>
              {name}
              <NockerlPeakChart ariaLabel={`Done in ${name}`} height={24} peaks={days(numbers, 14, moment)} />
            </div>
          ))}
        </Card>
      </div>
      <div className="nk-smg__foot">
        <NockerlButton size="sm" variant="secondary" text="Another moment" onClick={() => setMoment((now) => (now === 0 ? 1 : 0))} />
        <span role="status">{opened ? `An app would open "${opened}" now.` : 'A click on a row or on a day opens it.'}</span>
      </div>
    </div>
  );
}
