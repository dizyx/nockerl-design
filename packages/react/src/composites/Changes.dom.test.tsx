// What has changed in the files of a project: what it says, what somebody hears and presses, and what stays when something changes. Where the mountains stand is in
// changes.test.ts, and what only a browser knows in pictures/changes.browser.ts.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlChanges, type NockerlChangedFile, type NockerlChangesProps } from '../index.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
const { matchMedia } = window;
const wide = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')!;
let root: Root | undefined;
beforeEach(() => {
  // Everything is at its end at once.
  window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia;
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 330 });
});
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  window.matchMedia = matchMedia;
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', wide);
  jest.useRealTimers();
});

const FILES: NockerlChangedFile[] = [
  { path: 'src/pump/Pump.tsx', added: 124, removed: 31, isWriting: true },
  { path: 'src/pump/lid.ts', added: 96, removed: 0, state: 'new' },
  { path: 'src/lamp.ts', added: 0, removed: 58, state: 'gone' },
  { path: 'src/peak.ts', from: 'src/line.ts', added: 2 },
  { path: 'pictures/pump.png' },
];
const sixty: NockerlChangedFile[] = Array.from({ length: 60 }, (_, i) => ({ path: `src/${i}.ts`, added: 1 }));
let opened: [string, HTMLElement][] = [];
const show = (files: readonly NockerlChangedFile[], props: Partial<NockerlChangesProps> = {}): void => {
  root ??= createRoot(document.body.appendChild(document.createElement('div')));
  act(() => root!.render(<NockerlChanges files={files} onOpen={(id, from) => void opened.push([id, from])} {...props} />));
};
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`.nk-chg ${selector}`)];
const rows = (): HTMLElement[] => all('.nk-chr__row').filter((row) => !row.closest('[inert]'));
const names = (): string[] => rows().map((row) => row.querySelector('.nk-chr__name')!.textContent!);
const sum = (): string => all('.nk-chg__sum')[0]!.textContent!;
const press = (key: string): boolean => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  act(() => void document.activeElement!.dispatchEvent(event));
  return event.defaultPrevented;
};
const at = (): string => (document.activeElement as HTMLElement).dataset['id'] ?? 'nowhere';

test('the sum counts all files and lines, and a zero is left out', () => {
  show(FILES);
  expect(sum()).toBe('5 files changed+222−89222 new lines, 89 old lines');
  show([{ path: 'a.ts', removed: 1 }]);
  expect(sum()).toBe('1 file changed−11 old line');
  show([{ path: 'a.png' }, { path: 'b.ts', added: 0, removed: 0 }]);
  expect(sum()).toBe('2 files changed');
  show([...sixty, { path: 'many.ts', added: 12_000 }]);
  expect(sum()).toBe('61 files changed+12,06012,060 new lines');
});

test('without files there is nothing, before and after', () => {
  show([]);
  expect(document.querySelectorAll('.nk-chg').length).toBe(0);
  show(FILES);
  expect(names().length).toBe(5);
  show([]);
  expect(document.querySelectorAll('.nk-chg').length).toBe(0);
  expect(renderToStaticMarkup(<NockerlChanges files={[]} onOpen={() => {}} />)).toBe('');
  expect(renderToStaticMarkup(<NockerlChanges files={FILES} onOpen={() => {}} />)).toContain('files changed');
});

test('each row says what it is, in the order of the app', () => {
  show(FILES);
  expect(rows().map((row) => row.getAttribute('aria-label'))).toEqual([
    'Pump.tsx, being written, 124 new lines, 31 old lines, in src/pump',
    'lid.ts, new file, 96 new lines, in src/pump',
    'lamp.ts, gone, 58 old lines, in src',
    'peak.ts, 2 new lines, it was src/line.ts before',
    'pump.png, in pictures',
  ]);
  const seen = rows().map((row) => [row.querySelector('.nk-chr__below')?.textContent, row.querySelector('.nk-lc')?.textContent ?? '', row.querySelectorAll('.nk-spin').length, row.querySelectorAll('.nk-chr__below svg').length]);
  expect(seen).toEqual([
    ['src/pump', '+124−31', 1, 0],
    ['src/pump', '+96', 0, 0],
    ['src', '−58', 0, 0],
    ['src/line.ts', '+2', 0, 1],
    ['pictures', '', 0, 0],
  ]);
  // Nobody hears the picture, and nobody hears the ring.
  expect([all('.nk-chm')[0]!.getAttribute('aria-hidden'), all('.nk-spin')[0]!.getAttribute('aria-hidden')]).toEqual(['true', 'true']);
});

