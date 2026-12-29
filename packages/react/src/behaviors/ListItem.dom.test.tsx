// What a screen reader hears about a row: only one that can be chosen says whether it is.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlListItem, type NockerlListItemProps } from './ListItem.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

/** The button of a row with these options. */
async function row(props: Partial<NockerlListItemProps>): Promise<HTMLButtonElement> {
  await act(() => root?.unmount());
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(() => root!.render(<NockerlListItem primary="Theme" {...props} />));
  return host.querySelector('button')!;
}
const says = (button: HTMLButtonElement): (string | null)[] => [button.getAttribute('aria-pressed'), button.getAttribute('aria-expanded')];

test('a row that only leads somewhere says nothing about being chosen', async () => {
  const button = await row({ chevron: true, onSelect: () => undefined });
  expect(says(button)).toEqual([null, null]);
  expect(button.classList.contains('nk-li--selected')).toBe(false);
});

test('a row that can be chosen says whether it is', async () => {
  expect(says(await row({ selected: false }))).toEqual(['false', null]);
  const chosen = await row({ selected: true });
  expect(says(chosen)).toEqual(['true', null]);
  expect(chosen.querySelectorAll('.nk-li__check').length).toBe(1);
});

test('a row that opens says whether it is open, and nothing else', async () => {
  expect(says(await row({ expandable: true, details: 'More' }))).toEqual([null, 'false']);
  expect(says(await row({ expandable: true, expanded: true, selected: true, details: 'More' }))).toEqual([null, 'true']);
});
