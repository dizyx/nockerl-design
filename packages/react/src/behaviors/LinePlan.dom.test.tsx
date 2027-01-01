// The plan of a session on the line of the message box: counting, signs, screen reader text, opening and closing,
// interaction with questions, notices and running jobs, step changes, and stability under re-renders.
// What only a real browser knows is in pictures/plan.browser.ts.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { ANNOUNCEMENTS } from '../announce.js';
import {
  NockerlButton,
  NockerlChatInput,
  type NockerlChatInputProps,
  type NockerlPlan,
  type NockerlQuestion,
  type NockerlRunning,
  type NockerlTodoItem,
} from '../index.js';
import { planSummaryOf, sameSteps } from './LinePlan.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;

let waiting: FrameRequestCallback[] = [];
let now = 0;
const { requestAnimationFrame: request, cancelAnimationFrame: cancel, matchMedia } = window;
const pass = (ms: number): void => {
  for (let left = ms; left > 0; left -= 16) {
    act(() => {
      now += 16;
      for (const run of waiting.splice(0)) run(now);
    });
  }
};
const lessMotion = (wanted: boolean): void => void (window.matchMedia = (() => ({ matches: wanted })) as unknown as typeof matchMedia);

beforeEach(() => {
  waiting = [];
  globalThis.requestAnimationFrame = (run) => waiting.push(run);
  globalThis.cancelAnimationFrame = () => void (waiting = []);
  lessMotion(true);
});
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  Object.assign(globalThis, { requestAnimationFrame: request, cancelAnimationFrame: cancel });
  window.matchMedia = matchMedia;
});

const NOTHING = { value: '', onValueChange: () => {}, onSend: () => {}, onMic: () => {} };
const FIVE: NockerlTodoItem[] = [
  { id: 'measure', label: 'Measure the bed at the wall', state: 'done' },
  { id: 'width', label: 'Look up how wide a rose gets', state: 'done' },
  { id: 'count', label: 'Find out how many fit', state: 'running' },
  { id: 'draw', label: 'Draw the three rows', state: 'pending' },
  { id: 'order', label: 'Write the order', state: 'pending' },
];
const RUNNING: NockerlRunning = { line: '2 running', jobs: [{ id: 'a', line: 'Check soil moisture' }] };
const QUESTION = (more: Partial<NockerlQuestion> = {}): NockerlQuestion => ({
  id: 'q1',
  line: '1 question',
  title: 'Run this command?',
  actions: <NockerlButton text="Allow" />,
  ...more,
});

type Props = Partial<NockerlChatInputProps>;
function mountBox(first: Props) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (props: Props): void => act(() => root!.render(<NockerlChatInput {...NOTHING} {...props} />));
  render(first);
  const tag = (id = 'plan'): HTMLButtonElement | null => host.querySelector<HTMLButtonElement>(`.nk-ci-tag[data-tag=${id}]`);
  return {
    host,
    render,
    tag,
    click: (id = 'plan') => act(() => tag(id)!.click()),
    field: () => host.querySelector('textarea')!,
    tags: () => [...host.querySelectorAll('.nk-ci-tag')].map((one) => `${one.getAttribute('data-tag')}:${one.textContent}${one.hasAttribute('inert') ? ' goes' : ''}`),
    list: () => host.querySelector<HTMLUListElement>('.nk-ci-line__content[data-content="plan"]'),
    rows: () =>
      [...host.querySelectorAll('.nk-ci-line__content[data-content="plan"] .nk-ci-line__item')].map(
        (one) => `${one.querySelector('.nk-job__line')!.textContent}${one.hasAttribute('inert') ? ' goes' : ''}`,
      ),
  };
}
const press = (at: EventTarget, key: string): void => act(() => void at.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));

test('without plan or with an empty plan the rendered box is identical to today', () => {
  const without = renderToStaticMarkup(<NockerlChatInput {...NOTHING} />);
  expect(without).toBe(renderToStaticMarkup(<NockerlChatInput {...NOTHING} plan={{ items: [] }} />));
  expect(without.split('</style>').at(-1)!.includes('nk-ci-tag')).toBe(false);
});

