// What still runs, in the edge of the message box: what the tag says, what opens and closes the list, and what happens
// when a job comes or goes. How it moves is in peak.test.ts, and what only a browser knows in pictures/running.browser.ts.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlChatInput, type NockerlChatInputProps, type NockerlRunning, type NockerlRunningJob } from '../index.js';
import { lift } from '../layers.js';
import { rowsAfter } from './runningMoment.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;

/** What waits for the next picture of the screen, which comes when a test says so. */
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

const job = (id: string, more: Partial<NockerlRunningJob> = {}): NockerlRunningJob => ({ id, line: `Job ${id}`, time: '4m 12s', ...more });
const NOTHING = { value: '', onValueChange: () => {}, onSend: () => {}, onMic: () => {} };

function mount(first: NockerlRunning) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (running: NockerlRunning): void => act(() => root!.render(<NockerlChatInput {...NOTHING} running={running} />));
  render(first);
  const tag = (): HTMLButtonElement | null => host.querySelector('.nk-run__tag');
  return {
    host,
    render,
    tag,
    says: () => tag()?.getAttribute('aria-label'),
    click: () => act(() => tag()!.click()),
    /** The names of the jobs in the list, and nothing when it is closed. */
    list: () => (host.querySelector('.nk-run__list') ? [...host.querySelectorAll('.nk-run__item')].map((one) => `${one.querySelector('.nk-job__line')!.textContent}${one.hasAttribute('inert') ? ' goes' : ''}`) : null),
    field: () => host.querySelector('textarea')!,
  };
}
const press = (at: EventTarget, key: string): void => act(() => void at.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));

test('without the option it is the same as without a job: the message box of before', () => {
  const without = renderToStaticMarkup(<NockerlChatInput {...NOTHING} />);
  expect(without).toBe(renderToStaticMarkup(<NockerlChatInput {...NOTHING} running={{ jobs: [] }} />));
  // What stands behind the style sheets.
  expect(without.split('</style>').at(-1)!.includes('nk-run__')).toBe(false);
});

test('whoever is writing goes on writing when something comes: a job, a picture or a chip', () => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (more: Partial<NockerlChatInputProps>): void => act(() => root!.render(<NockerlChatInput {...NOTHING} {...more} />));
  render({});
  const field = host.querySelector('textarea')!;
  field.focus();
  for (const more of [{ running: { line: '1 running', jobs: [job('a')] } }, { attachments: [{ src: 'x.png', alt: 'A picture' }] }, { contextAccessory: 'Reply to: the tests' }, {}]) {
    render(more);
    // Another field in its place would look the same, and have no cursor.
    expect([host.querySelector('textarea') === field, document.activeElement === field], Object.keys(more).join()).toEqual([true, true]);
  }
});

test.each<[string, NockerlRunning, string, string]>([
  ['jobs and a timer', { line: '2 running', time: '3:30 PM', jobs: [job('a')] }, '2 running, next at 3:30 PM', '2 running3:30 PM'],
  ['only jobs', { line: '2 running', jobs: [job('a')] }, '2 running', '2 running'],
  ['only a timer', { time: '3:30 PM', jobs: [job('a')] }, 'Next at 3:30 PM', '3:30 PM'],
  ['neither words nor a time', { jobs: [job('a'), job('b')] }, '2 running', '2 running'],
  ['a letter that nobody sees', { line: '2\u{202E}', jobs: [job('a')] }, '2 invisible character U+202E ', '2\u{202E}'],
])('the tag with %s', (_name, running, said, seen) => {
  const { says, tag } = mount(running);
  expect([says(), tag()!.textContent, tag()!.getAttribute('aria-expanded')]).toEqual([said, seen, 'false']);
  // The dot says that something runs. A time alone has none.
  expect(tag()!.querySelectorAll('.nk-run__dot').length).toBe(said.startsWith('Next') ? 0 : 1);
});

test('a click on the tag opens the list, and a second one closes it', () => {
  const { click, list, tag } = mount({ line: '2 running', jobs: [job('a'), job('b')] });
  expect(list()).toBeNull();
  click();
  expect([list(), tag()!.getAttribute('aria-expanded')]).toEqual([['Job a', 'Job b'], 'true']);
  expect(document.getElementById(tag()!.getAttribute('aria-controls')!)!.getAttribute('aria-label')).toBe('What still runs');
  click();
  expect([list(), tag()!.getAttribute('aria-expanded')]).toEqual([null, 'false']);
});

test('the caller can keep track of whether it is open', () => {
  const asked: boolean[] = [];
  const running = { line: '1 running', jobs: [job('a')], onExpandedChange: (open: boolean) => void asked.push(open) };
  const { click, list, render } = mount({ ...running, expanded: false });
  click();
  expect([asked, list()]).toEqual([[true], null]);
  render({ ...running, expanded: true });
  expect(list()).toEqual(['Job a']);
  click();
  expect([asked, list()]).toEqual([[true, false], ['Job a']]);
});

