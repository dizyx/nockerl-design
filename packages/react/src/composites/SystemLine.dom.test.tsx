// What a system line says, when it can be opened, and what stands in its box. What only a browser knows, whether
// something has no room, is in pictures/line.browser.ts, and how it looks is in the pictures.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { beginsWith, moment, NOCKERL_SYSTEM_LINE_STYLES, NockerlSystemLine, type NockerlSystemLineProps } from './SystemLine.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;

/** What waits for the next picture of the screen, which comes when a test says so. */
let waiting: FrameRequestCallback[] = [];
const { requestAnimationFrame: request, cancelAnimationFrame: cancel, matchMedia } = window;
let now = 0;
/** Lets some time go by, in pictures of 16 thousandths of a second. */
const pass = (ms: number): void =>
  act(() => {
    for (let left = ms; left > 0; left -= 16) {
      now += 16;
      for (const run of waiting.splice(0)) run(now);
    }
  });
/** Nothing has a height without a real browser. */
const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;
function heights(row: number, box: number): void {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return this.className.startsWith('nk-sys__row') ? row : box;
    },
  });
}
const lessMotion = (wanted: boolean): void => void (window.matchMedia = (() => ({ matches: wanted })) as unknown as typeof matchMedia);

beforeEach(() => {
  now = 0;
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
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', own);
});

function mount(props: Partial<NockerlSystemLineProps>) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (next: Partial<NockerlSystemLineProps>): void => act(() => root!.render(<NockerlSystemLine text="Check-in" {...next} />));
  render(props);
  const box = (): HTMLElement | null => host.querySelector('.nk-sys__in');
  return {
    host,
    render,
    button: () => host.querySelector<HTMLButtonElement>('button.nk-sys__all'),
    /** What stands in the box, piece by piece, and nothing when it is closed. */
    inside: () => box() && [...box()!.children].map((one) => one.textContent),
    leaves: () => host.querySelector('.nk-sys__row--leaves') !== null,
    row: () => host.querySelector('.nk-sys__what')?.textContent,
    // What a screen reader finds: the button by its name, and everything that is not hidden from it.
    heard: () => {
      const copy = host.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[aria-hidden="true"]').forEach((one) => one.remove());
      return [copy.querySelector('button')?.getAttribute('aria-label'), copy.textContent].filter(Boolean);
    },
  };
}

test('with nothing but a text and a sign, the words stand in the middle and nothing opens', () => {
  const { host, button, render } = mount({ id: 'it', text: 'Context compacted', icon: <svg /> });
  const line = host.firstElementChild!;
  expect([line.id, line.className, line.textContent, button() === null]).toEqual(['it', 'nk-sys nk-sys--middle', 'Context compacted', true]);
  expect(line.querySelector('svg')!.closest('[aria-hidden="true"]') !== null).toBe(true);
  // The same goes for what has no words, and without a sign there is no room for one.
  render({ line: '', time: ' ', fullText: '\n', children: [false, ''] });
  expect([host.firstElementChild!.className, host.querySelectorAll('.nk-sys__sign').length]).toEqual(['nk-sys nk-sys--middle', 0]);
});

test('a screen reader hears one sentence, whether the line can be opened or not', () => {
  const props = { line: 'Look at the tests', time: '3:30 PM', icon: <svg /> };
  const { heard, render } = mount(props);
  expect(heard()).toEqual(['Check-in, Look at the tests, 3:30 PM']);
  render({ ...props, fullText: 'Look at the tests, and go on.' });
  expect(heard()).toEqual(['Check-in, Look at the tests, 3:30 PM']);
  render({ time: '2m ago' });
  expect(heard()).toEqual(['Check-in, 2 minutes ago']);
});

