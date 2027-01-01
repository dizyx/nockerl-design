/**
 * TaskListDemo.tsx: the tasks of a mountain hut. A tap opens one, and the buttons below it or a long press move it on. So one sees how a peak rises, how
 * the line of the project goes along, and how a row slides to its new place. The first one has two others below it.
 */
import { useRef, useState } from 'react';
import { NockerlButton, NockerlMenu, NockerlSurface, NockerlTaskList, type MenuItem, type NockerlTask, type NockerlTaskState } from '@dizyx/nockerl-react';

const STYLES = `
.nk-tld { max-width: var(--size-chat-banner-max); margin-inline: auto; }
.nk-tld .nk-tld__card { padding: var(--space-5); }
.nk-tld__buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-4); }
`;

const HUT: NockerlTask[] = [
  {
    id: '12', name: 'The new trail map', state: 'inProgress', flag: 'high', number: '#12', more: { done: 3 },
    tasks: [
      { id: '13', name: 'Walk all three trails once more', state: 'inProgress', steps: { done: 2, of: 3 }, number: '#13' },
      { id: '14', name: 'Which color for which trail?', state: 'todo', waits: true, number: '#14' },
    ],
  },
  { id: '38', name: 'New windows for the loft', state: 'inProgress', steps: { done: 6, of: 9 }, waits: true, number: '#38' },
  { id: '9', name: 'A bench at the lake, there where the old one stood until last winter', state: 'inReview', steps: { done: 4, of: 4 }, number: '#9' },
  { id: '21', name: 'Order wood for the stove', state: 'todo', steps: { done: 0, of: 3 }, flag: 'urgent', number: '#21' },
  { id: '22', name: 'Clean the spring', state: 'todo', number: '#22', note: 'in May' },
  { id: '30', name: 'A second room under the roof', state: 'backlog', number: '#30' },
  { id: '7', name: 'A lock for the back door', state: 'done', number: '#7' },
];
const NEW = ['A rope for the bell', 'Mend the gutter', 'Soup for thirty', 'A lamp for the stairs'];
const ACTIONS: MenuItem[] = [
  { id: 'further', label: 'One step further' },
  { id: 'cancel', label: 'Cancel' },
  { id: 'remove', label: 'Remove', danger: true, dividerAbove: true },
];

/** Does something with one of them, also when it stands below another one. */
const withOne = (tasks: readonly NockerlTask[], id: string, change: (task: NockerlTask) => NockerlTask[]): NockerlTask[] =>
  tasks.flatMap((task) => (task.id === id ? change(task) : task.tasks ? { ...task, tasks: withOne(task.tasks, id, change) } : task));

/** Whoever works on something stands at the top, and what is done at the end. */
const ORDER: NockerlTaskState[] = ['inProgress', 'inReview', 'todo', 'backlog', 'done', 'cancelled'];
const inOrder = (tasks: NockerlTask[]): NockerlTask[] => ORDER.flatMap((state) => tasks.filter((task) => task.state === state));

function further(task: NockerlTask): NockerlTask {
  // One with others below it counts those.
  const below = task.tasks?.length ?? 0;
  const { state, steps = below ? { done: 1, of: 1 } : { done: 0, of: 3 }, waits } = task;
  // Somebody has answered, so the work goes on.
  if (waits) return { ...task, waits: false };
  if (state === 'backlog') return { ...task, state: 'todo' };
  if (state === 'todo') return { ...task, state: 'inProgress', ...(!below && { steps: { ...steps, done: 1 } }) };
  if (state !== 'inProgress') return { ...task, state: 'done' };
  return steps.done < steps.of ? { ...task, steps: { ...steps, done: steps.done + 1 } } : { ...task, state: 'inReview' };
}

export default function TaskListDemo() {
  const [tasks, setTasks] = useState(HUT);
  const [open, setOpen] = useState<string | undefined>('12');
  const [added, setAdded] = useState(0);
  const held = useRef('');

  const act = (what: string, id: string): void =>
    setTasks((all) => inOrder(withOne(all, id, (task) => (what === 'remove' ? [] : [what === 'cancel' ? { ...task, state: 'cancelled' } : further(task)]))));
  const add = (): void => {
    const number = 31 + added;
    setTasks((all) => inOrder([...all, { id: `${number}`, name: NEW[added % NEW.length]!, state: 'todo', number: `#${number}` }]));
    setAdded(added + 1);
  };
  const { state, waits = false } = tasks.flatMap((task) => [task, ...(task.tasks ?? [])]).find(({ id }) => id === open) ?? {};

  return (
    <div className="nk-tld">
      <style>{STYLES}</style>
      <NockerlSurface className="nk-tld__card">
        <NockerlMenu onActivate={({ id }) => act(id, held.current)}>
          {(menu) => (
            <NockerlTaskList
              label="Tasks of the mountain hut"
              tasks={tasks}
              more={{ done: 9 }}
              open={open}
              onOpen={setOpen}
              onHold={(id, { x, y, element, byKey }) => {
                held.current = id;
                menu.openAt(x, y, ACTIONS, element, byKey);
              }}
            />
          )}
        </NockerlMenu>
      </NockerlSurface>
      <div className="nk-tld__buttons">
        <NockerlButton variant="secondary" size="sm" text={waits ? 'Answer it' : 'One step further'} disabled={!state || state === 'done' || state === 'cancelled'} onClick={() => open && act('further', open)} />
        <NockerlButton variant="tertiary" size="sm" text="A new task" onClick={add} />
      </div>
    </div>
  );
}
