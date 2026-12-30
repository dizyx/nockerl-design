// A row for several messages: what a screen reader hears of it, what the app hears, and what stands there while the app still loads. How it moves is in
// pictures/inbox-each.browser.ts.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlInbox, type NockerlInboxEntry, type NockerlInboxOne } from '../index.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
const { matchMedia, IntersectionObserver: Observer } = window;
let root: Root | undefined;
beforeEach(() => {
  // Everything moves at once.
  window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia;
  globalThis.IntersectionObserver = class {
    observe(): void {}
    disconnect(): void {}
  } as unknown as typeof IntersectionObserver;
});
afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
  window.matchMedia = matchMedia;
  globalThis.IntersectionObserver = Observer;
});

const HOUR = 3_600_000;
/** So many reports, the newest first, and the first two are new. */
const reports = (many: number, more: (i: number) => Partial<NockerlInboxOne> = () => ({})): NockerlInboxOne[] =>
  Array.from({ length: many }, (_, i) => ({ id: `${i}`, name: `Report ${i}`, ago: `${i} hours`, when: Date.now() - i * HOUR, isNew: i < 2, words: `All about report ${i}`, ...more(i) }));
const ROW: NockerlInboxEntry = { id: 'snow', name: 'The snow report has failed', state: 'new', from: 'Cable car', ago: 'now', at: 'Today', words: 'Words of the row itself', action: { label: 'Do it' } };

function mount(entry: Partial<NockerlInboxEntry>) {
  const heard: string[] = [];
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (next: Partial<NockerlInboxEntry>): void =>
    act(() => root!.render(<NockerlInbox entries={[{ ...ROW, ...next }]} firstOpen="snow" onArchive={() => {}} onOpenEach={(row, one) => void heard.push(`${row} ${one}`)} />));
  render(entry);
  const buttons = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('.nk-ibr__inside button')].filter((one) => !one.closest('[inert]'));
  const said = (): string[] => buttons().map((one) => one.getAttribute('aria-label') ?? one.textContent ?? '');
  const press = (label: string): void => act(() => buttons()[said().indexOf(label)]!.click());
  return { host, heard, render, said, press, count: (find: string): number => host.querySelectorAll(find).length, text: (): string => host.querySelector('.nk-ibr__inside')!.textContent ?? '' };
}

test('a screen reader hears of each one whether it is new, its name and when it came, and nothing of the line', () => {
  const { host, said, count } = mount({ each: reports(10) });
  expect(said()).toEqual(['New, Report 0, 0 hours', 'New, Report 1, 1 hours', ...[2, 3, 4, 5, 6, 7].map((i) => `Report ${i}, ${i} hours`), 'Show all 10: The snow report has failed', 'Archive']);
  expect(host.querySelector('.nk-ibe__list')!.getAttribute('aria-label')).toBe('The snow report has failed');
  expect([count('.nk-ibe__day[aria-hidden="true"]'), count('.nk-ibe__day')]).toEqual([1, 1]);
});

test('one opens at a time, and the app hears which one', () => {
  const { host, heard, press, text } = mount({ each: reports(4) });
  const open = (): string[] => [...host.querySelectorAll('.nk-ibe__head[aria-expanded="true"]')].map((one) => one.querySelector('.nk-ibe__name')!.textContent);
  expect(open()).toEqual([]);
  press('Report 2, 2 hours');
  expect([open(), text().includes('All about report 2')]).toEqual([['Report 2'], true]);
  press('New, Report 0, 0 hours');
  expect([open(), text().includes('All about report 2')]).toEqual([['Report 0'], false]);
  press('New, Report 0, 0 hours');
  expect([open(), heard]).toEqual([[], ['snow 2', 'snow 0']]);
});

test('one with nothing more to say cannot be opened, and one with only a button can', () => {
  let pressed = 0;
  const each = reports(3, (i) => (i === 0 ? { words: null } : i === 1 ? { words: null, action: { label: 'Open it', onSelect: () => void pressed++ } } : {}));
  const { said, press, text } = mount({ each });
  expect(said()).toEqual(['New, Report 1, 1 hours', 'Report 2, 2 hours', 'Archive']);
  // It says that this one is new, too.
  expect(text()).toStartWith('New, Report 0');
  press('New, Report 1, 1 hours');
  press('Open it');
  expect(pressed).toBe(1);
});

test('while the app still loads the words of one, there are three gray lines', () => {
  const { render, press, count, text } = mount({ each: reports(2, () => ({ words: undefined })) });
  press('New, Report 1, 1 hours');
  expect(count('.nk-ibe .nk-sk')).toBe(3);
  render({ each: reports(2) });
  expect([count('.nk-ibe .nk-sk'), text().includes('All about report 1')]).toEqual([0, true]);
});

test('the words and the button of the row itself stay away, also before the app knows what is in it', () => {
  const { render, said, text, count } = mount({ words: undefined, action: undefined });
  expect(count('.nk-sk')).toBe(3);
  render({ each: reports(2) });
  expect([count('.nk-sk'), count('.nk-ibe__one'), text().includes('Words of the row itself'), said().includes('Do it')]).toEqual([0, 2, false, false]);
});

test('"Show all" and "Show less"', () => {
  const { press, count, said } = mount({ each: reports(15) });
  press('Show all 15: The snow report has failed');
  expect(count('.nk-ibe__one')).toBe(15);
  press('Show less: The snow report has failed');
  expect([count('.nk-ibe__one'), said().at(-2)]).toEqual([8, 'Show all 15: The snow report has failed']);
});
