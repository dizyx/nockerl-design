// The tasks of all projects: what a screen reader hears, what is open at the beginning, which tasks have a row, and what is drawn again when one of them
// changes. Where everything stands and moves is in pictures/all-tasks.browser.ts.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlTaskProjects, type NockerlTask, type NockerlTaskProject, type NockerlTaskProjectsProps } from '../index.js';
import { NavFrameContext } from '../navFrame.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
const { matchMedia } = window;
let root: Root | undefined;
beforeEach(() => void (window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia));
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  window.matchMedia = matchMedia;
});

const tasksOf = (count: number, more: Partial<NockerlTask> = {}): NockerlTask[] => Array.from({ length: count }, (_, i) => ({ id: `t${i + 1}`, name: `Task ${i + 1}`, state: 'inProgress', ...more }));
const GREENHOUSE: NockerlTaskProject = { id: 'greenhouse', name: 'Greenhouse', tasks: tasksOf(9), more: { done: 240, todo: 4 } };
const POND: NockerlTaskProject = {
  id: 'pond',
  name: 'Pond',
  tasks: [
    { id: 'p1', name: 'Mend the pump', state: 'inProgress', waits: true },
    { id: 'p2', name: 'New fish', state: 'todo', waits: true },
    { id: 'p3', name: 'A net for the leaves', state: 'done' },
    { id: 'p4', name: 'A bridge', state: 'cancelled' },
  ],
};
const KITCHEN: NockerlTaskProject = { id: 'kitchen', name: 'Kitchen', tasks: tasksOf(2, { waits: true }), more: { backlog: 1 } };
const OVER: NockerlTaskProject = { id: 'roof', name: 'Roof', tasks: tasksOf(3, { state: 'done' }), more: { done: 12, cancelled: 2 } };

function mount(props: Partial<NockerlTaskProjectsProps> = {}, around: (all: React.ReactElement) => React.ReactElement = (all) => all) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (next: Partial<NockerlTaskProjectsProps> = {}): void => act(() => root!.render(around(<NockerlTaskProjects label="The tasks of all projects" projects={[GREENHOUSE, POND, KITCHEN, OVER]} {...props} {...next} />)));
  render();
  const all = (selector: string): HTMLElement[] => [...host.querySelectorAll<HTMLElement>(selector)];
  const heads = (): HTMLElement[] => all('.nk-tp__button');
  return {
    render, all, heads,
    press: (i: number): void => act(() => heads()[i]!.click()),
    open: (): (string | null)[] => all('.nk-tp__button[aria-expanded=true] .nk-tp__name').map((one) => one.textContent),
    rows: (): (string | null)[] => all('.nk-tr__name').map((one) => one.textContent),
    words: (selector: string): (string | null)[] => all(selector).map((one) => one.textContent),
  };
}

test('a screen reader hears of each project how many are open and how many wait, and its tasks are a list with its name', () => {
  const { all, heads } = mount();
  expect(heads().map((one) => [one.getAttribute('aria-label'), one.getAttribute('aria-expanded')])).toEqual([
    ['Greenhouse, 13 open', 'false'],
    ['Pond, 2 open, 2 wait for you', 'true'],
    ['Kitchen, 3 open, 2 wait for you', 'false'],
  ]);
  expect(all('ul').map((one) => one.getAttribute('aria-label'))).toEqual(['The tasks of all projects', 'Pond']);
  // The mountains say the same once more, so they are only there to see.
  expect(all('.nk-trg').map((one) => one.getAttribute('aria-hidden'))).toEqual(['true', 'true', 'true']);
  expect(all(`#${CSS.escape(heads()[1]!.getAttribute('aria-controls')!)} .nk-tr`).length).toBe(2);
});

