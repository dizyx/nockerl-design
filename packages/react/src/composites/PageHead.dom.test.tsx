// The words at the top of a page, what they lead to for a screen reader, the title of a page that has no others, and a search. Where they stand and how the
// search moves is in pictures/page-head.browser.ts.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { NockerlPageWord } from '../behaviors/PaneHead.js';
import { NockerlPageHead, type NockerlPageHeadProps } from './PageHead.js';

const act = (React as unknown as { act: (run: () => void) => Promise<void> }).act;
const PAGES: NockerlPageWord[] = [{ id: 'nodes', label: 'Cluster', count: 6 }, { id: 'servers', label: 'Servers', count: 3 }, { id: 'domains', label: 'Domains' }];
let root: Root | undefined;
const { matchMedia } = window;
beforeEach(() => void (window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia));
afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  window.matchMedia = matchMedia;
});
async function draw(props: Partial<NockerlPageHeadProps> = {}): Promise<HTMLElement> {
  root ??= createRoot(document.body.appendChild(document.createElement('div')));
  await act(() => root!.render(<NockerlPageHead pages={PAGES} open="servers" {...props} />));
  return document.querySelector<HTMLElement>('.nk-pgh')!;
}
const words = (head: HTMLElement): string[] => [...head.querySelectorAll<HTMLElement>('[role="tab"]')].map((one) => `${one.textContent} ${one.getAttribute('aria-label')} ${one.getAttribute('aria-selected')} ${one.tabIndex}`);

test('a word leads to each page, and only the open one shows how many there are', async () => {
  const asked: string[] = [];
  const head = await draw({ onOpen: (id) => void asked.push(id) });
  expect(words(head)).toEqual(['Cluster Cluster, 6 false -1', 'Servers3 Servers, 3 true 0', 'Domains Domains false -1']);
  expect(head.querySelectorAll('h1, h2').length).toBe(0);
  await act(() => head.querySelectorAll<HTMLElement>('[role="tab"]')[2]!.click());
  expect(asked).toEqual(['domains']);
});

test('a screen reader finds the page below, when the app says where it is, and the page finds its word', async () => {
  const open = (head: HTMLElement): HTMLElement => head.querySelector<HTMLElement>('[aria-selected="true"]')!;
  const head = await draw({ bodyId: 'machines' });
  expect([open(head).getAttribute('aria-controls'), open(head).id]).toEqual(['machines', 'machines-servers']);
  expect(open(await draw()).hasAttribute('aria-controls')).toBe(false);
});

test('a page without any others has a title, and nothing to click', async () => {
  const head = await draw({ pages: [{ id: 'tasks', label: 'Tasks', count: 24 }], open: 'tasks' });
  expect([head.querySelector('h1')!.textContent, words(head), head.querySelectorAll('button').length]).toEqual(['Tasks24', [], 0]);
});

test('something that is open on the page leads back to it, and the buttons of the app stay', async () => {
  let back = 0;
  const head = await draw({ back: 'Servers', onBack: () => (back += 1), actions: <span id="plus">+</span> });
  const way = head.querySelector('button')!;
  expect([words(head), way.getAttribute('aria-label'), way.textContent, !!head.querySelector('.nk-pnh__end #plus')]).toEqual([[], 'Back to Servers', 'Servers', true]);
  expect([head.classList.contains('nk-pgh--titled'), head.querySelectorAll('h1').length]).toEqual([false, 0]);
  await act(() => way.click());
  expect(back).toBe(1);
});

