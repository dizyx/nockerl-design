// What a click and the arrow keys do in a list of pages. How it looks is in the pictures.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlPagination } from './Pagination.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
});

/** A list of 24 pages, and every page that somebody has asked for. */
function mount(first: number) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const asked: number[] = [];
  const List = () => {
    const [page, setPage] = React.useState(first);
    return <NockerlPagination page={page} pageCount={24} onChange={(next) => (asked.push(next), setPage(next))} />;
  };
  act(() => root!.render(<List />));
  const cell = (name: string): HTMLButtonElement => host.querySelector(`button[aria-label="${name}"]`)!;
  return {
    asked,
    cell,
    click: (name: string) => act(() => (cell(name).focus(), cell(name).click())),
    press: (key: string) => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))),
    open: () => [...host.querySelectorAll('[aria-current="page"]')].map((one) => one.getAttribute('aria-label')),
  };
}

test('the open page is the only one with an outline, and pressing it does nothing', () => {
  const { asked, cell, click, open } = mount(2);
  expect([open(), cell('Page 2, current page').className.includes('nk-pg__cell--open')]).toEqual([['Page 2, current page'], true]);
  click('Page 2, current page');
  expect(asked).toEqual([]);
  expect(cell('Go to page 3').className).not.toContain('nk-pg__cell--open');
});

test('after a click on a page the arrow keys go on from there, and the focus goes along', () => {
  const { asked, click, open, press } = mount(2);
  click('Go to page 3');
  expect([open(), document.activeElement!.getAttribute('aria-label')]).toEqual([['Page 3, current page'], 'Page 3, current page']);
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'ArrowRight', 'Home', 'ArrowLeft']) press(key);
  expect(asked).toEqual([3, 4, 5, 4, 24, 1]);
  // The button where it began is long gone by then.
  press('End');
  expect([open(), document.activeElement!.getAttribute('aria-label')]).toEqual([['Page 24, current page'], 'Page 24, current page']);
});