test('the line is a cyan peak only while something is being written', () => {
  const line = (): [string, number, number] => {
    const path = all('.nk-chm__line')[0]!;
    return [path.classList.contains('nk-chm__line--writes') ? 'cyan' : 'gray', path.getAttribute('d')!.split('L').length - 1, all('.nk-trg__light').length];
  };
  show(FILES);
  expect(line()).toEqual(['cyan', 2, 4]);
  show(FILES.map((file) => ({ ...file, isWriting: false })));
  expect(line()).toEqual(['gray', 0, 5]);
  // It has not been a peak before, and is simply there.
  show([{ path: 'src/new.ts', added: 3 }, ...FILES.slice(1)]);
  expect(line()).toEqual(['gray', 0, 5]);
});

test('of more than eight, one sees eight at first', () => {
  const button = (): HTMLElement | undefined => all('.nk-more')[0];
  show(sixty.slice(0, 8));
  expect([rows().length, button() === undefined]).toEqual([8, true]);
  show(sixty);
  expect([rows().length, button()!.textContent, button()!.getAttribute('aria-expanded'), sum()]).toEqual([8, 'All 60 files', 'false', '60 files changed+6060 new lines']);
  act(() => button()!.click());
  expect([rows().length, button()!.textContent, button()!.getAttribute('aria-expanded')]).toEqual([60, 'Less', 'true']);
  // A new one is the first of all, and the last one of the first eight goes on below them.
  show([{ path: 'src/new.ts', added: 1 }, ...sixty]);
  expect([rows().length, names().slice(0, 10)]).toEqual([61, ['new.ts', ...sixty.slice(0, 9).map(({ path }) => path.slice(4))]]);
  act(() => button()!.click());
  expect([rows().length, button()!.textContent]).toEqual([8, 'All 61 files']);
});

test('a tap gives the app the file and its row', () => {
  opened = [];
  show([{ id: 'hut src/a.ts', path: 'src/a.ts' }, { id: 'mill src/a.ts', path: 'src/a.ts' }, { path: 'src/b.ts' }], { open: 'mill src/a.ts' });
  for (const row of rows()) act(() => row.click());
  expect(opened.map(([id]) => id)).toEqual(['hut src/a.ts', 'mill src/a.ts', 'src/b.ts']);
  expect(opened.map(([, from], i) => from === rows()[i])).toEqual([true, true, true]);
  expect(rows().map((row) => row.getAttribute('aria-current'))).toEqual([null, 'true', null]);
});

test('Tab stops once, at the open one, and the arrow keys go on from there', () => {
  const stops = (): number[] => rows().flatMap((row, i) => (row.tabIndex === 0 ? [i] : []));
  show(sixty, { open: 'src/2.ts' });
  expect(stops()).toEqual([2]);
  act(() => rows()[2]!.focus());
  expect([press('ArrowDown'), at(), press('ArrowUp'), press('ArrowUp'), at(), stops()]).toEqual([true, 'src/3.ts', true, true, 'src/1.ts', [1]]);
  // Not beyond the ends, and not into what one doesn't see.
  expect([press('End'), at(), press('ArrowDown'), at(), press('Home'), at(), press('ArrowUp'), at()]).toEqual([true, 'src/7.ts', true, 'src/7.ts', true, 'src/0.ts', true, 'src/0.ts']);
  act(() => all('.nk-more')[0]!.click());
  act(() => rows()[7]!.focus());
  expect([press('ArrowDown'), at(), press('End'), at()]).toEqual([true, 'src/8.ts', true, 'src/59.ts']);
  // The button below them is no row.
  act(() => all('.nk-more')[0]!.focus());
  expect([press('ArrowUp'), press('a')]).toEqual([false, false]);
  // Without an open one it is the first, also when the one that had it is gone.
  show(sixty.slice(20, 23));
  expect(stops()).toEqual([0]);
});