test('what is done or cancelled has no row and does not count, and a project without an open task is not there', () => {
  const { words, rows, render, all } = mount();
  expect([words('.nk-tp__name'), words('.nk-tp__number'), rows()]).toEqual([['Greenhouse', 'Pond', 'Kitchen'], ['13', '2', '3'], ['Mend the pump', 'New fish']]);
  // One more is done. Its row goes, and it counts among the mountains.
  const mountains = (): string | null => all('.nk-trg svg')[1]!.getAttribute('aria-label');
  expect(mountains()).toBe('1 done, 1 in progress, 1 to do, 2 wait for you');
  render({ projects: [GREENHOUSE, { ...POND, tasks: POND.tasks.map((task) => (task.id === 'p1' ? { ...task, state: 'done' } : task)) }, KITCHEN] });
  expect([words('.nk-tp__number'), rows(), mountains()]).toEqual([['13', '1', '3'], ['New fish'], '2 done, 1 to do, 1 waits for you']);
  render({ projects: [GREENHOUSE, OVER] });
  expect(words('.nk-tp__name')).toEqual(['Greenhouse']);
  render({ projects: [{ ...KITCHEN, more: { todo: 1200 } }] });
  expect(words('.nk-tp__number')).toEqual(['1,202']);
});

test('the first project that waits is open at the beginning, and `firstOpen` counts more than that', () => {
  const { open, press } = mount();
  expect(open()).toEqual(['Pond']);
  press(0);
  expect(open()).toEqual(['Greenhouse']);
  press(0);
  expect(open()).toEqual([]);
  act(() => root!.unmount());
  expect(mount({ firstOpen: 'kitchen' }).open()).toEqual(['Kitchen']);
  act(() => root!.unmount());
  expect(mount({ firstOpen: 'somebody else' }).open()).toEqual(['Pond']);
  act(() => root!.unmount());
  expect(mount({ projects: [GREENHOUSE] }).open()).toEqual([]);
});

test('the beginning is when the first projects are there, and after that nothing opens by itself', () => {
  const { open, render, all, press } = mount({ projects: [] });
  expect(all('li').length).toBe(0);
  render({ projects: [GREENHOUSE, KITCHEN] });
  expect(open()).toEqual(['Kitchen']);
  press(1);
  render({ projects: [GREENHOUSE, POND, KITCHEN] });
  expect(open()).toEqual([]);
});

test('the app hears which one is open, and gives it back later', () => {
  const heard: (string | null)[] = [];
  const onOpenChange = (project: string | null): void => void heard.push(project);
  const { press, render } = mount({ projects: [], onOpenChange });
  expect(heard).toEqual([]);
  // The one that waits has opened by itself.
  render({ projects: [GREENHOUSE, POND, KITCHEN] });
  expect(heard).toEqual(['pond']);
  press(0);
  press(0);
  press(1);
  expect(heard).toEqual(['pond', 'greenhouse', null, 'pond']);
  // Its last task is done, so it is not there any more.
  render({ projects: [GREENHOUSE, { ...POND, tasks: [] }, KITCHEN] });
  expect(heard.slice(4)).toEqual([null]);
  act(() => root!.unmount());
  expect(mount({ firstOpen: null, onOpenChange }).open()).toEqual([]);
  expect(heard.slice(5)).toEqual([null]);
});

test('seven tasks stand below a project, and then how many more there are, which leads to all of them', () => {
  const called: string[] = [];
  const { rows, press, words, all, render } = mount({ projects: [GREENHOUSE, POND], onAll: (project) => void called.push(project) });
  expect(words('.nk-tp__all')).toEqual([]);
  press(0);
  expect([rows().length, words('.nk-tp__all'), all('.nk-tp__all')[0]!.getAttribute('aria-label')]).toEqual([7, ['6 more'], '6 more: Greenhouse']);
  act(() => all('.nk-tp__all')[0]!.click());
  expect(called).toEqual(['greenhouse']);
  // Nobody has said where the others are, so only the ones count that are there.
  render({ onAll: undefined });
  expect([words('.nk-tp__all'), words('.nk-more')]).toEqual([[], ['2 more']]);
  act(() => all('.nk-more')[0]!.click());
  expect([rows().length, words('.nk-more'), all('ul').map((one) => one.getAttribute('aria-label'))]).toEqual([9, ['Show less'], ['The tasks of all projects', 'Greenhouse', 'More of Greenhouse']]);
  act(() => all('.nk-more')[0]!.click());
  expect([rows().length, words('.nk-more')]).toEqual([7, ['2 more']]);
});

