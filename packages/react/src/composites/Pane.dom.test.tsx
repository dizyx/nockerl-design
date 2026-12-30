// The words at the top of a pane, what they lead to for a screen reader, and the way back from something that is open in there.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlIconButton } from '../primitives/IconButton.js';
import type { NockerlTool } from '../sessions.js';
import { NockerlPane, type NockerlPaneProps } from './Pane.js';

const act = (React as unknown as { act: (run: () => void) => Promise<void> }).act;
const PAGES: NockerlTool[] = [
  { id: 'tasks', label: 'Tasks', icon: <svg />, count: 5 },
  { id: 'files', label: 'Files', icon: <svg /> },
];
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
});
async function draw(props: Partial<NockerlPaneProps> = {}): Promise<HTMLElement> {
  root ??= createRoot(document.body.appendChild(document.createElement('div')));
  await act(() => root!.render(<NockerlPane pages={PAGES} open="tasks" children={(id) => `Page ${id}`} {...props} />));
  return document.querySelector<HTMLElement>('.nk-pane')!;
}
const words = (card: HTMLElement): string[] => [...card.querySelectorAll('[role="tab"]')].map((one) => `${one.textContent} ${one.getAttribute('aria-label')} ${one.getAttribute('aria-selected')} ${(one as HTMLElement).tabIndex}`);

test('a word leads to each page, and the open one says how many there are', async () => {
  const asked: string[] = [];
  const card = await draw({ onOpen: (id) => void asked.push(id) });
  expect([card.tagName, card.getAttribute('aria-label'), words(card)]).toEqual(['ASIDE', 'Tasks, Files', ['Tasks5 Tasks, 5 true 0', 'Files Files false -1']]);
  const body = card.querySelector<HTMLElement>('[role="tabpanel"]')!;
  const open = card.querySelector('[aria-selected="true"]')!;
  expect([body.textContent, open.getAttribute('aria-controls') === body.id, body.getAttribute('aria-labelledby') === open.id]).toEqual(['Page tasks', true, true]);
  await act(() => card.querySelector<HTMLElement>('[aria-selected="false"]')!.click());
  expect(asked).toEqual(['files']);
  await draw({ open: 'files' });
  expect([words(card), body.textContent]).toEqual([['Tasks Tasks, 5 false -1', 'Files Files true 0'], 'Page files']);
});

test('a single page has a heading, and nothing to choose from', async () => {
  const card = await draw({ pages: PAGES.slice(0, 1) });
  expect([card.querySelector('h2')!.textContent, words(card), card.querySelectorAll('[role="tabpanel"], button').length]).toEqual(['Tasks5', [], 0]);
});

test('something that is open in there leads back to its page', async () => {
  let back = 0;
  const card = await draw({ back: 'Tasks', onBack: () => (back += 1) });
  const way = card.querySelector('button')!;
  expect([words(card), way.getAttribute('aria-label'), way.textContent, card.querySelectorAll('[role="tabpanel"]').length]).toEqual([[], 'Back to Tasks', 'Tasks', 0]);
  await act(() => way.click());
  expect(back).toBe(1);
});

test('there is only an x when somebody can put it away, and the buttons of the app stand before it', async () => {
  let gone = 0;
  const buttons = (card: HTMLElement): (string | null)[] => [...card.querySelectorAll('button:not([role="tab"])')].map((one) => one.getAttribute('aria-label'));
  const plus = <NockerlIconButton icon={<svg />} label="A new task" onClick={() => undefined} />;
  expect(buttons(await draw({ actions: plus }))).toEqual(['A new task']);
  const card = await draw({ actions: plus, onDismiss: () => (gone += 1) });
  expect(buttons(card)).toEqual(['A new task', 'Close']);
  await act(() => card.querySelector<HTMLElement>('[aria-label="Close"]')!.click());
  expect(gone).toBe(1);
});