test('whoever writes goes on writing: a click on the tag leaves the focus in the field', () => {
  const { tag } = mount({ line: '1 running', jobs: [job('a')] });
  const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  tag()!.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});

test('Escape closes the list, from the field and when the focus is nowhere, and nobody else hears it', () => {
  const heard: string[] = [];
  const hear = (event: KeyboardEvent): void => void heard.push(event.key);
  document.addEventListener('keydown', hear);
  const { click, field, list } = mount({ line: '1 running', jobs: [job('a')] });
  for (const at of [field(), document.body]) {
    click();
    press(at, 'Enter');
    expect(list()).toEqual(['Job a']);
    press(at, 'Escape');
    expect(list()).toBeNull();
  }
  expect(heard).toEqual(['Enter', 'Enter']);
  // Closed, the key belongs to the app.
  press(field(), 'Escape');
  expect(heard).toEqual(['Enter', 'Enter', 'Escape']);
  document.removeEventListener('keydown', hear);
});

test('Escape does nothing here when it belongs to something else', () => {
  const { click, list } = mount({ line: '1 running', jobs: [job('a')] });
  click();
  const other = document.body.appendChild(document.createElement('input'));
  press(other, 'Escape');
  expect(list()).toEqual(['Job a']);
  // A dialog lies above the page.
  const closed: string[] = [];
  const letGo = lift({ element: document.body.appendChild(document.createElement('div')), close: () => void closed.push('dialog'), isDialog: false });
  press(document.body, 'Escape');
  expect([list(), closed]).toEqual([['Job a'], ['dialog']]);
  letGo();
});

test('a row says what it is, leads somewhere, and can be stopped', () => {
  const done: string[] = [];
  const { host, render } = mount({ line: '1 running', expanded: true, jobs: [job('a', { onOpen: () => done.push('open'), onStop: () => done.push('stop') })] });
  const named = (): (string | null)[] => [...host.querySelectorAll('.nk-run__list button')].map((one) => one.getAttribute('aria-label'));
  expect(named()).toEqual(['Job a, 4 minutes 12 seconds', 'Stop: Job a']);
  for (const one of host.querySelectorAll<HTMLButtonElement>('.nk-run__list button')) act(() => one.click());
  expect(done).toEqual(['open', 'stop']);
  // Stopped, and it has not answered yet.
  render({ line: '1 running', expanded: true, jobs: [job('a', { onStop: () => done.push('again'), stopping: true })] });
  const stop = host.querySelector<HTMLButtonElement>('.nk-run__list button')!;
  act(() => stop.click());
  expect([stop.textContent, stop.disabled, stop.getAttribute('aria-label'), done]).toEqual(['Stopping', true, 'Stopping: Job a', ['open', 'stop']]);
  // A timer has neither, and is only read.
  render({ time: '3:30 PM', expanded: true, jobs: [job('a', { time: 'in 10 min', repeats: true })] });
  expect([named(), host.querySelector('.nk-job__said')!.textContent]).toEqual([[], 'Job a, in 10 min, repeats']);
});

test('the sign has the color of its family, and is gray without one', () => {
  const { host } = mount({ line: '2 running', expanded: true, jobs: [job('a', { family: 'agent', icon: <svg /> }), job('b')] });
  expect([...host.querySelectorAll<HTMLElement>('.nk-job__sign')].map((one) => one.style.background)).toEqual(['var(--color-family-agent)', 'var(--color-family-default)']);
});

test.each<[string, string[], string[], string[]]>([
  ['the first goes', ['a', 'b', 'c'], ['b', 'c'], ['a goes', 'b', 'c']],
  ['one in the middle goes', ['a', 'b', 'c'], ['a', 'c'], ['a', 'b goes', 'c']],
  ['two beside each other go', ['a', 'b', 'c', 'd'], ['a', 'd'], ['a', 'b goes', 'c goes', 'd']],
  ['one goes and another comes', ['a', 'b'], ['b', 'c'], ['a goes', 'b', 'c']],
  ['all go and others come', ['a', 'b'], ['c'], ['a goes', 'b goes', 'c']],
  ['another order', ['a', 'b', 'c'], ['c', 'a'], ['c', 'a', 'b goes']],
])('a row that goes keeps its place: %s', (_name, before, after, expected) => {
  const jobs = (ids: string[]): NockerlRunningJob[] => ids.map((id) => job(id));
  const rows = rowsAfter(rowsAfter([], jobs(before)), jobs(after));
  expect(rows.map(({ job: { id }, gone }) => (gone ? `${id} goes` : id))).toEqual(expected);
});

