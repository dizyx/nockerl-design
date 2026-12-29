// The sign of a task and what it says: each state has a shape of its own, one sees how much is done, and between two states nothing jumps.
import { expect, test } from 'bun:test';
import { drawSign, signOf, type SignShape } from './taskSign.js';
import { countOf, countsSaid, riseOf, sameTask, signSaid, stepsOf, type NockerlTask, type NockerlTaskState, type NockerlTaskSteps } from './tasks.js';

const STATES: NockerlTaskState[] = ['backlog', 'todo', 'inProgress', 'inReview', 'done', 'cancelled'];
const shape = (state: NockerlTaskState, steps?: NockerlTaskSteps): SignShape => Object.fromEntries(Object.entries(signOf(state, steps)).map(([name, { at }]) => [name, at])) as unknown as SignShape;
const drawing = (state: NockerlTaskState, steps?: NockerlTaskSteps) => drawSign(shape(state, steps));

test('at rest, each state has a shape of its own', () => {
  const flat = 'M1 24L35 24';
  expect(drawing('todo')).toEqual({ line: { path: flat, opacity: 1, pieces: undefined }, ground: undefined, sides: undefined, dot: undefined, cross: undefined });
  expect(drawing('backlog').line).toEqual({ path: flat, opacity: 1, pieces: '3 3.2' });
  expect([drawing('cancelled').line.path, drawing('cancelled').cross]).toEqual([flat, 'M14 11.5L22 19.5M22 11.5L14 19.5']);
  expect(drawing('inProgress', { done: 3, of: 5 })).toEqual({ line: { path: 'M1 24L10.87 24L18 11.6L25.13 24L35 24', opacity: 1, pieces: undefined }, ground: undefined, sides: undefined, dot: undefined, cross: undefined });
  expect(drawing('inReview')).toEqual({ line: { path: 'M1 24L6.5 24L18 4L29.5 24L35 24', opacity: 1, pieces: undefined }, ground: undefined, sides: undefined, dot: { x: 18, y: 18, radius: 2.2 }, cross: undefined });
  // The line below the mountain is flat, and each side of it is a triangle up to the top.
  const { line, ground, sides } = drawing('done');
  expect([line.opacity, ground, sides]).toEqual([0, { path: flat, opacity: 1 }, ['M6.5 24L18 4L18 4L21 24Z', 'M21 24L18 4L18 4L29.5 24Z']]);
  expect(new Set(STATES.map((state) => JSON.stringify(drawing(state)))).size).toBe(STATES.length);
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

test('a task that an app has asked for again is still the same one, and any change makes it another one', () => {
  const task: NockerlTask = { id: '1', name: 'Paint the boat', state: 'todo', steps: { done: 0, of: 2 }, flag: 'high', number: '#1', note: 'Mina', href: '/1' };
  expect(sameTask(task, structuredClone(task))).toBe(true);
  const others: Partial<NockerlTask>[] = [{ id: '2' }, { name: 'Paint' }, { state: 'done' }, { steps: { done: 1, of: 2 } }, { steps: { done: 0, of: 3 } }, { steps: undefined }, { waits: true }, { flag: 'urgent' }, { number: undefined }, { note: '' }, { href: '/2' }];
  expect(others.filter((other) => sameTask(task, { ...task, ...other }))).toEqual([]);
});
