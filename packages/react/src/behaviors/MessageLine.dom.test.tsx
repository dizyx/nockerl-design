// The line of the message box: what the tags on it say, what opens and closes the list of what still runs, "Stop", and what
// happens when something comes or goes. How it moves is in peak.test.ts, and what only a browser knows is in
// pictures/running.browser.ts and pictures/stop.browser.ts.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlChatInput, type NockerlChatInputProps, type NockerlRunning, type NockerlRunningJob } from '../index.js';
import { lift } from '../layers.js';
import { keepGone } from '../kept.js';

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

type Props = Partial<NockerlChatInputProps>;
function mountBox(first: Props) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (props: Props): void => act(() => root!.render(<NockerlChatInput {...NOTHING} {...props} />));
  render(first);
  return {
    host,
    render,
    field: () => host.querySelector('textarea')!,
    /** What the tags say, in the order in which the keyboard reaches them, and which of them nobody can reach any more. */
    tags: () => [...host.querySelectorAll('.nk-ci-tag')].map((one) => `${one.textContent}${one.hasAttribute('inert') ? ' goes' : ''}`),
    stop: () => host.querySelector<HTMLButtonElement>('.nk-ci-tag[data-tag=stop]'),
  };
}

function mount(first: NockerlRunning) {
  const { host, field, render } = mountBox({ running: first });
  const tag = (): HTMLButtonElement | null => host.querySelector('.nk-ci-tag');
  return {
    host,
    render: (running: NockerlRunning) => render({ running }),
    tag,
    says: () => tag()?.getAttribute('aria-label'),
    click: () => act(() => tag()!.click()),
    /** The names of the jobs in the list, and nothing when it is closed. */
    list: () => (host.querySelector('.nk-ci-line__list') ? [...host.querySelectorAll('.nk-ci-line__item')].map((one) => `${one.querySelector('.nk-job__line')!.textContent}${one.hasAttribute('inert') ? ' goes' : ''}`) : null),
    field,
  };
}
/** `repeat`: the key is still held down. */
const press = (at: EventTarget, key: string, repeat = false): void => act(() => void at.dispatchEvent(new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true })));
/** What the page hears of Escape. */
function escapes(): () => string[] {
  const heard: string[] = [];
  const hear = (event: KeyboardEvent): void => void (event.key === 'Escape' && heard.push(event.repeat ? 'held' : 'pressed'));
  document.addEventListener('keydown', hear);
  stops.push(() => document.removeEventListener('keydown', hear));
  return () => heard.splice(0);
}
const stops: (() => void)[] = [];
afterEach(() => stops.splice(0).forEach((stop) => stop()));

test('without the option it is the same as without a job: the message box of before', () => {
  const without = renderToStaticMarkup(<NockerlChatInput {...NOTHING} />);
  expect(without).toBe(renderToStaticMarkup(<NockerlChatInput {...NOTHING} running={{ jobs: [] }} />));
  // What stands behind the style sheets.
  expect(without.split('</style>').at(-1)!.includes('nk-ci-tag')).toBe(false);
});

test('whoever is writing goes on writing when something comes: a job, "Stop", a picture or a chip', () => {
  const { field, render } = mountBox({});
  const first = field();
  first.focus();
  for (const more of [{ running: { line: '1 running', jobs: [job('a')] } }, { onStop: () => {} }, { attachments: [{ src: 'x.png', alt: 'A picture' }] }, { contextAccessory: 'Reply to: the tests' }, {}]) {
    render(more);
    // Another field in its place would look the same, and have no cursor.
    expect([field() === first, document.activeElement === first], Object.keys(more).join()).toEqual([true, true]);
  }
});

