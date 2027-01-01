// The list of tasks: what a screen reader hears, what a tap and a long press do, and what happens when something changes. How the sign is drawn is
// in taskSign.test.ts, where everything stands on the line of the project in taskRange.test.ts, and what only a browser knows in
// pictures/tasks.browser.ts.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlTaskList, NockerlTaskRange, NockerlTaskRow, NockerlTaskSign, type NockerlHoldPlace, type NockerlTask, type NockerlTaskListProps } from '../index.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;

/** What waits for the next picture of the screen, which comes when a test says so. Several things move at once here, so each one is on its own. */
const waiting = new Map<number, FrameRequestCallback>();
let [asked, now] = [0, 0];
const { requestAnimationFrame: request, cancelAnimationFrame: cancel, matchMedia } = window;
const sizes = (['clientWidth', 'offsetHeight'] as const).map((name) => [name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)!] as const);
const pass = (ms: number): void => {
  for (let left = ms; left > 0; left -= 16) {
    act(() => {
      now += 16;
      const due = [...waiting.values()];
      waiting.clear();
      for (const run of due) run(now);
    });
  }
};
const lessMotion = (wanted: boolean): void => void (window.matchMedia = (() => ({ matches: wanted })) as unknown as typeof matchMedia);
beforeEach(() => {
  waiting.clear();
  globalThis.requestAnimationFrame = (run) => (waiting.set(++asked, run), asked);
  globalThis.cancelAnimationFrame = (which) => void waiting.delete(which);
  // Nothing has a size here, and a list without any has nothing that could move.
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 396 });
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 58 });
  lessMotion(false);
});
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  Object.assign(globalThis, { requestAnimationFrame: request, cancelAnimationFrame: cancel });
  for (const [name, own] of sizes) Object.defineProperty(HTMLElement.prototype, name, own);
  window.matchMedia = matchMedia;
  jest.useRealTimers();
});

const TASKS: NockerlTask[] = [
  { id: 'a', name: 'The new trail map', state: 'inProgress', steps: { done: 3, of: 5 }, flag: 'high', number: '#41' },
  { id: 'b', name: 'A bell for the door', state: 'inReview', note: 'Mina' },
  { id: 'c', name: 'Order wood', state: 'todo', flag: 'urgent' },
  { id: 'd', name: 'A bench at the lake', state: 'backlog' },
];
function mount(element: React.ReactElement) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (next: React.ReactElement): void => act(() => root!.render(next));
  render(element);
  return { host, render, row: (i = 0) => host.querySelectorAll<HTMLElement>('.nk-tr')[i]!, range: () => host.querySelector('.nk-trg svg')?.getAttribute('aria-label') };
}
const List = (props: Partial<NockerlTaskListProps>) => <NockerlTaskList label="Tasks of the hut" tasks={TASKS} {...props} />;
const names = (host: Element): (string | null)[] => [...host.querySelectorAll('.nk-tl__row')].map((row) => `${row.querySelector('.nk-tr__name')?.textContent ?? 'nothing'}${row.hasAttribute('inert') ? ' goes' : ''}`);

test('a screen reader hears the name, the state, and everything that the small line says', () => {
  const { host } = mount(<List onOpen={() => {}} open="b" />);
  expect([...host.querySelectorAll('.nk-tr')].map((row) => row.textContent)).toEqual([
    'The new trail map, in progress, High priority, 3 of 5 done, #41',
    'A bell for the door, in review, Mina',
    'Order wood, to do, Urgent priority',
    'A bench at the lake, in the backlog',
  ]);
  expect([...host.querySelectorAll('.nk-tr svg')].map((sign) => sign.getAttribute('aria-hidden'))).toEqual(Array(6).fill('true'));
  expect([host.querySelector('ul')!.getAttribute('aria-label'), [...host.querySelectorAll('[aria-current]')].map((row) => row.querySelector('.nk-tr__name')!.textContent)]).toEqual(['Tasks of the hut', ['A bell for the door']]);
  const alone = mount(<NockerlTaskSign state="inProgress" steps={{ done: 3, of: 5 }} />).host.querySelector('svg')!;
  expect([alone.getAttribute('role'), alone.getAttribute('aria-label')]).toEqual(['img', 'In progress, 3 of 5 done']);
});

