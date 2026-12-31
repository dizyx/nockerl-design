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
      { id: '12', name: 'The heating believes a broken sensor', state: 'inProgress', steps: { done: 3, of: 5 }, flag: 'high', number: '#12' },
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
  const { state, steps = { done: 0, of: 3 }, waits } = task;
  // Somebody has answered, so the work goes on.
  if (waits) return { ...task, waits: false };
  if (state === 'backlog') return { ...task, state: 'todo' };
  if (state === 'todo') return { ...task, state: 'inProgress', steps: { ...steps, done: 1 } };
  if (state !== 'inProgress') return { ...task, state: 'done' };
  return steps.done < steps.of ? { ...task, steps: { ...steps, done: steps.done + 1 } } : { ...task, state: 'inReview' };
}

export default function TaskProjectsDemo() {
  const [projects, setProjects] = useState(ALL);
  const goOn = (id: string, of: string): void =>
    setProjects((all) => all.map((project) => (project.id === of ? { ...project, tasks: project.tasks.map((task) => (task.id === id ? further(task) : task)) } : project)));
  return <NockerlTaskProjects label="The tasks of all projects" projects={projects} onOpen={goOn} className="not-content" />;
}