test.each<[string, NockerlTodoItem[], string, string, string, boolean]>([
  ['a step runs', FIVE, '3 of 5', 'Plan, step 3 of 5: Find out how many fit', 'nk-ts--inProgress', false],
  [
    'a step is blocked and none runs',
    [
      { id: '1', label: 'Check the valve', state: 'done' },
      { id: '2', label: 'Water the herbs', state: 'blocked', detail: 'Needs frost check' },
      { id: '3', label: 'Close the roof', state: 'pending' },
    ],
    '2 of 3',
    'Plan, step 2 of 3, blocked: Water the herbs',
    'nk-ts--inProgress',
    true,
  ],
  [
    'a step runs while another is blocked',
    [
      { id: '1', label: 'Check the valve', state: 'blocked' },
      { id: '2', label: 'Water the herbs', state: 'running' },
    ],
    '2 of 2',
    'Plan, step 2 of 2: Water the herbs',
    'nk-ts--inProgress',
    false,
  ],
  [
    'none runs and the session waits',
    FIVE.map((step) => (step.state === 'running' ? { ...step, state: 'pending' as const } : step)),
    '2 of 5',
    'Plan, 2 of 5 done',
    'nk-ts--todo',
    false,
  ],
  [
    'everything is done',
    FIVE.map((step) => ({ ...step, state: 'done' as const })),
    '5 of 5',
    'Plan, 5 of 5 done',
    'nk-ts--done',
    false,
  ],
])('tag words, sign, and spoken label when %s', (_name, items, words, said, signClass, waits) => {
  const { tag } = mountBox({ plan: { items } });
  const el = tag()!;
  const svg = el.querySelector('.nk-ts')!;
  expect([el.textContent, el.getAttribute('aria-label'), el.getAttribute('aria-expanded')]).toEqual([words, said, 'false']);
  expect([svg.classList.contains(signClass), svg.classList.contains('nk-ts--waits')]).toEqual([true, waits]);
});

test('invisible characters in a step label are spoken safely on the tag and in the row', () => {
  const items: NockerlTodoItem[] = [{ id: 'a', label: 'Check\u{202E}bed', state: 'running' }];
  const { click, host, tag } = mountBox({ plan: { items } });
  expect(tag()!.getAttribute('aria-label')).toBe('Plan, step 1 of 1: Check invisible character U+202E bed');
  click();
  expect(host.querySelector('.nk-job__said')!.textContent).toBe('In progress: Check invisible character U+202E bed');
});

test('order on the line: question, plan, running (or notice in its place), and Stop at the end', () => {
  const { host, render, tags } = mountBox({ question: QUESTION({ expanded: false }), plan: { items: FIVE }, running: RUNNING, onStop: () => {}, onAttach: () => {} });
  expect(tags()).toEqual(['question:1 question', 'plan:3 of 5', 'running:2 running', 'stop:Stop']);
  expect([...host.querySelectorAll('button, textarea')].map((one) => one.getAttribute('aria-label'))).toEqual([
    '1 question: Run this command?',
    'Plan, step 3 of 5: Find out how many fit',
    '2 running',
    'Attach',
    'Message',
    'Voice input',
    'Stop the reply',
  ]);
  // A notice replaces running and leaves plan in place.
  render({ question: QUESTION({ expanded: false }), plan: { items: FIVE }, running: RUNNING, notice: { line: 'No connection' }, onStop: () => {} });
  expect(tags()).toEqual(['question:1 question', 'plan:3 of 5', 'notice:No connection', 'stop:Stop']);
});