test('a task that waits says so, and one that is over waits for nobody', () => {
  const waiting = TASKS.map((task) => ({ ...task, waits: true }));
  const { host, range, render } = mount(<List tasks={[...waiting, { id: 'e', name: 'Mend the gutter', state: 'done', waits: true }]} />);
  const rows = [...host.querySelectorAll('.nk-tr')];
  expect([rows[0]!.textContent, rows[4]!.textContent]).toEqual(['The new trail map, in progress, waits for you, High priority, 3 of 5 done, #41', 'Mend the gutter, done']);
  expect(rows.map((row) => [row.querySelectorAll('.nk-tr__hand').length, row.querySelectorAll('.nk-ts--waits').length])).toEqual([[1, 1], [1, 1], [1, 1], [1, 1], [0, 0]]);
  expect(host.querySelector('.nk-tr__hand svg')!.getAttribute('aria-hidden')).toBe('true');
  expect(range()).toBe('1 done, 1 in progress, 1 in review, 1 to do, 1 in the backlog, 4 wait for you');
  render(<NockerlTaskSign state="inReview" waits />);
  expect(host.querySelector('svg')!.getAttribute('aria-label')).toBe('In review, waits for you');
});

test('the hand grows at the end of a row and gets small again, and its peak turns yellow and back', () => {
  const [first, ...others] = TASKS as [NockerlTask, ...NockerlTask[]];
  const { host, render } = mount(<List />);
  const now = () => {
    const hand = host.querySelector<HTMLElement>('.nk-tr__hand');
    const [cyan, yellow] = ['.nk-trg__worked', '.nk-trg__waits'].map((name) => host.querySelector(name));
    // Below a yellow peak there is no cyan one, or its color would shine through at the edges.
    return { hand: hand && Number(hand.style.opacity || 1), yellow: yellow && Number(yellow.getAttribute('opacity')), cyan: (cyan!.getAttribute('d')!.match(/L/g) ?? []).length / 2 };
  };
  expect(now()).toEqual({ hand: null, yellow: null, cyan: 2 });
  render(<List tasks={[{ ...first, waits: true }, ...others]} />);
  pass(64);
  const halfway = now();
  expect([halfway.hand! > 0.1, halfway.hand! < 0.9, halfway.yellow! > 0.1, halfway.yellow! < 0.9, halfway.cyan]).toEqual([true, true, true, true, 2]);
  pass(1000);
  expect([now(), waiting.size]).toEqual([{ hand: 1, yellow: 1, cyan: 1 }, 0]);
  render(<List />);
  // The words have their room back at once, and the hand still goes.
  expect([host.querySelectorAll('.nk-tr--waits').length, now().hand]).toEqual([0, 1]);
  pass(1000);
  expect(now()).toEqual({ hand: null, yellow: null, cyan: 2 });
  lessMotion(true);
  render(<List tasks={[{ ...first, waits: true }, ...others]} />);
  expect([now(), waiting.size]).toEqual([{ hand: 1, yellow: 1, cyan: 1 }, 0]);
});

test('the line of the project is there from three tasks on, and it says how many there are of each', () => {
  lessMotion(true);
  const { render, range } = mount(<List tasks={TASKS.slice(0, 2)} />);
  expect(range()).toBeUndefined();
  render(<List tasks={TASKS.slice(0, 2)} more={{ done: 240 }} />);
  expect(range()).toBe('240 done, 1 in progress, 1 in review');
  render(<List />);
  expect(range()).toBe('1 in progress, 1 in review, 1 to do, 1 in the backlog');
  render(<List tasks={TASKS.map((task) => ({ ...task, state: 'cancelled' }))} />);
  expect(range()).toBeUndefined();
});

test('a row is a button, or a link when it has an address, and without anything to call it is only there to read', () => {
  const opened: string[] = [];
  const onOpen = (id: string): void => void opened.push(id);
  const { render, row } = mount(<NockerlTaskRow task={TASKS[0]!} />);
  expect([row().tagName, row().hasAttribute('tabindex')]).toEqual(['DIV', false]);
  render(<NockerlTaskRow task={TASKS[0]!} onOpen={onOpen} />);
  expect(row().tagName).toBe('BUTTON');
  act(() => row().click());
  render(<NockerlTaskRow task={{ ...TASKS[0]!, href: '/tasks/a' }} onOpen={onOpen} />);
  expect([row().tagName, row().getAttribute('href')]).toEqual(['A', '/tasks/a']);
  const click = (init: MouseEventInit): boolean => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init });
    act(() => void row().dispatchEvent(event));
    return event.defaultPrevented;
  };
  // A plain click is for the app, and one with a key or with the wheel is for the browser, which opens a new tab.
  expect([click({}), click({ metaKey: true }), click({ ctrlKey: true }), click({ shiftKey: true }), click({ button: 1 })]).toEqual([true, false, false, false, false]);
  expect(opened).toEqual(['a', 'a']);
});

