// One dot for each page: a click goes there, and a screen reader hears where one is.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlPageDots } from './PageDots.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

test('a click on a dot goes to its page, and only the page where one is says so', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: number[] = [];
  await act(() => root!.render(<NockerlPageDots page={1} count={3} onChange={(page) => void heard.push(page)} label="Steps" />));
  const dots = [...host.querySelectorAll('button')];
  await act(() => dots[2]!.click());
  await act(() => dots[0]!.click());
  expect(heard).toEqual([2, 0]);
  expect([host.firstElementChild!.getAttribute('role'), host.firstElementChild!.getAttribute('aria-label')]).toEqual(['group', 'Steps, 2 of 3']);
  expect(dots.map((dot) => [dot.getAttribute('aria-label'), dot.getAttribute('aria-current')])).toEqual([['Go to page 1 of 3', null], ['Go to page 2 of 3', 'true'], ['Go to page 3 of 3', null]]);
});