test('an arrow only when there is something to see', () => {
  const { button, host, render } = mount({ line: 'Look at it' });
  const has = (props: Partial<NockerlSystemLineProps>): boolean[] => {
    render({ line: 'Look at it', ...props });
    return [host.querySelector('.nk-sys__arrow svg') !== null, button() !== null, host.querySelector('.nk-sys__row--flat') !== null];
  };
  const nothing = [false, false, true];
  expect(has({})).toEqual(nothing);
  for (const children of [null, false, '', [false, ''], []]) expect(has({ children }), JSON.stringify(children)).toEqual(nothing);
  // The line again, and nothing else.
  for (const fullText of ['', ' ', 'Look at it', 'Look at it\n']) expect(has({ fullText }), fullText).toEqual(nothing);
  for (const props of [{ fullText: 'Look at it, and go on' }, { fullText: 'Look at\nit' }, { line: 'Look\nat it' }, { children: 0 }, { line: undefined, fullText: 'Look at it' }]) expect(has(props), JSON.stringify(props)).toEqual([true, true, false]);
});

test('what is inside is only there while it is open', () => {
  let made = 0;
  const Inside = () => {
    made++;
    return <p>Output</p>;
  };
  const { button, inside } = mount({ children: <Inside /> });
  expect([made, inside(), button()!.getAttribute('aria-expanded')]).toEqual([0, null, 'false']);
  act(() => button()!.click());
  expect([made, inside(), button()!.getAttribute('aria-expanded')]).toEqual([1, ['Output'], 'true']);
  act(() => button()!.click());
  expect(inside()).toBeNull();
});

test('the box has the text as it was written, and below it whatever else belongs there', () => {
  const fullText = '  Look at it.\n\n\tThen  go on.\n';
  const { host, inside } = mount({ fullText, children: <p>Asked at 3:12 PM</p>, defaultExpanded: true });
  expect(inside()).toEqual([fullText, 'Asked at 3:12 PM']);
  expect(host.querySelectorAll('.nk-cut__text').length).toBe(1);
});

test('how something is doing takes the place of the sign, and has the only color', () => {
  const { host, render } = mount({});
  const sign = (props: Partial<NockerlSystemLineProps>): (string | null | undefined)[] => {
    render({ text: 'Job', icon: <i />, ...props });
    const one = host.querySelector('.nk-sys__sign');
    return [one?.firstElementChild?.tagName, one?.getAttribute('style') ?? null];
  };
  for (const more of [{}, { line: 'Run all tests', time: '3:05 PM' }]) {
    expect(sign(more)).toEqual(['I', null]);
    for (const status of ['done', 'stopped', 'waiting', 'denied'] as const) expect(sign({ ...more, status }), status).toEqual(['svg', null]);
    expect(sign({ ...more, status: 'failed' })).toEqual(['svg', 'color: var(--color-status-error);']);
    expect(sign({ ...more, status: 'needsAnswer' })).toEqual(['svg', 'color: var(--color-status-warning);']);
    expect(sign({ ...more, status: 'running' })[1]).toBe('color: var(--color-accent-primary);');
    // Of what nobody knows there is no sign of its own.
    expect(sign({ ...more, status: 'unknown' })).toEqual(['I', null]);
  }
});

test('the button that copies stands at the first text of the box, and says what it copies', () => {
  let copied = 0;
  const props = { onCopy: () => void copied++, line: 'Look at it' };
  const { host, render } = mount({ ...props, fullText: 'Look at it, and go on' });
  const buttons = (): HTMLButtonElement[] => [...host.querySelectorAll<HTMLButtonElement>('.nk-copies')];
  expect(buttons().length).toBe(0);
  render({ ...props, fullText: 'Look at it, and go on', expanded: true });
  expect(buttons().map((one) => [one.getAttribute('aria-label'), one.parentElement!.textContent])).toEqual([['Copy: Check-in', 'Look at it, and go on']]);
  act(() => buttons()[0]!.click());
  expect(copied).toBe(1);
  // Also beside a part of the app, when there is no text.
  render({ ...props, expanded: true, children: <p>Forty points</p> });
  expect(buttons().map((one) => one.parentElement!.textContent)).toEqual(['Forty points']);
});