const at = (type: string, more: Record<string, unknown> = {}): Event => Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 30, clientY: 40, detail: 1 }), more);
function hold() {
  jest.useFakeTimers();
  const calls: [string, Omit<NockerlHoldPlace, 'element'>, boolean][] = [];
  const opened: string[] = [];
  const { row } = mount(<List onOpen={(id) => void opened.push(id)} onHold={(id, { element, ...place }) => void calls.push([id, place, element === row()])} />);
  const send = (type: string, more?: Record<string, unknown>): boolean => {
    const event = at(type, more);
    act(() => void row().dispatchEvent(event));
    return event.defaultPrevented;
  };
  return { calls, opened, send, wait: (ms: number) => act(() => void jest.advanceTimersByTime(ms)), row };
}

test('a long press asks what one can do with a task, and whoever lets go has not opened it', () => {
  const { calls, opened, send, wait } = hold();
  send('pointerdown', { pointerType: 'touch', isPrimary: true });
  wait(499);
  expect(calls).toEqual([]);
  wait(1);
  expect(calls).toEqual([['a', { x: 30, y: 40, byKey: false }, true]]);
  // A phone says the same once more by itself, and its own menu stays closed.
  expect([send('contextmenu'), calls.length]).toEqual([true, 1]);
  send('pointerup');
  send('click');
  expect(opened).toEqual([]);
  send('pointerdown', { pointerType: 'touch', isPrimary: true });
  wait(120);
  send('pointerup');
  send('click');
  wait(1000);
  expect([opened, calls.length]).toEqual([['a'], 1]);
});

test('a finger that scrolls is no long press, and a mouse that stands still is none either', () => {
  const { calls, send, wait } = hold();
  send('pointerdown', { pointerType: 'touch', isPrimary: true });
  send('pointermove', { clientX: 30, clientY: 47 });
  wait(200);
  send('pointermove', { clientX: 30, clientY: 49 });
  wait(1000);
  send('pointerdown', { pointerType: 'touch', isPrimary: true });
  send('pointercancel');
  wait(1000);
  send('pointerdown', { pointerType: 'mouse', isPrimary: true });
  wait(1000);
  expect(calls).toEqual([]);
});

test('the right button of the mouse and the menu key ask the same, and each says where the menu belongs', () => {
  const { calls, opened, send, row } = hold();
  row().getBoundingClientRect = () => ({ left: 5, bottom: 90 }) as DOMRect;
  send('pointerdown', { pointerType: 'mouse', isPrimary: true, button: 2 });
  expect(send('contextmenu', { button: 2 })).toBe(true);
  act(() => void row().dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true })));
  send('contextmenu', { clientX: 0, clientY: 0 });
  expect(calls).toEqual([
    ['a', { x: 30, y: 40, byKey: false }, true],
    ['a', { x: 5, y: 90, byKey: true }, true],
  ]);
  // Enter is a click without a pointer, and it opens the task as before.
  send('click', { detail: 0 });
  expect(opened).toEqual(['a']);
});

test('without anything to hold, the browser keeps its own menu', () => {
  const { row } = mount(<List onOpen={() => {}} />);
  const event = at('contextmenu');
  act(() => void row().dispatchEvent(event));
  expect(event.defaultPrevented).toBe(false);
});