test('click opens and closes the list, rows use the shared row without a button, and screen reader labels match', () => {
  const items: NockerlTodoItem[] = [
    ...FIVE.slice(0, 3),
    { id: 'draw', label: 'Draw the three rows', state: 'pending' },
    { id: 'order', label: 'Write the order', state: 'blocked', detail: 'Waiting for nursery prices' },
  ];
  const { click, host, list, rows, tag } = mountBox({ plan: { items } });
  expect(list() === null).toBe(true);
  click();
  expect([list()!.getAttribute('role'), list()!.getAttribute('aria-label'), tag()!.getAttribute('aria-expanded'), tag()!.getAttribute('aria-controls')]).toEqual([
    'list',
    'Plan',
    'true',
    list()!.id,
  ]);
  expect(rows()).toEqual([
    'Measure the bed at the wall',
    'Look up how wide a rose gets',
    'Find out how many fit',
    'Draw the three rows',
    'Write the order',
  ]);
  // Rows are not buttons, signs are bare NockerlTaskSigns, done and pending are muted, running and blocked keep full ink.
  expect(host.querySelectorAll('.nk-ci-line__content[data-content="plan"] .nk-job__all').length).toBe(0);
  expect(host.querySelectorAll('.nk-ci-line__content[data-content="plan"] .nk-job__sign--bare .nk-ts').length).toBe(5);
  expect([...host.querySelectorAll('.nk-ci-line__content[data-content="plan"] .nk-job')].map((row) => row.classList.contains('nk-job--muted'))).toEqual([
    true,
    true,
    false,
    true,
    false,
  ]);
  expect([...host.querySelectorAll('.nk-ci-line__content[data-content="plan"] .nk-job__said')].map((one) => one.textContent)).toEqual([
    'Done: Measure the bed at the wall',
    'Done: Look up how wide a rose gets',
    'In progress: Find out how many fit',
    'Pending: Draw the three rows',
    'Blocked: Write the order, Waiting for nursery prices',
  ]);
  expect(host.querySelector('.nk-job__detail')!.textContent).toBe('Waiting for nursery prices');
  click();
  expect([list() === null, tag()!.getAttribute('aria-expanded')]).toEqual([true, 'false']);
});

test('a step finishing is not announced to screen readers', () => {
  const { render } = mountBox({ plan: { items: FIVE, expanded: true } });
  render({
    plan: {
      items: FIVE.map((step, i) => (i === 2 ? { ...step, state: 'done' as const } : i === 3 ? { ...step, state: 'running' as const } : step)),
      expanded: true,
    },
  });
  expect(document.getElementById(ANNOUNCEMENTS)?.children.length ?? 0).toBe(0);
});

test('caller can control expanded, and focus stays in the field on mousedown', () => {
  const asked: boolean[] = [];
  const plan: NockerlPlan = { items: FIVE, onExpandedChange: (open) => void asked.push(open) };
  const { click, list, render, tag } = mountBox({ plan: { ...plan, expanded: false } });
  const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  tag()!.dispatchEvent(down);
  expect(down.defaultPrevented).toBe(true);
  click();
  expect([asked, list() === null]).toEqual([[true], true]);
  render({ plan: { ...plan, expanded: true } });
  expect(list() !== null).toBe(true);
  click();
  expect([asked, list() !== null]).toEqual([[true, false], true]);
});

test('Escape closes an open plan, unless closesOnEscape is false', () => {
  const { click, field, list, render } = mountBox({ plan: { items: FIVE } });
  click();
  expect(list() !== null).toBe(true);
  press(field(), 'Escape');
  expect(list() === null).toBe(true);
  click();
  press(document.body, 'Escape');
  expect(list() === null).toBe(true);
  render({ plan: { items: FIVE }, closesOnEscape: false });
  click();
  press(field(), 'Escape');
  expect(list() !== null).toBe(true);
});