test('a job that ends takes its row along, and nobody can press anything in it any more', () => {
  lessMotion(false);
  const running = { line: '2 running', expanded: true };
  const { list, render } = mount({ ...running, jobs: [job('a'), job('b')] });
  render({ ...running, jobs: [job('b')] });
  expect(list()).toEqual(['Job a goes', 'Job b']);
  pass(32);
  expect(list()).toEqual(['Job a goes', 'Job b']);
  // The one below counts on meanwhile, and stands still.
  render({ ...running, jobs: [job('b', { line: 'Job b, a little later' })] });
  expect(list()).toEqual(['Job a goes', 'Job b, a little later']);
  pass(1000);
  expect([list(), waiting.length]).toEqual([['Job b, a little later'], 0]);
});

test('one that comes back while its row still closes stays', () => {
  lessMotion(false);
  const running = { line: '2 running', expanded: true };
  const { list, render } = mount({ ...running, jobs: [job('a'), job('b')] });
  render({ ...running, jobs: [job('b')] });
  pass(48);
  render({ ...running, jobs: [job('a'), job('b')] });
  pass(1000);
  expect(list()).toEqual(['Job a', 'Job b']);
});

test('when the last job goes the box closes first, and then the tag goes with its last words', () => {
  lessMotion(false);
  const asked: boolean[] = [];
  const running = { onExpandedChange: (open: boolean) => void asked.push(open) };
  const { click, host, list, render, says } = mount({ ...running, line: '1 running', jobs: [job('a')] });
  click();
  pass(1000);
  expect([asked, list()]).toEqual([[true], ['Job a']]);
  render({ ...running, jobs: [] });
  expect([asked, says(), list()]).toEqual([[true, false], '1 running', ['Job a']]);
  // The tag is as large and as clear as before while the box closes.
  pass(48);
  expect([host.querySelector<HTMLElement>('.nk-run__tag')!.style.height, host.querySelector<HTMLElement>('.nk-run__words')!.style.opacity]).toEqual(['22px', '1']);
  // Nobody can reach anything of it any more.
  expect([host.querySelector('.nk-run__tag')!.hasAttribute('inert'), host.querySelector('.nk-run__slot')!.hasAttribute('inert')]).toEqual([true, true]);
  pass(1200);
  expect([says(), list(), host.querySelectorAll('.nk-run__draw').length, waiting.length]).toEqual([undefined, null, 0, 0]);
  // The next one does not open the list again.
  render({ ...running, line: '1 running', jobs: [job('b')] });
  pass(1000);
  expect([says(), list(), asked]).toEqual(['1 running', null, [true, false]]);
});

test('an app hears once that the list has closed, also when it does nothing about it', () => {
  const asked: boolean[] = [];
  const running = { expanded: true, onExpandedChange: (open: boolean) => void asked.push(open) };
  const { render } = mount({ ...running, jobs: [] });
  expect(asked).toEqual([]);
  render({ ...running, line: '1 running', jobs: [job('a')] });
  render({ ...running, jobs: [] });
  render({ ...running, jobs: [] });
  expect(asked).toEqual([false]);
});

test('at rest and closed, nothing of the movement is left', () => {
  lessMotion(false);
  const { click, host, tag } = mount({ line: '1 running', time: '3:30 PM', jobs: [job('a')] });
  click();
  pass(64);
  expect([tag()!.hasAttribute('data-moves'), waiting.length]).toEqual([true, 1]);
  // Closed again in the middle.
  click();
  pass(1200);
  const styles = [tag()!, ...tag()!.querySelectorAll<HTMLElement>('*')].map((one) => (one as HTMLElement).style?.cssText ?? '').filter(Boolean);
  expect([styles, tag()!.hasAttribute('data-moves'), host.querySelector('.nk-run')!.className, waiting.length]).toEqual([[], false, 'nk-run nk-run--tagged', 0]);
});

test('nothing goes on when it is taken away in the middle', () => {
  lessMotion(false);
  const { click } = mount({ line: '1 running', jobs: [job('a')] });
  click();
  pass(32);
  expect(waiting.length).toBe(1);
  act(() => root!.unmount());
  root = undefined;
  expect(waiting.length).toBe(0);
});

test('whoever is in something that goes, with the keyboard, is at the tag then, and without a tag in the field', () => {
  const stop = { onStop: () => {} };
  const { field, host, render, tag } = mount({ line: '2 running', expanded: true, jobs: [job('a', stop), job('b', stop)] });
  const focused = (): string => (document.activeElement === tag() ? 'tag' : document.activeElement === field() ? 'field' : document.activeElement?.getAttribute('aria-label') ?? document.activeElement!.tagName);
  host.querySelector<HTMLElement>('.nk-run__item button')!.focus();
  expect(focused()).toBe('Stop: Job a');
  render({ line: '1 running', expanded: true, jobs: [job('b', stop)] });
  expect(focused()).toBe('tag');
  render({ expanded: true, jobs: [] });
  expect(focused()).toBe('field');
});