test('a line with several lines shows the first, and the box has all of them', () => {
  const line = 'Look at it\nand go on';
  const { inside, leaves, render, row } = mount({ line, defaultExpanded: true });
  expect([row(), inside(), leaves()]).toEqual(['Look at it …', [line], true]);
  // The box does not say it twice.
  render({ line, fullText: `${line}\nwith the list` });
  expect([inside(), leaves()]).toEqual([[`${line}\nwith the list`], true]);
  render({ line, fullText: 'Something else' });
  expect([inside(), leaves()]).toEqual([[line, 'Something else'], true]);
});

test('the words only leave the line when the box begins with them, and only while it is open', () => {
  const props = { line: 'Look at it', fullText: 'Look at it, and go on.' };
  const { button, leaves, render } = mount(props);
  expect(leaves()).toBe(false);
  act(() => button()!.click());
  expect(leaves()).toBe(true);
  render({ ...props, fullText: 'The tests are done.' });
  expect(leaves()).toBe(false);
});

test.each([
  ['the same', 'Look at it', true],
  ['the first words', 'Look at', true],
  ['cut off by the app', 'Look at it, and…', true],
  ['with three dots', 'Look at it, and ...', true],
  ['spaces for a line break', 'Look at it, and go on.', true],
  ['others', 'The tests are done', false],
  ['the same ones later', 'go on.', false],
  ['nothing but dots', '…', false],
  ['none', '', false],
])('whether a text begins with the words of its line: %s', (_name, line, begins) => {
  expect(beginsWith(' Look at it,\n  and go on.', line)).toBe(begins);
});

test('letters that nobody sees have their label everywhere', () => {
  const letter = '\u{202E}';
  const { heard, host } = mount({ text: `a${letter}`, line: `b${letter}\nc`, fullText: `d${letter}`, defaultExpanded: true });
  expect([...host.querySelectorAll('.nk-unseen')].map((one) => one.parentElement!.className)).toEqual(['nk-sys__kind', 'nk-sys__what nk-sys__what--cut', 'nk-sys__full', 'nk-cut__text']);
  expect(heard()[0]).toBe('a invisible character U+202E , b invisible character U+202E  …');
});

test('the caller can keep track of whether it is open', () => {
  const asked: boolean[] = [];
  const props = { fullText: 'A text', onExpandedChange: (open: boolean) => void asked.push(open) };
  const { button, inside, render } = mount({ ...props, expanded: false });
  act(() => button()!.click());
  expect([asked, inside()]).toEqual([[true], null]);
  render({ ...props, expanded: true });
  act(() => button()!.click());
  expect([asked, inside()]).toEqual([[true, false], ['A text']]);
});

test('it opens and closes with a movement, and at rest nothing of it is left', () => {
  lessMotion(false);
  heights(16, 124);
  const { button, host, inside } = mount({ line: 'Look at it', fullText: 'Look at it, and go on.' });
  const row = host.querySelector<HTMLElement>('.nk-sys__row')!;
  const at = (): number => parseFloat(row.style.getPropertyValue('--nk-sys-turn') || '-1');
  const box = (): HTMLElement => host.querySelector<HTMLElement>('.nk-sys__in')!.parentElement!;
  act(() => button()!.click());
  expect([at(), box().style.height]).toEqual([0, '0px']);
  pass(96);
  const middle = at();
  expect(middle).toBeGreaterThan(60);
  pass(16);
  expect(at()).toBeGreaterThan(middle);
  // Closed again in the middle: it goes on a little with the speed that it has, and nobody can reach what is inside any more.
  const before = at();
  act(() => button()!.click());
  expect([Math.round(at()), box().hasAttribute('inert')]).toEqual([Math.round(before), true]);
  pass(16);
  expect(at()).toBeGreaterThan(before);
  pass(600);
  expect([inside(), row.style.length, waiting.length]).toEqual([null, 0, 0]);
  act(() => button()!.click());
  pass(1000);
  expect([inside(), row.style.length, box().style.length, waiting.length]).toEqual([['Look at it, and go on.'], 0, 0, 0]);
});