test('a question coming while the plan is open takes over, and answering closes the box', () => {
  const heard: string[] = [];
  const listen = (name: string) => (open: boolean) => void heard.push(`${name} ${open ? 'opens' : 'closes'}`);
  const plan: NockerlPlan = { items: FIVE, onExpandedChange: listen('plan') };
  const running: NockerlRunning = { ...RUNNING, onExpandedChange: listen('running') };
  const { click, host, list, render, tag } = mountBox({ plan, running });
  click('plan');
  expect([list() !== null, heard]).toEqual([true, ['plan opens']]);
  // Switching to running closes plan and opens running.
  click('running');
  expect([list() === null, host.querySelector('[data-content="running"]') !== null, heard]).toEqual([true, true, ['plan opens', 'running opens', 'plan closes']]);
  // Back to plan, then a question arrives.
  click('plan');
  heard.length = 0;
  render({ plan, running, question: QUESTION({ onExpandedChange: listen('question') }) });
  expect([list() === null, host.querySelector('.nk-ci-ask') !== null, tag('plan') !== null, tag('plan')!.getAttribute('aria-expanded'), heard]).toEqual([
    true,
    true,
    true,
    'false',
    ['question opens', 'plan closes'],
  ]);
  // Answering the question closes the box and leaves the plan closed.
  render({ plan, running });
  expect([list() === null, host.querySelector('.nk-ci-ask') === null, tag('plan') !== null]).toEqual([true, true, true]);
});

test('when the plan goes while open, the box closes first, the tag goes after it, and the app hears false once', () => {
  lessMotion(false);
  const asked: boolean[] = [];
  const plan: NockerlPlan = { items: FIVE, onExpandedChange: (open) => void asked.push(open) };
  const { click, host, list, render, tag } = mountBox({ plan });
  click();
  pass(1000);
  expect([asked, list() !== null]).toEqual([[true], true]);
  // App removes plan together with its callback.
  render({});
  expect([asked, tag()!.textContent, tag()!.hasAttribute('inert'), list()!.hasAttribute('inert')]).toEqual([[true, false], '3 of 5', true, true]);
  pass(48);
  expect(parseFloat(tag()!.style.height)).toBe(22);
  pass(1400);
  expect([tag() === null, list() === null, host.querySelectorAll('.nk-ci-line__draw').length, waiting.length]).toEqual([true, true, 0, 0]);
  // A later plan does not reopen by itself.
  render({ plan });
  pass(1000);
  expect([tag()!.textContent, list() === null, asked]).toEqual(['3 of 5', true, [true, false]]);
});

test('plan going away behind an open question leaves the question open and notifies once', () => {
  const asked: boolean[] = [];
  const plan: NockerlPlan = { items: FIVE, expanded: true, onExpandedChange: (open) => void asked.push(open) };
  const { host, render } = mountBox({ plan, question: QUESTION() });
  expect(host.querySelector('.nk-ci-ask') !== null).toBe(true);
  render({ plan: { ...plan, items: [] }, question: QUESTION() });
  render({ plan: { ...plan, items: [] }, question: QUESTION() });
  expect([host.querySelector('.nk-ci-ask') !== null, asked.at(-1)]).toEqual([true, false]);
});

test('a step coming or going opens and closes its place, and a returning step stays', () => {
  lessMotion(false);
  const { render, rows } = mountBox({ plan: { items: FIVE, expanded: true } });
  render({ plan: { items: FIVE.filter(({ id }) => id !== 'draw'), expanded: true } });
  expect(rows()).toEqual([
    'Measure the bed at the wall',
    'Look up how wide a rose gets',
    'Find out how many fit',
    'Draw the three rows goes',
    'Write the order',
  ]);
  pass(48);
  render({ plan: { items: FIVE, expanded: true } });
  pass(1000);
  expect(rows()).toEqual(FIVE.map((s) => s.label));
});

test('the tag counts on while the box is mid-opening without resetting', () => {
  lessMotion(false);
  const { click, list, render, tag } = mountBox({ plan: { items: FIVE } });
  click();
  pass(48);
  expect(waiting.length).toBeGreaterThan(0);
  const next = FIVE.map((step, i) => (i === 2 ? { ...step, state: 'done' as const } : i === 3 ? { ...step, state: 'running' as const } : step));
  render({ plan: { items: next } });
  expect([tag()!.textContent, list() !== null]).toEqual(['4 of 5', true]);
  pass(1200);
  expect([tag()!.textContent, list() !== null, waiting.length]).toEqual(['4 of 5', true, 0]);
});

