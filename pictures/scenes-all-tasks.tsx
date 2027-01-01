/**
 * scenes-all-tasks.tsx: the tasks of all projects, on a page beside the line, and in the narrow card of a phone.
 */
import {
  NockerlNavLine,
  NockerlTaskProjects,
  type NockerlTask,
  type NockerlTaskProject,
} from '../packages/react/src/index';
import type { Scene } from './scene';
import { GROUPS, PLACES, PROJECTS } from './scenes-navline';

const nothing = (): void => undefined;
const some = (count: number, more: Partial<NockerlTask> = {}): NockerlTask[] =>
  Array.from({ length: count }, (_, i) => ({ id: `${more.state} ${i}`, name: `Another task ${i + 1}`, state: 'inProgress', steps: { done: (i * 5) % 7, of: 8 }, ...more }));

/** Signs, names, one that waits, many and few of them, and a name that needs more room than there is. */
const ALL: NockerlTaskProject[] = [
  {
    ...PROJECTS[0]!,
    tasks: [
      { id: '12', name: 'The heating believes a broken sensor', state: 'inProgress', steps: { done: 3, of: 5 }, flag: 'high', number: '#12' },
      { id: '14', name: 'Water the tomatoes by the weather', state: 'inProgress', steps: { done: 6, of: 9 }, number: '#14' },
      { id: '9', name: 'A new sensor for the door', state: 'inReview', number: '#9', more: { done: 2 }, tasks: [{ id: '10', name: 'A hole in the frame', state: 'inProgress', number: '#10' }, { id: '11', name: 'A longer wire', state: 'todo', number: '#11' }] },
      { id: '21', name: 'Which beans have room beside the wall in spring', state: 'todo', flag: 'urgent', number: '#21' },
      { id: '30', name: 'A second pane of glass', state: 'todo', number: '#30', note: 'in May' },
      { id: '31', name: 'Seeds for the summer', state: 'todo', number: '#31' },
      { id: '33', name: 'Mend the ladder', state: 'todo', number: '#33' },
      ...some(6),
    ],
    more: { done: 312, todo: 9, backlog: 7 },
  },
  { ...PROJECTS[1]!, tasks: some(3), more: { done: 58, todo: 12 } },
  {
    ...PROJECTS[2]!,
    tasks: [
      { id: '3', name: 'Which voice reads the weather?', state: 'inProgress', steps: { done: 4, of: 7 }, waits: true, flag: 'high', number: '#3' },
      { id: '5', name: 'It hears the bell of the door', state: 'inProgress', steps: { done: 2, of: 3 }, number: '#5' },
      { id: '6', name: 'Order a second microphone', state: 'todo', number: '#6' },
    ],
    more: { done: 24 },
  },
  { ...PROJECTS[3]!, tasks: some(1, { state: 'inReview' }), more: { done: 9, todo: 1 } },
  { id: 'fence', name: 'The fence between the pond and the neighbors', tasks: some(2, { state: 'todo' }), more: { backlog: 5 } },
  { ...PROJECTS[5]!, tasks: some(9), more: { todo: 1184 } },
];
const page: Scene = {
  name: 'all-tasks',
  widths: [443, 1440],
  show: () => (
    <div data-shot style={{ height: innerWidth < 600 ? 970 : 1000 }}>
      <NockerlNavLine projects={PROJECTS} places={PLACES} groups={GROUPS} open="tasks" onOpen={nothing} onAdd={nothing} onClose={nothing} animateBackground={false}>
        {() => (
          <div style={{ boxSizing: 'border-box', maxWidth: 948, padding: innerWidth < 600 ? '96px 12px 12px' : '112px 32px 32px 24px' }}>
            <NockerlTaskProjects label="The tasks of all projects" projects={ALL} firstOpen={innerWidth < 600 ? undefined : 'greenhouse'} firstUnfolded={['9']} onOpen={nothing} onAll={nothing} />
          </div>
        )}
      </NockerlNavLine>
    </div>
  ),
};
export const ALL_TASKS: Scene[] = [page];