test('with back and title, the title is the h1 on its own line, and without back it draws nothing', async () => {
  let back = 0;
  // Without back, title draws nothing on multi-page or single-page heads.
  const multi = await draw({ title: 'Projects' });
  expect([multi.classList.contains('nk-pgh--titled'), multi.querySelectorAll('h1').length, words(multi).length]).toEqual([false, 0, 3]);
  const single = await draw({ pages: [{ id: 'tasks', label: 'Tasks' }], open: 'tasks', title: 'Ignored' });
  expect([single.classList.contains('nk-pgh--titled'), single.querySelector('h1')!.textContent]).toEqual([false, 'Tasks']);
  // Empty title with back draws nothing extra.
  const empty = await draw({ back: 'Settings', title: '' });
  expect([empty.classList.contains('nk-pgh--titled'), empty.querySelectorAll('h1').length]).toEqual([false, 0]);
  // With back and title, the title is the h1, and back + actions + search stay on the first line.
  const head = await draw({ back: 'Settings', title: 'Projects', onBack: () => (back += 1), actions: <span id="plus">+</span>, onSearch: () => {} });
  const h1 = head.querySelector('h1.nk-pgh__title')!;
  const row = head.querySelector('.nk-pnh')!;
  expect([head.classList.contains('nk-pgh--titled'), head.querySelectorAll('h1').length, h1.textContent]).toEqual([true, 1, 'Projects']);
  expect([!!row.querySelector('.nk-pnh__back'), !!row.querySelector('.nk-hs__find'), !!row.querySelector('.nk-pnh__end #plus')]).toEqual([true, true, true]);
  expect(row.contains(h1)).toBe(false);
  await act(() => row.querySelector<HTMLButtonElement>('.nk-pnh__back')!.click());
  expect(back).toBe(1);
});

test('a search is there only when the app can do it, and it takes the words and the buttons out of the way', async () => {
  const actions = <span id="plus">+</span>;
  const asleep = (head: HTMLElement): string[] => [...head.querySelectorAll('[inert]')].map((one) => one.className);
  const labels = (head: HTMLElement): (string | null)[] => [...head.querySelectorAll('button:not([role]), input')].map((one) => one.getAttribute('aria-label'));
  // Without a way to say something to the app, the words have no effect.
  const none = await draw({ actions, search: 'north' });
  expect([labels(none), asleep(none)]).toEqual([[], []]);
  const onSearch = (): void => {};
  expect(labels(await draw({ actions, onSearch, search: undefined }))).toEqual(['Search']);
  const head = await draw({ actions, onSearch, search: 'north', searchLabel: 'Search in all servers' });
  const field = head.querySelector('input')!;
  expect([labels(head), field.type, field.value]).toEqual([['Search in all servers', 'Search in all servers', 'Close the search'], 'search', 'north']);
  expect(asleep(head).map((one) => one.split(' ').at(-1)!)).toEqual(['nk-pnh__words', 'nk-hs__find', 'nk-pnh__end']);
  for (const other of [{ back: 'Servers' }, { pages: PAGES.slice(0, 1), open: 'nodes' }]) expect(asleep(await draw({ ...other, actions, onSearch, search: '' })).length).toBe(3);
});

test('the app hears each letter and the end, and somebody who has gone elsewhere stays there', async () => {
  const heard: (string | undefined)[] = [];
  const onSearch = (search: string | undefined): void => void heard.push(search);
  const other = document.body.appendChild(document.createElement('button'));
  const head = await draw({ onSearch });
  const find = head.querySelector<HTMLElement>('.nk-hs__find')!;
  await act(() => find.click());
  await draw({ onSearch, search: '' });
  const field = head.querySelector('input')!;
  expect(document.activeElement === field).toBe(true);
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, 'no');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const key = (name: string, isComposing = false) => act(() => void field.dispatchEvent(new KeyboardEvent('keydown', { key: name, isComposing, bubbles: true, cancelable: true })));
  await key('Escape', true);
  await key('Enter');
  expect(heard).toEqual(['', 'no']);
  await key('Escape');
  await act(() => head.querySelector<HTMLElement>('[aria-label="Close the search"]')!.click());
  expect(heard).toEqual(['', 'no', undefined, undefined]);
  await draw({ onSearch });
  expect([document.activeElement === find, head.querySelectorAll('input, [inert]').length]).toEqual([true, 0]);
  await draw({ onSearch, search: '' });
  other.focus();
  await draw({ onSearch });
  expect(document.activeElement === other).toBe(true);
});
