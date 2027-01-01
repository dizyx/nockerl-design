// The sign of a task and what it says: each state has a shape of its own, one sees how much is done, and between two states nothing jumps.
import { expect, test } from 'bun:test';
import { drawSign, SIGN_HIGH, signOf, type SignDrawing, type SignShape } from './taskSign.js';
import { allOf, countOf, countOpen, countsSaid, countWaiting, hasTasks, itsSteps, riseOf, sameTask, signSaid, stepsOf, stillOpen, type NockerlTask, type NockerlTaskState, type NockerlTaskSteps } from './tasks.js';

const STATES: NockerlTaskState[] = ['backlog', 'todo', 'inProgress', 'inReview', 'done', 'cancelled'];
const shape = (state: NockerlTaskState, steps?: NockerlTaskSteps, hasTasks?: boolean): SignShape =>
  Object.fromEntries(Object.entries(signOf(state, steps, hasTasks)).map(([name, { at }]) => [name, at])) as unknown as SignShape;
const drawing = (state: NockerlTaskState, steps?: NockerlTaskSteps, hasTasks?: boolean) => drawSign(shape(state, steps, hasTasks));

test('at rest, each state has a shape of its own', () => {
  const flat = 'M1 24L35 24';
  expect(drawing('todo')).toEqual({ line: { path: flat, opacity: 1, pieces: undefined }, ground: undefined, sides: undefined, dot: undefined, cross: undefined, below: undefined });
  expect(drawing('backlog').line).toEqual({ path: flat, opacity: 1, pieces: '3 3.2' });
  expect([drawing('cancelled').line.path, drawing('cancelled').cross]).toEqual([flat, 'M14 11.5L22 19.5M22 11.5L14 19.5']);
  expect(drawing('inProgress', { done: 3, of: 5 })).toEqual({ line: { path: 'M1 24L10.87 24L18 11.6L25.13 24L35 24', opacity: 1, pieces: undefined }, ground: undefined, sides: undefined, dot: undefined, cross: undefined, below: undefined });
  expect(drawing('inReview')).toEqual({ line: { path: 'M1 24L6.5 24L18 4L29.5 24L35 24', opacity: 1, pieces: undefined }, ground: undefined, sides: undefined, dot: { x: 18, y: 18, radius: 2.2 }, cross: undefined, below: undefined });
  // The line below the mountain is flat, and each side of it is a triangle up to the top.
  const { line, ground, sides } = drawing('done');
  expect([line.opacity, ground, sides]).toEqual([0, { path: flat, opacity: 1 }, ['M6.5 24L18 4L18 4L21 24Z', 'M21 24L18 4L18 4L29.5 24Z']]);
  expect(new Set(STATES.map((state) => JSON.stringify(drawing(state)))).size).toBe(STATES.length);
});

test('a task with tasks below it has two short lines below its line, and they grow out of the middle', () => {
  const below = (at: number, state: NockerlTaskState = 'todo'): SignDrawing['below'] => drawSign({ ...shape(state), below: at }).below;
  // Nothing at 0, and nothing that nobody would see.
  expect([below(0), below(0.01)]).toEqual([undefined, undefined]);
  // Halfway there, both of them lie in the middle, and one is as strong as it ever is.
  expect(below(0.5)).toEqual([{ path: 'M12 28.4L24 28.4', opacity: 0.7 }, { path: 'M14.5 32.8L21.5 32.8', opacity: 0.45 }]);
  expect(below(1)).toEqual([{ path: 'M6 28.4L30 28.4', opacity: 0.7 }, { path: 'M11 32.8L25 32.8', opacity: 0.45 }]);
  // The lower one stands below the box, and in every state they are the same.
  expect(STATES.map((state) => below(1, state))).toEqual(STATES.map(() => below(1)));
  expect(Math.min(...[...below(1)![1]!.path.matchAll(/ ([\d.]+)/g)].map(([, y]) => Number(y)))).toBeGreaterThan(SIGN_HIGH);
  // Without them a sign is drawn exactly as it was.
  const rest = (one: SignDrawing): string => JSON.stringify({ ...one, below: undefined });
  expect(STATES.map((state) => rest(drawing(state, undefined, true)))).toEqual(STATES.map((state) => rest(drawing(state))));
  // They are there only when the task has tasks of its own.
  expect([signOf('todo').below.at, signOf('todo', undefined, true).below.at]).toEqual([0, 1]);
  expect(STATES.map((state) => drawing(state, { done: 3, of: 5 }, true).below)).toEqual(STATES.map((state, i) => below(1, STATES[i]!)));
});