test('a task that is gone folds up where it stood, a new one unfolds, and one that comes back in between turns around', () => {
  const [a, b, c, d] = TASKS as [NockerlTask, NockerlTask, NockerlTask, NockerlTask];
  const { host, render } = mount(<List tasks={[a, b, c]} />);
  render(<List tasks={[a, d, c]} />);
  expect(names(host)).toEqual(['The new trail map', 'A bell for the door goes', 'A bench at the lake', 'Order wood']);
  const high = (i: number): number => parseFloat(host.querySelectorAll<HTMLElement>('.nk-tl__row')[i]!.querySelector<HTMLElement>(':scope > div')!.style.height);
  expect([high(1), high(2)]).toEqual([58, 0]);
  pass(64);
  const [goes, comes] = [high(1), high(2)];
  expect([goes < 50, goes > 5, comes > 5, comes < 50]).toEqual([true, true, true, true]);
  render(<List tasks={[a, b, d, c]} />);
  expect([names(host), Math.abs(high(1) - goes) < 1]).toEqual([['The new trail map', 'A bell for the door', 'A bench at the lake', 'Order wood'], true]);
  pass(1000);
  render(<List tasks={[c]} />);
  pass(1000);
  expect(names(host)).toEqual(['Order wood']);
  expect(waiting.size).toBe(0);
});

test('whoever wants less motion sees the new list at once', () => {
  lessMotion(true);
  const { host, render, range } = mount(<List />);
  render(<List tasks={[TASKS[2]!, { ...TASKS[0]!, state: 'done' }, { id: 'e', name: 'New ropes', state: 'todo' }]} />);
  expect([names(host), range(), waiting.size]).toEqual([['Order wood', 'The new trail map', 'New ropes'], '1 done, 2 to do', 0]);
  expect(host.querySelectorAll<SVGElement>('.nk-tr .nk-ts')[1]!.querySelectorAll('.nk-ts__light, .nk-ts__shade').length).toBe(2);
});

const EPIC: NockerlTask = {
  id: 'e', name: 'A new roof', state: 'inProgress', number: '#50', more: { done: 2 },
  tasks: [{ id: 'e1', name: 'Order the shingles', state: 'inReview' }, { id: 'e2', name: 'Which color?', state: 'todo', waits: true }, { id: 'e3', name: 'Take the old one down', state: 'done' }],
};
const Epics = (props: Partial<NockerlTaskListProps>) => <List tasks={[TASKS[0]!, EPIC, TASKS[2]!]} {...props} />;

test('an arrow shows and hides the tasks below another one, and a tap on the row opens the task itself', () => {
  const [opened, unfolded]: [string[], string[][]] = [[], []];
  const { host, render } = mount(<Epics onOpen={(id) => void opened.push(id)} onUnfoldedChange={(ids) => void unfolded.push(ids)} />);
  const arrow = (): HTMLElement => host.querySelector<HTMLElement>('.nk-tl__arrow')!;
  const said = () => [arrow().getAttribute('aria-label'), arrow().getAttribute('aria-expanded'), arrow().hasAttribute('aria-controls')];
  // Closed at first, and three of the five are done.
  expect([names(host), host.querySelectorAll('.nk-tl__arrow').length, said()]).toEqual([['The new trail map', 'A new roof', 'Order wood'], 1, ['Tasks of A new roof, 2 open, 1 waits for you', 'false', false]]);
  expect(host.querySelectorAll('.nk-tr')[1]!.textContent).toBe('A new roof, in progress, waits for you, 3 of 5 done, #50');
  act(() => arrow().click());
  pass(1000);
  const below = host.querySelector(`#${CSS.escape(arrow().getAttribute('aria-controls')!)} ul`)!;
  expect([below.getAttribute('aria-label'), below.closest('li')!.querySelector('.nk-tr__name')!.textContent, names(below)]).toEqual(['Tasks of A new roof', 'A new roof', ['Order the shingles', 'Which color?', 'Take the old one down']]);
  // Now one sees who waits, so the row above has no hand any more.
  expect([...host.querySelectorAll('.nk-tr--waits .nk-tr__name')].map((one) => one.textContent)).toEqual(['Which color?']);
  for (const i of [1, 3]) act(() => host.querySelectorAll<HTMLElement>('.nk-tr')[i]!.click());
  expect(opened).toEqual(['e', 'e2']);
  // The app asks its server, and has all of them anew.
  render(<Epics open="e2" onOpen={() => {}} onUnfoldedChange={(ids) => void unfolded.push(ids)} tasks={structuredClone([TASKS[0]!, EPIC, TASKS[2]!])} />);
  expect([names(below).length, host.querySelector('[aria-current] .nk-tr__name')!.textContent]).toEqual([3, 'Which color?']);
  act(() => arrow().click());
  expect(below.closest('[inert]') !== null).toBe(true);
  pass(1000);
  expect([names(host).length, said()[1], unfolded, waiting.size]).toEqual([3, 'false', [['e'], []], 0]);
});

