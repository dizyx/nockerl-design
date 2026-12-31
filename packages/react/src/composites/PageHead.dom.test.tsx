// The words at the top of a page, what they lead to for a screen reader, and the title of a page that has no others. Where they stand is in pictures/page-head.browser.ts.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { NockerlPageWord } from '../behaviors/PaneHead.js';
import { NockerlPageHead, type NockerlPageHeadProps } from './PageHead.js';

const act = (React as unknown as { act: (run: () => void) => Promise<void> }).act;
const PAGES: NockerlPageWord[] = [{ id: 'nodes', label: 'Cluster', count: 6 }, { id: 'servers', label: 'Servers', count: 3 }, { id: 'domains', label: 'Domains' }];
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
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
  await act(() => way.click());
  expect(back).toBe(1);
});