test('one sees how much is done, and anything that has begun is no flat line', () => {
  const highs = Array.from({ length: 10 }, (_, done) => riseOf('inProgress', { done, of: 9 }) * 20);
  expect([highs[0], highs[9]].map((high) => Math.round(high! * 10) / 10)).toEqual([4, 18]);
  expect(highs.every((high, i) => i === 0 || high - highs[i - 1]! > 1.5)).toBe(true);
  // Beside a word, at two thirds of the size, one of nine and eight of nine are still far apart.
  expect(((highs[8]! - highs[1]!) * 2) / 3).toBeGreaterThan(7);
  // What an app sends by mistake is no reason for a broken drawing.
  expect([riseOf('inProgress'), riseOf('inProgress', { done: 0, of: 0 }), riseOf('inProgress', { done: 7, of: 5 }), riseOf('inProgress', { done: -1, of: 5 })].map((rise) => Math.round(rise * 100) / 100)).toEqual([0.41, 0.41, 0.9, 0.2]);
});

test('between any two states, everything moves only a little from one picture to the next', () => {
  const numbers = (one: SignShape): number[] => {
    const { line, ground, sides, dot, cross } = drawSign(one);
    // Where the line stands at its highest, how much of it one sees, and how large the rest is.
    const top = Math.min(...[...line.path.matchAll(/ ([\d.]+)/g)].map(([, y]) => Number(y)));
    const filled = sides ? 24 - Math.min(...[...sides[0].matchAll(/ ([\d.]+)/g)].map(([, y]) => Number(y))) : 0;
    const arm = cross ? 18 - Number(/M([\d.]+)/.exec(cross)![1]) : 0;
    return [top, line.opacity * 4, (ground?.opacity ?? 0) * 4, filled, dot?.radius ?? 0, arm, Number(line.pieces?.split(' ')[1] ?? 0)];
  };
  for (const from of STATES) {
    for (const to of STATES) {
      const [a, b] = [shape(from, { done: 1, of: 9 }), shape(to, { done: 8, of: 9 })];
      let before = numbers(a);
      for (let part = 0; part <= 1.0001; part += 0.01) {
        const now = numbers(Object.fromEntries(Object.entries(a).map(([name, at]) => [name, at + (b[name as keyof SignShape] - at) * part])) as unknown as SignShape);
        expect([from, to, now.filter((one) => !Number.isFinite(one)), now.map((one, i) => Math.abs(one - before[i]!)).filter((step) => step > 0.6)]).toEqual([from, to, [], []]);
        before = now;
      }
    }
  }
});

test('what it says', () => {
  expect(STATES.map((state) => signSaid({ state }))).toEqual(['In the backlog', 'To do', 'In progress', 'In review', 'Done', 'Cancelled']);
  const some: [NockerlTaskState, NockerlTaskSteps][] = [['inProgress', { done: 3, of: 5 }], ['done', { done: 5, of: 5 }], ['done', { done: 4, of: 5 }], ['todo', { done: 0, of: 0 }]];
  expect(some.map(([state, steps]) => signSaid({ state, steps }))).toEqual(['In progress, 3 of 5 done', 'Done', 'Done, 4 of 5 done', 'To do']);
  // What is over waits for nobody, also when the app has not told it yet.
  expect(STATES.map((state) => signSaid({ state, waits: true }))).toEqual(['In the backlog, waits for you', 'To do, waits for you', 'In progress, waits for you', 'In review, waits for you', 'Done', 'Cancelled']);
  expect(signSaid({ state: 'inProgress', steps: { done: 3, of: 5 }, waits: true })).toBe('In progress, waits for you, 3 of 5 done');
  expect(stepsOf({ state: 'todo', steps: { done: 0, of: 4 } })).toBe('0 of 4');
  const counts = countOf([{ state: 'done' }, { state: 'inReview' }, { state: 'cancelled' }], { done: 240, backlog: 12 });
  expect([countsSaid(counts), counts.cancelled]).toEqual(['241 done, 1 in review, 12 in the backlog', 1]);
  expect([1, 2].map((waiting) => countsSaid(countOf([], { inProgress: 3 }), waiting))).toEqual(['3 in progress, 1 waits for you', '3 in progress, 2 wait for you']);
  expect(countsSaid(countOf([]))).toBe('');
});

