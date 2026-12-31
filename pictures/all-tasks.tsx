/** all-tasks.tsx: the page for all-tasks.browser.ts, the tasks of many projects on a page that scrolls. */
import './page';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlTaskProjects, type NockerlTask, type NockerlTaskProject } from '../packages/react/src/index';

const STATES = ['inProgress', 'inReview', 'todo', 'todo'] as const;
/** Every fourth name needs a second line in a narrow card. */
const task = (i: number): NockerlTask => ({ id: `${i}`, name: i % 4 === 3 ? `Task ${i} has a name that needs a second line in a card that is not wide` : `Task ${i}`, state: STATES[i % 4]!, number: `#${i}` });
/** Between three and twelve tasks, and one of the names is long. */
const project = (i: number): NockerlTaskProject => ({
  id: `${i}`,
  name: i === 4 ? 'Project 4 has a name for two lines' : `Project ${i}`,
  tasks: Array.from({ length: 3 + ((i * 7) % 10) }, (_, at) => task(at)),
  more: { done: 13 * i, todo: i % 2 ? 4 : 0 },
});

interface Shown {
  projects: NockerlTaskProject[];
  width: number;
  leads: boolean;
  /** Another one is a new page. */
  turn: number;
}
let [set, shown]: [(next: Shown) => void, Shown] = [() => {}, { projects: [], width: 860, leads: true, turn: 0 }];
const called: string[] = [];
const Page = () => {
  const [now, setShown] = useState<Shown>(shown);
  [set, shown] = [setShown, now];
  return (
    <div key={now.turn} id="pane" style={{ height: 640, overflowY: 'auto', overflowX: 'clip' }}>
      <h1 style={{ height: 80, margin: 0 }}>Tasks</h1>
      <div style={{ width: now.width, margin: '0 20px 40px' }}>
        <NockerlTaskProjects
          label="The tasks of all projects"
          projects={now.projects}
          onOpen={(...all) => void called.push(all.join(' in '))}
          onAll={now.leads ? (id) => void called.push(`all of ${id}`) : undefined}
        />
      </div>
    </div>
  );
};
createRoot(document.getElementById('picture')!).render(<Page />);

/** What `read` says in each picture, until it has said the same for a while. */
async function film<T>(read: () => T): Promise<T[]> {
  const all = [read()];
  for (let still = 0; still < 12; ) {
    await new Promise(requestAnimationFrame);
    all.push(read());
    still = JSON.stringify(all.at(-1)) === JSON.stringify(all.at(-2)) ? still + 1 : 0;
  }
  return all;
}

Object.assign(globalThis, {
  called,
  film,
  show: (count: number, width = 860, leads = true) => flushSync(() => set({ projects: Array.from({ length: count }, (_, i) => project(i)), width, leads, turn: shown.turn + 1 })),
  /** One task of one project gets something else, as when the app has asked its server. */
  change: (at: number, id: string, to: Partial<NockerlTask>) =>
    flushSync(() => set({ ...shown, projects: shown.projects.map((one, i) => (i === at ? { ...one, tasks: one.tasks.map((other) => (other.id === id ? { ...other, ...to } : other)) } : one)) })),
});
