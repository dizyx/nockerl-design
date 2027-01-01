/**
 * TaskProjectsDemo: what there is to do around a garden. A click on a task moves it one step further. So one sees how its peak rises, and how the task goes
 * when it is done.
 */
import { useState } from 'react';
import { NockerlTaskProjects, type NockerlTask, type NockerlTaskProject } from '@dizyx/nockerl-react';

const ALL: NockerlTaskProject[] = [
  {
    id: 'greenhouse',
    name: 'Greenhouse',
    more: { done: 312 },
    tasks: [
      {
        id: '12', name: 'The heating believes a broken sensor', state: 'inProgress', flag: 'high', number: '#12', more: { done: 2 },
        tasks: [
          { id: '16', name: 'Two sensors, and they have to agree', state: 'inReview', number: '#16' },
          { id: '17', name: 'A longer wire to the door', state: 'inProgress', steps: { done: 1, of: 2 }, number: '#17' },
          { id: '18', name: 'Say it when one of them is broken', state: 'todo', number: '#18' },
        ],
      },
      { id: '14', name: 'Water the tomatoes by the weather', state: 'inProgress', steps: { done: 6, of: 9 }, number: '#14' },
      { id: '9', name: 'A new sensor for the door', state: 'inReview', number: '#9' },
      { id: '21', name: 'Which beans have room beside the wall in spring', state: 'todo', flag: 'urgent', number: '#21' },
      { id: '30', name: 'A second pane of glass', state: 'todo', number: '#30', note: 'in May' },
      { id: '31', name: 'Seeds for the summer', state: 'todo', number: '#31' },
      { id: '33', name: 'Mend the ladder', state: 'todo', number: '#33' },
      { id: '34', name: 'A shelf for the pots', state: 'todo', number: '#34' },
      { id: '40', name: 'A bench in the sun', state: 'backlog', number: '#40' },
    ],
  },
  {
    id: 'pond',
    name: 'Pond',
    more: { done: 24 },
    tasks: [
      { id: '3', name: 'How deep may the new part be?', state: 'inProgress', steps: { done: 4, of: 7 }, waits: true, number: '#3' },
      { id: '5', name: 'A quiet pump for the night', state: 'inProgress', steps: { done: 1, of: 3 }, number: '#5' },
      { id: '6', name: 'A net for the leaves', state: 'todo', number: '#6' },
    ],
  },
  {
    id: 'kitchen',
    name: 'Kitchen',
    more: { done: 58 },
    tasks: [
      { id: '7', name: 'Shelves up to the ceiling', state: 'inProgress', steps: { done: 2, of: 6 }, number: '#7' },
      { id: '8', name: 'Sharpen the knives', state: 'todo', number: '#8' },
    ],
  },
  { id: 'workshop', name: 'Workshop', more: { done: 7 }, tasks: [{ id: '2', name: 'A lamp above the bench', state: 'inReview', number: '#2' }] },
];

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

/** Moves one of them on, also when it stands below another one. */
const withOne = (tasks: readonly NockerlTask[], id: string): NockerlTask[] => tasks.map((task) => (task.id === id ? further(task) : task.tasks ? { ...task, tasks: withOne(task.tasks, id) } : task));

export default function TaskProjectsDemo() {
  const [projects, setProjects] = useState(ALL);
  const goOn = (id: string, of: string): void =>
    setProjects((all) => all.map((project) => (project.id === of ? { ...project, tasks: withOne(project.tasks, id) } : project)));
  return <NockerlTaskProjects label="The tasks of all projects" projects={projects} onOpen={goOn} className="not-content" />;
}