test('while somebody has a finger on it or scrolls, no row goes anywhere, and its numbers are still the newest', () => {
  jest.useFakeTimers();
  const hears = (name: string, on: EventTarget): void => act(() => void on.dispatchEvent(new Event(name, { bubbles: name !== 'scroll' })));
  const wait = (ms: number): void => act(() => void jest.advanceTimersByTime(ms));
  const [a, b, c]: NockerlChangedFile[] = [{ path: 'a.ts', added: 1 }, { path: 'b.ts', added: 2 }, { path: 'c.ts', added: 3 }];
  show([a!, b!]);
  hears('pointerdown', rows()[0]!);
  show([c!, { ...b!, added: 20 }, a!]);
  expect([names(), rows()[1]!.querySelector('.nk-lc')!.textContent, sum()]).toEqual([['a.ts', 'b.ts'], '+20', '3 files changed+2424 new lines']);
  wait(1000);
  expect(names()).toEqual(['a.ts', 'b.ts']);
  // The finger becomes one that scrolls, and that goes on by itself for a while.
  hears('pointercancel', rows()[0]!);
  wait(150);
  hears('scroll', document);
  wait(150);
  hears('scroll', document);
  wait(150);
  expect(names()).toEqual(['a.ts', 'b.ts']);
  wait(60);
  expect(names()).toEqual(['c.ts', 'b.ts', 'a.ts']);
  // Something else on the page doesn't count.
  const other = document.body.appendChild(document.createElement('div'));
  for (const name of ['pointerdown', 'scroll']) hears(name, other);
  show([a!, b!, c!]);
  expect(names()).toEqual(['a.ts', 'b.ts', 'c.ts']);
});

test('a file that is only being written without lines yet cannot be opened, stays reachable by arrows, and unlocks on the same button', () => {
  opened = [];
  const initial: NockerlChangedFile[] = [
    { path: 'src/draft.ts', isWriting: true },
    { path: 'src/zero.ts', isWriting: true, added: 0, removed: 0 },
    { path: 'src/live.ts', isWriting: true, added: 1 },
    { path: 'pictures/pump.png' },
  ];
  show(initial);

  const buttons = rows() as HTMLButtonElement[];
  expect(buttons.map((b) => [b.getAttribute('aria-disabled'), b.disabled])).toEqual([
    ['true', false],
    ['true', false],
    [null, false],
    [null, false],
  ]);

  // Click, Enter, and Space do nothing on locked rows; unlocked writing row and binary file still open.
  act(() => buttons[0]!.click());
  act(() => buttons[1]!.click());
  act(() => buttons[0]!.focus());
  press('Enter');
  press(' ');
  expect(opened.length).toBe(0);

  act(() => buttons[2]!.click());
  act(() => buttons[3]!.click());
  expect(opened.map(([id]) => id)).toEqual(['src/live.ts', 'pictures/pump.png']);

  // Arrow keys still move onto and across locked rows.
  act(() => buttons[2]!.focus());
  expect([press('ArrowUp'), at(), press('ArrowUp'), at(), press('ArrowDown'), at()]).toEqual([
    true, 'src/zero.ts', true, 'src/draft.ts', true, 'src/zero.ts',
  ]);
  act(() => buttons[0]!.focus());
  const draftBefore = buttons[0]!;
  expect(document.activeElement === draftBefore).toBe(true);

  // When the first line arrives, it unlocks without remounting and keeps keyboard focus.
  opened = [];
  show([
    { path: 'src/draft.ts', isWriting: true, added: 1 },
    { path: 'src/zero.ts', isWriting: true, removed: 1 },
    { path: 'src/live.ts', isWriting: true, added: 1 },
    { path: 'pictures/pump.png' },
  ]);
  const after = rows() as HTMLButtonElement[];
  expect(after[0] === draftBefore).toBe(true);
  expect(document.activeElement === draftBefore).toBe(true);
  expect(after.map((b) => b.getAttribute('aria-disabled'))).toEqual([null, null, null, null]);

  act(() => after[0]!.click());
  act(() => after[1]!.click());
  expect(opened.map(([id]) => id)).toEqual(['src/draft.ts', 'src/zero.ts']);
});