test('a tap and the right button of the mouse say which task it is, and of which project', () => {
  const called: string[] = [];
  const { all } = mount({ onOpen: (...ids) => void called.push(`opens ${ids.join(' in ')}`), onHold: (task, project, { byKey }) => void called.push(`holds ${task} in ${project}${byKey ? ' by key' : ''}`) });
  const row = all('.nk-tr')[1]!;
  act(() => row.click());
  act(() => void row.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 2 }), { pointerType: 'mouse', isPrimary: true })));
  act(() => void row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 })));
  expect(called).toEqual(['opens p2 in pond', 'holds p2 in pond']);
});

test('its letters are the own ones, or the ones on the line at the side of the app, or some out of its name', () => {
  const projects = [{ ...GREENHOUSE, letters: 'GH' }, POND, KITCHEN, { ...GREENHOUSE, id: 'grapes', name: 'Grapes' }];
  const letters = new Map([['greenhouse', 'Gr'], ['pond', 'Po2'], ['grapes', 'Ga']]);
  const { words } = mount({ projects }, (all) => <NavFrameContext value={{ width: 1280, isAcross: false, hasNames: false, toggleNames: () => {}, letters }}>{all}</NavFrameContext>);
  expect(words('.nk-tp__sign')).toEqual(['GH', 'Po2', 'Ki', 'Ga']);
  act(() => root!.unmount());
  expect(mount({ projects }).words('.nk-tp__sign')).toEqual(['GH', 'Po', 'Ki', 'Gr']);
});

test('with 40 projects and 600 tasks, a change of one of them draws one project again', () => {
  const drawn: string[] = [];
  // An app makes the sign of a project anew each time, and it still is the same one.
  const Sign = ({ of }: { of: string }) => {
    drawn.push(of);
    return <i />;
  };
  const many = (change?: number): NockerlTaskProject[] =>
    Array.from({ length: 40 }, (_, i) => ({ id: `${i}`, name: `Project ${i}`, picture: <Sign of={`${i}`} />, tasks: tasksOf(15).map((task) => (i === change && task.id === 't3' ? { ...task, steps: { done: 1, of: 2 } } : task)), more: { done: i } }));
  const { render } = mount({ projects: many() });
  expect(drawn.length).toBe(40);
  drawn.length = 0;
  render({ projects: many() });
  expect(drawn).toEqual([]);
  render({ projects: many(17) });
  expect(drawn).toEqual(['17']);
});

test('the tasks below another one count, one of them can wait, and nothing that is open gets lost', () => {
  const heard: string[][] = [];
  const below = (id: string, more: Partial<NockerlTask> = {}): NockerlTask => ({ id, name: `Below ${id}`, state: 'todo', ...more });
  const tasks: NockerlTask[] = [
    { id: 'e', name: 'A new roof', state: 'inProgress', tasks: [below('1', { state: 'done' }), below('2', { waits: true }), below('3')] },
    { id: 'o', name: 'Over', state: 'done', tasks: [below('4'), below('5', { state: 'done' })] },
    ...tasksOf(7),
  ];
  const { all, words, rows, open, render } = mount({ projects: [KITCHEN, { id: 'hut', name: 'Hut', tasks }], firstOpen: 'hut', onAll: () => {}, onUnfoldedChange: (ids) => void heard.push(ids) });
  // The epic, two below it, one that has lost its epic, and seven more. Seven rows stand there, and two tasks are left.
  expect([open(), words('.nk-tp__number'), rows().slice(0, 3), rows().length, words('.nk-tp__all')]).toEqual([['Hut'], ['3', '11'], ['A new roof', 'Below 4', 'Task 1'], 7, ['2 more']]);
  expect(all('.nk-tr')[0]!.textContent).toBe('A new roof, in progress, waits for you, 1 of 3 done');
  act(() => all('.nk-tl__arrow')[0]!.click());
  expect([rows().slice(0, 4), heard]).toEqual([['A new roof', 'Below 2', 'Below 3', 'Below 4'], [['e']]]);
  // It is still unfolded when its project is opened again.
  for (const _ of [1, 2]) act(() => all('.nk-tp__button')[1]!.click());
  expect(rows().length).toBe(9);
  render({ firstOpen: 'hut', projects: [{ id: 'hut', name: 'Hut', tasks: structuredClone(tasks) }] });
  expect(rows().length).toBe(9);
});
