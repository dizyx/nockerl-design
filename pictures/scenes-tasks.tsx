/**
 * scenes-tasks.tsx: the tasks of a project, the sign of one, and the whole project as one line.
 */
import { NockerlSurface, NockerlTaskList, NockerlTaskRange, NockerlTaskRow, NockerlTaskSign, type NockerlTask, type NockerlTaskCounts, type NockerlTaskSignSize, type NockerlTaskState } from '../packages/react/src/index';
import type { Scene } from './scene';

const nothing = (): void => undefined;

const HUT: NockerlTask[] = [
  { id: '1', name: 'The new trail map', state: 'inProgress', steps: { done: 3, of: 5 }, flag: 'high', number: '#12' },
  { id: '2', name: 'Paint the shutters', state: 'inProgress', steps: { done: 1, of: 9 }, number: '#14' },
  { id: '3', name: 'A bench at the lake, there where the old one stood until the storm of last winter', state: 'inReview', waits: true, steps: { done: 4, of: 4 }, number: '#9', note: 'since Friday' },
  { id: '4', name: 'Order wood for the stove', state: 'todo', flag: 'urgent', number: '#21' },
  { id: '5', name: 'Coffee', state: 'todo', waits: true },
  { id: '6', name: 'A second room under the roof', state: 'backlog', number: '#30' },
  { id: '7', name: 'A lock for the back door', state: 'done', steps: { done: 2, of: 2 }, number: '#7' },
  { id: '8', name: 'A bell', state: 'cancelled', number: '#8' },
];
const tasks: Scene = {
  name: 'tasks',
  widths: [820],
  show: () => (
    <div className="row" style={{ alignItems: 'start', gap: 16 }}>
      <NockerlSurface style={{ width: 443, padding: 20 }}>
        <NockerlTaskList label="Tasks of the hut" tasks={HUT} open="2" onOpen={nothing} />
      </NockerlSurface>
      <NockerlSurface style={{ width: 300, padding: 20 }}>
        <NockerlTaskList label="Tasks of the hut, in little room" tasks={HUT.slice(0, 4)} more={{ done: 38, todo: 6, backlog: 11 }} onOpen={nothing} />
        <NockerlTaskRow task={{ id: '9', name: 'A row alone, only to read', state: 'inProgress', note: 'in the evening' }} style={{ marginTop: 20 }} />
      </NockerlSurface>
    </div>
  ),
};

/** One that is open, with another one in it, and a closed one in which something waits. */
const ROOF: NockerlTask[] = [
  {
    id: '50', name: 'A new roof for the hut, before the first snow', state: 'inProgress', number: '#50', more: { done: 3 },
    tasks: [
      { id: '51', name: 'Order the shingles', state: 'inReview', number: '#51' },
      { id: '52', name: 'Take the old roof down, and keep whatever still is good for the shed', state: 'inProgress', number: '#52', tasks: [{ id: '53', name: 'A ladder that is long enough', state: 'done', number: '#53' }, { id: '54', name: 'Who has a day in October?', state: 'todo', waits: true, number: '#54' }] },
      { id: '55', name: 'A gutter', state: 'todo', number: '#55' },
    ],
  },
  { id: '60', name: 'Everything for the winter', state: 'inProgress', number: '#60', more: { done: 5 }, tasks: [{ id: '61', name: 'Which stove?', state: 'todo', waits: true }, { id: '62', name: 'Wood', state: 'todo' }, { id: '63', name: 'Candles', state: 'todo' }] },
  { id: '9', name: 'A bench at the lake', state: 'inReview', number: '#9' },
  { id: '30', name: 'A second room under the roof', state: 'backlog', number: '#30' },
];
const epics: Scene = {
  name: 'tasks-below',
  widths: [820],
  show: () => (
    <div className="row" style={{ alignItems: 'start', gap: 16 }}>
      <NockerlSurface style={{ width: 410, padding: 20 }}>
        <NockerlTaskList label="Tasks of the hut" tasks={ROOF} more={{ done: 41 }} firstUnfolded={['50', '52']} open="51" onOpen={nothing} />
      </NockerlSurface>
      <NockerlSurface style={{ width: 300, padding: 20 }}>
        <NockerlTaskList label="Tasks of the hut, in little room" tasks={ROOF} firstUnfolded={['60']} onOpen={nothing} />
      </NockerlSurface>
    </div>
  ),
};

const STATES: NockerlTaskState[] = ['backlog', 'todo', 'inProgress', 'inReview', 'done', 'cancelled'];
const SIZES: NockerlTaskSignSize[] = ['sm', 'md', 'lg'];
const some = (count: number, state: NockerlTaskState): NockerlTask[] => Array.from({ length: count }, (_, i) => ({ id: `${state} ${i}`, name: 'A task', state, steps: { done: (i * 5) % 9, of: 9 } }));
/** The second one waits. */
const oneWaits = (tasks: NockerlTask[]): NockerlTask[] => tasks.map((task, i) => ({ ...task, waits: i === 1 }));
const RANGES: { tasks: NockerlTask[]; more?: NockerlTaskCounts }[] = [
  { tasks: some(1, 'inProgress') },
  { tasks: [...some(1, 'inProgress'), ...some(1, 'inReview'), ...some(1, 'todo')], more: { done: 2 } },
  { tasks: some(3, 'todo'), more: { done: 1, backlog: 2 } },
  { tasks: [...oneWaits(some(4, 'inProgress')), ...oneWaits(some(2, 'inReview'))], more: { done: 22, todo: 5, backlog: 7 } },
  { tasks: [...some(9, 'inProgress'), ...some(3, 'inReview')], more: { done: 310, todo: 40, backlog: 38 } },
  { tasks: oneWaits(some(40, 'inProgress')) },
  { tasks: [], more: { done: 7 } },
  { tasks: [], more: { backlog: 4 } },
];
const signs: Scene = {
  name: 'task-signs',
  widths: [820],
  show: () => (
    <NockerlSurface className="column" style={{ padding: 20 }}>
      {SIZES.map((size) => (
        <div key={size} className="row" style={{ gap: 20 }}>
          {STATES.map((state) => (
            <NockerlTaskSign key={state} size={size} state={state} />
          ))}
        </div>
      ))}
      <div className="row" style={{ gap: 20 }}>
        {STATES.slice(0, 4).map((state) => (
          <NockerlTaskSign key={state} state={state} waits />
        ))}
      </div>
      <div className="row" style={{ gap: 20 }}>
        {STATES.map((state) => (
          <NockerlTaskSign key={state} state={state} size="md" hasTasks />
        ))}
      </div>
      {(['sm', 'md'] as const).map((size) => (
        <div key={size} className="row" style={{ gap: 20 }}>
          {[0, 1, 4, 8, 9].map((done) => (
            <NockerlTaskSign key={done} size={size} state="inProgress" steps={{ done, of: 9 }} />
          ))}
        </div>
      ))}
      <div className="grid">
        {RANGES.map((range, i) => (
          <NockerlTaskRange key={i} {...range} />
        ))}
      </div>
    </NockerlSurface>
  ),
};

export const TASKS: Scene[] = [tasks, epics, signs];