test('what an app has kept is unfolded from the beginning, and a task that loses the last one below it is a row like any other', () => {
  const { host, render, range } = mount(<Epics firstUnfolded={['e', 'gone']} />);
  expect([names(host).length, waiting.size]).toEqual([6, 0]);
  // The line of the project counts every one of them.
  expect(range()).toBe('1 done, 2 in progress, 1 in review, 2 to do, 1 waits for you');
  const row = host.querySelectorAll('.nk-tr')[1];
  render(<Epics firstUnfolded={['e', 'gone']} tasks={[TASKS[0]!, { ...EPIC, tasks: [], more: { done: 5 } }, TASKS[2]!]} />);
  pass(2000);
  expect([names(host).length, host.querySelectorAll('.nk-tl__arrow, .nk-tl__below').length, host.querySelectorAll('.nk-tr')[1] === row, row!.textContent]).toEqual([3, 0, true, 'A new roof, in progress, 5 of 5 done, #50']);
});

test('only a task with tasks below it has the two short lines under its sign', () => {
  // Two lines of the sign, the one farther up first, and a row without any has none of them.
  const below = (host: Element): number[] => [...host.querySelectorAll('.nk-tr')].map((row) => row.querySelectorAll('.nk-ts__below').length);
  const without = { ...EPIC, tasks: undefined, more: undefined };
  // The last open one below it is done, and the list leaves its row away. What is left is `more`, and the lines stay.
  const onlyMore = { ...EPIC, tasks: [], more: { done: 5 } };
  const { host, render } = mount(<List tasks={[TASKS[0]!, without, TASKS[2]!]} />);
  expect(below(host)).toEqual([0, 0, 0]);
  // It gets its first one below it, and the two lines grow out of the middle.
  render(<List tasks={[TASKS[0]!, EPIC, TASKS[2]!]} />);
  expect(below(host)).toEqual([0, 0, 0]);
  pass(1000);
  expect(below(host)).toEqual([0, 2, 0]);
  // And they stay below it when only `more` counts the tasks.
  render(<List tasks={[TASKS[0]!, onlyMore, TASKS[2]!]} />);
  pass(1000);
  expect(below(host)).toEqual([0, 2, 0]);
  // A row alone has them, too.
  const alone = mount(<NockerlTaskRow task={onlyMore} />);
  expect(below(alone.host)).toEqual([2]);
});

test('the line of a sign moves from where it is, and at the end it stands as if it had always been so', () => {
  const sign = (state: NockerlTask['state']) => <NockerlTaskSign state={state} />;
  const { host, render } = mount(sign('todo'));
  const line = (): string => host.querySelector('path')!.getAttribute('d')!;
  const top = (): number => Math.min(...[...line().matchAll(/ ([\d.]+)/g)].map(([, y]) => Number(y)));
  render(sign('inReview'));
  expect(top()).toBe(24);
  pass(80);
  const halfway = top();
  expect([halfway < 23, halfway > 5]).toEqual([true, true]);
  render(sign('todo'));
  expect(top()).toBe(halfway);
  pass(2000);
  expect([line(), waiting.size]).toEqual(['M1 24L35 24', 0]);
  render(sign('done'));
  pass(2000);
  expect(host.querySelector('svg')!.innerHTML).toBe(new DOMParser().parseFromString(renderToStaticMarkup(sign('done')), 'text/html').querySelector('svg')!.innerHTML);
});

test('on the line of the project, whatever is done becomes a mountain, and the others make room for it', () => {
  const { host, render } = mount(<NockerlTaskRange tasks={TASKS} />);
  const now = () => ({ mountains: host.querySelectorAll('.nk-trg__light').length, peaks: (/^M0 58(.*)H/.exec(host.querySelector('.nk-trg__worked')!.getAttribute('d')!)![1]!.match(/H/g) ?? []).length });
  expect(now()).toEqual({ mountains: 0, peaks: 2 });
  render(<NockerlTaskRange tasks={TASKS.map((task) => (task.id === 'b' ? { ...task, state: 'done' } : task))} />);
  pass(48);
  expect(now()).toEqual({ mountains: 1, peaks: 2 });
  pass(2000);
  expect([now(), waiting.size]).toEqual([{ mountains: 1, peaks: 1 }, 0]);
});
