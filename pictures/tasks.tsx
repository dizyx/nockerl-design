/** tasks.tsx: the page for tasks.browser.ts, a long list of tasks in a pane that scrolls. */
import './page';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlTaskList, type NockerlTask, type NockerlTaskCounts, type NockerlTaskState } from '../packages/react/src/index';

const STATES: NockerlTaskState[] = ['inProgress', 'inReview', 'todo', 'todo', 'backlog', 'done'];
/** Every fifth name needs two lines, and the third one just fits into one, as long as there is no hand beside it. */
const nameOf = (i: number): string => (i === 3 ? 'Task 3 has just enough room for this one' : i % 5 ? `Task ${i}` : `Task ${i} has a name that is so long that it needs a second line, and a third one that nobody sees`);
export const task = (i: number): NockerlTask => ({ id: `${i}`, name: nameOf(i), state: STATES[i % 6]!, number: `#${i}` });

interface Shown {
  tasks: NockerlTask[];
  more?: NockerlTaskCounts;
  width: number;
}
let set: (next: Shown) => void;
const Page = () => {
  const [{ tasks, more, width }, setShown] = useState<Shown>({ tasks: [], width: 400 });
  set = setShown;
  return (
    <div id="pane" style={{ width, height: 560, padding: '0 20px', overflowY: 'auto', overflowX: 'clip' }}>
      <NockerlTaskList label="Tasks" tasks={tasks} more={more} onOpen={() => {}} />
    </div>
  );
};
createRoot(document.getElementById('picture')!).render(<Page />);

type Places = Record<string, number>;
/** Where the rows are that somebody sees. */
function places(): Places {
  const view = document.getElementById('pane')!.getBoundingClientRect();
  const rows = [...document.querySelectorAll<HTMLElement>('.nk-tl__row')].map((row) => [row.querySelector('.nk-tr__small')?.textContent ?? '', row.getBoundingClientRect()] as const);
  return Object.fromEntries(rows.filter(([, { bottom, top, height }]) => height > 0 && bottom > view.top && top < view.bottom).map(([name, { top }]) => [name.replace(', ', ''), Math.round(top * 10) / 10]));
}
/** Waits until nothing has moved for a while. */
const rest = async (): Promise<void> => {
  for (let still = 0, last = ''; still < 12; ) {
    await new Promise(requestAnimationFrame);
    const now = JSON.stringify(places());
    still = now === last ? still + 1 : 0;
    last = now;
  }
};

Object.assign(globalThis, {
  places,
  rest,
  show: (count: number, width = 400) => flushSync(() => set({ tasks: Array.from({ length: count }, (_, i) => task(i)), width })),
  /** The list after a change: where each row is in the same moment, and where it is when everything has come to rest. */
  async change(order: number[], changes: Record<number, Partial<NockerlTask>> = {}): Promise<{ before: Places; at: Places; after: Places }> {
    const before = places();
    flushSync(() => set({ tasks: order.map((i) => ({ ...task(i), ...changes[i] })), width: 400 }));
    const at = places();
    await rest();
    return { before, at, after: places() };
  },
});