test('whoever is writing keeps focus in the same field as the plan appears, changes, and disappears', () => {
  const { field, render } = mountBox({});
  const first = field();
  first.focus();
  for (const props of [
    { plan: { items: FIVE } },
    { plan: { items: FIVE, expanded: true } },
    { plan: { items: FIVE.map((s) => ({ ...s, state: 'done' as const })), expanded: true } },
    {},
  ]) {
    render(props);
    expect([field() === first, document.activeElement === first]).toEqual([true, true]);
  }
});

test('same steps with fresh references draw nothing anew and measure nothing without a reason', () => {
  lessMotion(false);
  const clone = (): NockerlTodoItem[] => FIVE.map((step) => ({ ...step }));
  const { list, render } = mountBox({ plan: { items: clone(), expanded: true }, value: 'Hello' });
  pass(1000);
  expect(waiting.length).toBe(0);
  const firstRow = list()!.querySelector('.nk-job')!;
  let measured = 0;
  const origStyle = window.getComputedStyle;
  window.getComputedStyle = ((...args: Parameters<typeof getComputedStyle>) => {
    measured++;
    return origStyle.apply(window, args);
  }) as typeof getComputedStyle;
  try {
    render({ plan: { items: clone(), expanded: true }, value: 'Hello world' });
  } finally {
    window.getComputedStyle = origStyle;
  }
  expect([waiting.length, measured, list()!.querySelector('.nk-job') === firstRow, sameSteps(FIVE, clone())]).toEqual([0, 0, true, true]);
});

test('steps without ids use their labels as keys, even when two share a label', () => {
  const items: NockerlTodoItem[] = [
    { label: 'Water the bed', state: 'done' },
    { label: 'Water the bed', state: 'running' },
  ];
  const { rows } = mountBox({ plan: { items, expanded: true } });
  expect(rows()).toEqual(['Water the bed', 'Water the bed']);
  expect(planSummaryOf(items).words).toBe('2 of 2');
});

test('updating onExpandedChange with identical steps still invokes the latest callback', () => {
  const calls: string[] = [];
  const { click, render } = mountBox({ plan: { items: FIVE, onExpandedChange: (open) => void calls.push(`first:${open}`) } });
  render({ plan: { items: FIVE.map((step) => ({ ...step })), onExpandedChange: (open) => void calls.push(`second:${open}`) } });
  click('plan');
  expect(calls).toEqual(['second:true']);
});

test('tag peak counts the running or blocked step itself, and row peak is always 0.62 high', () => {
  const blocked: NockerlTodoItem[] = [
    { id: '1', label: 'Check the valve', state: 'done' },
    { id: '2', label: 'Water the herbs', state: 'blocked' },
    { id: '3', label: 'Close the roof', state: 'pending' },
  ];
  expect(planSummaryOf(FIVE).steps).toEqual({ done: 3, of: 5 });
  expect(planSummaryOf(blocked).steps).toEqual({ done: 2, of: 3 });
  // Step 1 of 5 running: tag peak is at 1/5 (rise 0.34 -> tip y = 17.2), while the running row stays at 0.62 (tip y = 11.6).
  const firstRuns: NockerlTodoItem[] = FIVE.map((step, i) => ({ ...step, state: i === 0 ? 'running' : 'pending' }));
  const { host, render, tag } = mountBox({ plan: { items: FIVE, expanded: true } });
  const tipOf = (svg: Element): number => {
    const d = svg.querySelector('path:not([class])')?.getAttribute('d') ?? '';
    const ys = [...d.matchAll(/L[\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
    return ys.length ? Math.min(...ys) : 24;
  };
  expect([tipOf(tag()!.querySelector('.nk-ts')!), tipOf(host.querySelectorAll('[data-content="plan"] .nk-ts')[2]!)]).toEqual([11.6, 11.6]);
  render({ plan: { items: firstRuns, expanded: true } });
  expect([tipOf(tag()!.querySelector('.nk-ts')!), tipOf(host.querySelectorAll('[data-content="plan"] .nk-ts')[0]!)]).toEqual([17.2, 11.6]);
});