test('it opens a little slower than it closes', () => {
  lessMotion(false);
  heights(16, 124);
  const { button, host } = mount({ fullText: 'A text' });
  const after = (ms: number): number => {
    act(() => button()!.click());
    pass(ms);
    return parseFloat(host.querySelector<HTMLElement>('.nk-sys__row')!.style.getPropertyValue('--nk-sys-turn'));
  };
  expect(after(96)).toBeCloseTo(95.57, 1);
  pass(1000);
  expect(180 - after(96)).toBeCloseTo(113.34, 1);
});

test('it begins where it stands, also after it was opened at once', () => {
  heights(16, 124);
  const { button, host } = mount({ fullText: 'A text' });
  act(() => button()!.click());
  lessMotion(false);
  act(() => button()!.click());
  expect(host.querySelector<HTMLElement>('.nk-sys__row')!.style.getPropertyValue('--nk-sys-turn')).toBe('180deg');
});

test('nothing goes on when it is taken away in the middle', () => {
  lessMotion(false);
  heights(16, 124);
  const { button } = mount({ fullText: 'A text' });
  act(() => button()!.click());
  pass(32);
  expect(waiting.length).toBe(1);
  act(() => root!.unmount());
  root = undefined;
  expect(waiting.length).toBe(0);
});

test('where nobody sees it, it is there and gone at once', () => {
  lessMotion(false);
  const { button, inside } = mount({ fullText: 'A text' });
  act(() => button()!.click());
  pass(16);
  expect([inside(), waiting.length]).toEqual([['A text'], 0]);
  act(() => button()!.click());
  pass(16);
  expect([inside(), waiting.length]).toEqual([null, 0]);
});

test('open in the beginning, it stands there at once', () => {
  lessMotion(false);
  const { inside } = mount({ line: 'Look at it\nand go on', defaultExpanded: true });
  expect([inside(), waiting.length]).toEqual([['Look at it\nand go on'], 0]);
});

/** The five values of the movement, as the style sheet has them. */
function atRest(selector: string): Record<string, string> {
  const rule = NOCKERL_SYSTEM_LINE_STYLES.split(`${selector} {`)[1]!.split('}')[0]!;
  return Object.fromEntries([...rule.matchAll(/(--nk-sys-(?:edge|words|turn)): ([^;]+);/g)].map((one) => [one[1]!, one[2]!]));
}
test('the movement begins and ends where the line stands at rest', () => {
  const values = (at: number) => Object.fromEntries(Object.entries(moment(at, 132, 186)).filter(([name]) => /edge|words|turn/.test(name)));
  expect(values(0)).toEqual(atRest('.nk-sys__row'));
  expect(values(1)).toEqual(atRest('.nk-sys__row--open'));
});

test('in between, the words go first, then the line closes the gap behind them', () => {
  const [begin, third, half, end] = [0, 0.35, 0.5, 1].map((at) => Object.values(moment(at, 132, 186)).map((one) => Math.round(parseFloat(one) * 100) / 100));
  // How far the box reaches below the line, its edge, the words, where the line begins, and the arrow.
  expect(begin).toEqual([0, 0, 1, 186, 0]);
  expect(third).toEqual([46.2, 1, 0, 124.62, 63]);
  expect(half).toEqual([66, 1, 0, 61.38, 90]);
  expect(end).toEqual([132, 1, 0, 0, 180]);
  // A spring goes a little too far, and the arrow doesn't.
  expect(moment(1.01, 132, 186)['--nk-sys-turn']).toBe('180deg');
});

test('gray is its only color, apart from the ring for the keyboard, and it changes no letter into a capital', () => {
  expect(new Set(NOCKERL_SYSTEM_LINE_STYLES.match(/--color-[\w-]+/g))).toEqual(new Set(['--color-on-canvas-muted', '--color-on-canvas', '--color-accent-primary']));
  expect(NOCKERL_SYSTEM_LINE_STYLES.match(/[^}]*--color-accent-primary/g)!.length).toBe(1);
  expect(NOCKERL_SYSTEM_LINE_STYLES).not.toContain('text-transform');
});