test.each<[string, NockerlRunning, string, string]>([
  ['jobs and a timer', { line: '2 running', time: '3:30 PM', jobs: [job('a')] }, '2 running, next at 3:30 PM', '2 running3:30 PM'],
  ['only jobs', { line: '2 running', jobs: [job('a')] }, '2 running', '2 running'],
  ['only a timer', { time: '15:30', jobs: [job('a')] }, 'Goes on at 15:30', '15:30'],
  ['neither words nor a time', { jobs: [job('a'), job('b')] }, '2 running', '2 running'],
  ['a letter that nobody sees', { line: '2\u{202E}', jobs: [job('a')] }, '2 invisible character U+202E ', '2\u{202E}'],
])('the tag with %s', (_name, running, said, seen) => {
  const { says, tag } = mount(running);
  expect([says(), tag()!.textContent, tag()!.getAttribute('aria-expanded')]).toEqual([said, seen, 'false']);
  // The dot says that something runs. A time alone has an alarm clock.
  expect([tag()!.querySelectorAll('.nk-ci-tag__dot').length, tag()!.querySelectorAll('.nk-ci-tag__sign svg').length]).toEqual(running.line || !running.time ? [1, 0] : [0, 1]);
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

test('one press closes one thing: a key that is still held down closes nothing here, and nobody hears the rest of the one that has closed the list', () => {
  const heard = escapes();
  const { click, field, list } = mount({ line: '1 running', jobs: [job('a')] });
  for (const at of [field(), document.body]) {
    click();
    // It was meant for something else, and the list has opened meanwhile.
    press(at, 'Escape', true);
    expect([list(), heard()]).toEqual([['Job a'], ['held']]);
    press(at, 'Escape');
    for (let n = 0; n < 3; n++) press(at, 'Escape', true);
    expect([list(), heard()]).toEqual([null, []]);
    press(at, 'Escape');
    press(at, 'Escape', true);
    expect(heard()).toEqual(['pressed', 'held']);
  }
});

test('an app that takes Escape by itself hears every one, and closes the box when it is its turn', () => {
  const heard = escapes();
  const said: boolean[] = [];
  const at = (expanded: boolean): Props => ({ closesOnEscape: false, question: { id: 'a', line: '1 question', title: 'Run this command?', actions: null, expanded, onExpandedChange: (next) => void said.push(next) } });
  const { host, render, field } = mountBox(at(true));
  const isOpen = (): boolean => !!host.querySelector('.nk-ci-ask:not([inert] *)');
  said.splice(0);
  for (const target of [field(), document.body, host.querySelector('.nk-ci-ask')!]) press(target, 'Escape');
  expect([isOpen(), said, heard()]).toEqual([true, [], ['pressed', 'pressed', 'pressed']]);
  render(at(false));
  expect(isOpen()).toBe(false);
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
  const named = (): (string | null)[] => [...host.querySelectorAll('.nk-ci-line__list button')].map((one) => one.getAttribute('aria-label'));
  expect(named()).toEqual(['Job a, 4 minutes 12 seconds', 'Stop: Job a']);
  for (const one of host.querySelectorAll<HTMLButtonElement>('.nk-ci-line__list button')) act(() => one.click());
  expect(done).toEqual(['open', 'stop']);
  // Stopped, and it has not answered yet.
  render({ line: '1 running', expanded: true, jobs: [job('a', { onStop: () => done.push('again'), stopping: true })] });
  const stop = host.querySelector<HTMLButtonElement>('.nk-ci-line__list button')!;
  act(() => stop.click());
  expect([stop.textContent, stop.disabled, stop.getAttribute('aria-label'), done]).toEqual(['Stopping', true, 'Stopping: Job a', ['open', 'stop']]);
  // A timer has neither, and is only read.
  render({ time: '3:30 PM', expanded: true, jobs: [job('a', { time: 'in 10 min', repeats: true })] });
  expect([named(), host.querySelector('.nk-job__said')!.textContent]).toEqual([[], 'Job a, in 10 min, repeats']);
});

test('every sign stands on the same gray tile, also with the family that an app still passes', () => {
  const { host } = mount({ line: '2 running', expanded: true, jobs: [job('a', { family: 'agent', icon: <svg /> }), job('b')] });
  expect([...host.querySelectorAll('.nk-job__sign')].map((one) => one.getAttribute('style'))).toEqual([null, null]);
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
  const rows = keepGone(keepGone([], jobs(before)), jobs(after));
  expect(rows.map(({ item: { id }, gone }) => (gone ? `${id} goes` : id))).toEqual(expected);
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
  expect([host.querySelector<HTMLElement>('.nk-ci-tag')!.style.height, host.querySelector<HTMLElement>('.nk-ci-tag__words')!.style.opacity]).toEqual(['22px', '1']);
  // Nobody can reach anything of it any more.
  expect([host.querySelector('.nk-ci-tag')!.hasAttribute('inert'), host.querySelector('.nk-ci-line__content')!.hasAttribute('inert')]).toEqual([true, true]);
  pass(1200);
  expect([says(), list(), host.querySelectorAll('.nk-ci-line__draw').length, waiting.length]).toEqual([undefined, null, 0, 0]);
  // The next one does not open the list again.
  render({ ...running, line: '1 running', jobs: [job('b')] });
  pass(1000);
  expect([says(), list(), asked]).toEqual(['1 running', null, [true, false]]);
});

test('an app that takes the list away together with the last job hears that it has closed', () => {
  const asked: boolean[] = [];
  const running: NockerlRunning = { line: '1 running', jobs: [job('a')], onExpandedChange: (open) => void asked.push(open) };
  const { host, render } = mountBox({ running });
  act(() => host.querySelector<HTMLButtonElement>('.nk-ci-tag')!.click());
  render({});
  expect(asked).toEqual([true, false]);
  // And the next one does not open it.
  render({ running });
  expect([asked, host.querySelectorAll('.nk-ci-line__list').length]).toEqual([[true, false], 0]);
  // So does an app that keeps track of it by itself.
  asked.length = 0;
  render({ running: { ...running, expanded: true } });
  render({});
  render({});
  expect(asked).toEqual([false]);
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
  expect([host.querySelector('.nk-ci-line')!.hasAttribute('data-moves'), waiting.length]).toEqual([true, 1]);
  // Closed again in the middle.
  click();
  pass(1200);
  const styles = [tag()!, ...tag()!.querySelectorAll<HTMLElement>('*')].map((one) => (one as HTMLElement).style?.cssText ?? '').filter(Boolean);
  expect([styles, host.querySelector('.nk-ci-line')!.hasAttribute('data-moves'), host.querySelector('.nk-ci-line')!.className, waiting.length]).toEqual([[], false, 'nk-ci-line nk-ci-line--tagged', 0]);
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
  host.querySelector<HTMLElement>('.nk-ci-line__item button')!.focus();
  expect(focused()).toBe('Stop: Job a');
  render({ line: '1 running', expanded: true, jobs: [job('b', stop)] });
  expect(focused()).toBe('tag');
  render({ expanded: true, jobs: [] });
  expect(focused()).toBe('field');
  // And straight from the last row, too.
  render({ line: '1 running', expanded: true, jobs: [job('c', stop)] });
  host.querySelector<HTMLElement>('.nk-ci-line__item button')!.focus();
  expect(focused()).toBe('Stop: Job c');
  render({ expanded: true, jobs: [] });
  expect(focused()).toBe('field');
});

test('Escape in the list closes it, and whoever was there with the keyboard is at its tag then', () => {
  const { click, host, list, tag } = mount({ line: '1 running', jobs: [job('a', { onStop: () => {} })] });
  click();
  const stop = host.querySelector<HTMLElement>('.nk-ci-line__item button')!;
  stop.focus();
  press(stop, 'Escape');
  expect([list(), document.activeElement === tag()]).toEqual([null, true]);
});

test('"Stop" stands on the line while a reply is written, says when it is done, and opens nothing', () => {
  const done: string[] = [];
  const runs: Props = { onStop: () => done.push('stop'), running: { line: '1 running', jobs: [job('a')], onExpandedChange: () => done.push('opens') } };
  const { host, render, stop, tags } = mountBox({ onStop: runs.onStop });
  expect([tags(), stop()!.getAttribute('aria-label'), stop()!.hasAttribute('aria-expanded'), stop()!.disabled]).toEqual([['Stop'], 'Stop the reply', false, false]);
  act(() => stop()!.click());
  expect([done, host.querySelectorAll('.nk-ci-line__list').length]).toEqual([['stop'], 0]);
  // The one that says what still runs comes first, wherever they stand.
  render(runs);
  expect(tags()).toEqual(['1 running', 'Stop']);
  act(() => stop()!.click());
  expect(done).toEqual(['stop', 'stop']);
  // Somebody has pressed it, and the reply has not answered yet.
  render({ ...runs, stopping: true });
  act(() => stop()!.click());
  expect([tags(), stop()!.getAttribute('aria-label'), stop()!.disabled, done.length]).toEqual([['1 running', 'Stopping'], 'Stopping the reply', true, 2]);
  render({ running: runs.running });
  expect(tags()).toEqual(['1 running']);
});

test('the keyboard reaches what still runs first, then the field, and "Stop" at the end', () => {
  const { host } = mountBox({ onStop: () => {}, onAttach: () => {}, running: { line: '1 running', jobs: [job('a')] } });
  expect([...host.querySelectorAll('button, textarea')].map((one) => one.getAttribute('aria-label'))).toEqual(['1 running', 'Attach', 'Message', 'Voice input', 'Stop the reply']);
});

test('a click on "Stop" leaves the focus in the field', () => {
  const { stop } = mountBox({ onStop: () => {} });
  const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  stop()!.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});

test('when the reply is done "Stop" goes with its last words, and nobody can press it any more', () => {
  lessMotion(false);
  const done: string[] = [];
  const { render, stop, tags } = mountBox({ onStop: () => done.push('stop'), stopping: true });
  render({});
  pass(32);
  expect([tags(), stop()!.style.visibility]).toEqual([['Stopping goes'], 'visible']);
  pass(1000);
  expect([tags(), waiting.length, done]).toEqual([[], 0, []]);
});

test('whoever is at "Stop" with the keyboard is in the field when the reply is done, also when a job begins in the same moment', () => {
  lessMotion(false);
  const { field, render, stop, tags } = mountBox({ onStop: () => {} });
  stop()!.focus();
  render({ running: { line: '1 running', jobs: [job('a')] } });
  expect([tags(), document.activeElement === field()]).toEqual([['1 running', 'Stop goes'], true]);
  pass(1000);
  expect(tags()).toEqual(['1 running']);
});

test('that is so while the list is open, too, and whoever was in the last row does not land on "Stop"', () => {
  const running = { line: '1 running', expanded: true, jobs: [job('a', { onStop: () => {} })] };
  const { field, host, render, stop } = mountBox({ onStop: () => {}, running });
  stop()!.focus();
  render({ running });
  expect(document.activeElement === field()).toBe(true);
  render({ onStop: () => {}, running });
  host.querySelector<HTMLElement>('.nk-ci-line__item button')!.focus();
  render({ onStop: () => {}, running: { ...running, jobs: [] } });
  expect(document.activeElement === field()).toBe(true);
});

test('a reply that goes on right after the last one gets its "Stop" back in the middle', () => {
  lessMotion(false);
  const { render, tags } = mountBox({ onStop: () => {}, stopping: true });
  render({});
  pass(48);
  render({ onStop: () => {} });
  expect(tags()).toEqual(['Stop']);
  pass(1000);
  expect([tags(), waiting.length]).toEqual([['Stop'], 0]);
});

test('the same words say nothing new, so nothing moves', () => {
  lessMotion(false);
  const { render } = mountBox({ onStop: () => {}, running: { line: '1 running', time: '3:30 PM', jobs: [job('a')] } });
  render({ onStop: () => {}, running: { line: '1 running', time: '3:30 PM', jobs: [job('a', { time: '4m 13s' })] } });
  expect(waiting.length).toBe(0);
});
