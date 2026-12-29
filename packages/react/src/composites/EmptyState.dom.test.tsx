// Where nothing is: a screen reader hears what is missing, and only what an app gives it stands there.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlEmptyState, type NockerlEmptyStateProps } from './EmptyState.js';

const act = (React as unknown as { act: (run: () => void) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function show(props: NockerlEmptyStateProps & React.RefAttributes<HTMLDivElement>): Promise<HTMLElement> {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(<NockerlEmptyState {...props} />));
  return host.firstElementChild as HTMLElement;
}

test('a screen reader hears the title, the text and the buttons, and not the icon', async () => {
  const place = await show({ icon: <svg />, title: 'No matches', description: 'Try a different search.', actions: <NockerlButton text="Clear" /> });
  expect([place.getAttribute('role'), place.textContent, place.querySelector('svg')!.closest('[aria-hidden=true]') !== null]).toEqual(['status', 'No matchesTry a different search.Clear', true]);
  // A heading of its own would be one too many on somebody's page.
  expect(place.querySelectorAll('h1, h2, h3, h4, h5, h6').length).toBe(0);
});

test('only what an app gives it stands there', async () => {
  const place = await show({ title: 'Nothing to do' });
  expect(place.querySelectorAll('*').length).toBe(2);
});

test('what an app gives besides goes to the element around it', async () => {
  const ref = React.createRef<HTMLDivElement>();
  const place = await show({ title: 'No files', id: 'files', className: 'mine', role: 'note', style: { minHeight: 300 }, ref });
  expect([place.id, place.classList.contains('mine'), place.classList.contains('nk-es'), place.getAttribute('role'), place.style.minHeight, ref.current === place]).toEqual(['files', true, true, 'note', '300px', true]);
});