test('a sign says that there are tasks below it, and a task has them when it has some or when more counts them', () => {
  expect(signSaid({ state: 'inProgress', steps: { done: 3, of: 5 }, hasTasks: true })).toBe('In progress, 3 of 5 done, with tasks below it');
  expect(signSaid({ state: 'done', hasTasks: true })).toBe('Done, with tasks below it');
  expect(STATES.map((state) => signSaid({ state, hasTasks: true }))).toEqual(STATES.map((state) => `${signSaid({ state })}, with tasks below it`));
  expect(signSaid({ state: 'todo', hasTasks: false })).toBe('To do');
  // The last open one of them is done, and the list leaves its row away. What is left is `more`.
  expect([{ tasks: [some('2', 'todo')] }, { tasks: [], more: { done: 2 } }, { more: { todo: 1 } }].map(hasTasks)).toEqual([true, true, true]);
  expect([some('1', 'todo'), some('1', 'todo', { tasks: [] }), { tasks: [], more: { done: 0 } }, { tasks: [], more: { done: -3 } }].map(hasTasks)).toEqual([false, false, false, false]);
});

test('a task that an app has asked for again is still the same one, and any change makes it another one', () => {
  const task: NockerlTask = { id: '1', name: 'Paint the boat', state: 'todo', steps: { done: 0, of: 2 }, flag: 'high', number: '#1', note: 'Mina', href: '/1' };
  expect(sameTask(task, structuredClone(task))).toBe(true);
  const others: Partial<NockerlTask>[] = [{ id: '2' }, { name: 'Paint' }, { state: 'done' }, { steps: { done: 1, of: 2 } }, { steps: { done: 0, of: 3 } }, { steps: undefined }, { waits: true }, { flag: 'urgent' }, { number: undefined }, { note: '' }, { href: '/2' }];
  expect(others.filter((other) => sameTask(task, { ...task, ...other }))).toEqual([]);
  // Also when something has changed far below it.
  const epic: NockerlTask = { ...task, tasks: [{ id: '2', name: 'Sand it', state: 'done' }, { id: '3', name: 'Two coats', state: 'todo', tasks: [{ id: '4', name: 'The first one', state: 'todo' }] }], more: { done: 1 } };
  const [sand, coats] = epic.tasks!;
  const below: Partial<NockerlTask>[] = [{ tasks: undefined }, { tasks: [coats!, sand!] }, { tasks: [sand!] }, { more: { done: 2 } }, { more: undefined }, { tasks: [sand!, { ...coats!, tasks: [{ ...coats!.tasks![0]!, waits: true }] }] }];
  expect(sameTask(epic, structuredClone(epic))).toBe(true);
  expect(below.filter((other) => sameTask(epic, { ...epic, ...other }))).toEqual([]);
});

const some = (id: string, state: NockerlTaskState, more: Partial<NockerlTask> = {}): NockerlTask => ({ id, name: `Task ${id}`, state, ...more });
const EPIC = some('1', 'inProgress', { tasks: [some('2', 'done'), some('3', 'inReview', { waits: true }), some('4', 'cancelled'), some('5', 'todo', { tasks: [some('6', 'todo', { waits: true })] })], more: { done: 3, cancelled: 2 } });

test('the steps of a task are its own, and without any they are the tasks right below it', () => {
  // One is done and two are open in the list, and three more are done. What is cancelled is no step.
  expect(itsSteps(EPIC)).toEqual({ done: 4, of: 6 });
  expect(itsSteps({ ...EPIC, steps: { done: 1, of: 2 } })).toEqual({ done: 1, of: 2 });
  expect([some('1', 'todo'), some('1', 'todo', { tasks: [] }), some('1', 'todo', { tasks: [some('2', 'cancelled')] })].map(itsSteps)).toEqual([undefined, undefined, undefined]);
});

test('whoever counts, counts the tasks below others, too', () => {
  const tasks = [EPIC, some('7', 'todo')];
  expect(allOf(tasks).map(({ id }) => id)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  expect(countsSaid(countOf(tasks, { done: 10 }), countWaiting(tasks))).toBe('11 done, 1 in progress, 1 in review, 3 to do, 2 wait for you');
  expect([countOpen(tasks), countOpen(tasks, { todo: 4 })]).toEqual([5, 9]);
});

test('no open task gets lost with one that is over', () => {
  const [over, cancelled] = [some('a', 'done', { tasks: [EPIC, some('8', 'done')] }), some('b', 'cancelled', { tasks: [some('9', 'todo')] })];
  const left = stillOpen([over, cancelled, some('7', 'todo')]);
  expect(left.map(({ id }) => id)).toEqual(['1', '9', '7']);
  // An epic loses the rows of whatever is over, and not its number.
  expect([left[0]!.tasks!.map(({ id }) => id), left[0]!.steps]).toEqual([['3', '5'], { done: 4, of: 6 }]);
});
