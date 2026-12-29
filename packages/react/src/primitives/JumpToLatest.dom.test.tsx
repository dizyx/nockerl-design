// The way back to the newest message: how many there are, for the eye and for a screen reader, and the rest is a plain button.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlJumpToLatest, type NockerlJumpToLatestProps } from './JumpToLatest.js';

const act = (React as unknown as { act: (run: () => void) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function show(props: NockerlJumpToLatestProps & React.RefAttributes<HTMLButtonElement> = {}): Promise<HTMLButtonElement> {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(<NockerlJumpToLatest {...props} />));
  return host.querySelector('button')!;
}

test('it says how many messages are new, and nothing when there are none', async () => {
  const said = async (props: NockerlJumpToLatestProps): Promise<(string | null)[]> => {
    const button = await show(props);
    return [button.textContent, button.getAttribute('aria-label')];
  };
  expect(await said({})).toEqual(['', 'Jump to latest']);
  expect(await said({ count: 0 })).toEqual(['', 'Jump to latest']);
  expect(await said({ count: 1 })).toEqual(['1', 'Jump to latest, 1 new message']);
  expect(await said({ count: 99 })).toEqual(['99', 'Jump to latest, 99 new messages']);
  // Whoever hears it gets the real number.
  expect(await said({ count: 100, label: 'To the end' })).toEqual(['99+', 'To the end, 100 new messages']);
  expect(await said({ count: 3, 'aria-label': 'Zum Ende, 3 neue' })).toEqual(['3', 'Zum Ende, 3 neue']);
});

test('where it stands and when it shows is up to the app', async () => {
  const ref = React.createRef<HTMLButtonElement>();
  let clicks = 0;
  const button = await show({ hidden: true, className: 'mine', style: { right: 8 }, onClick: () => clicks++, ref });
  await act(() => button.click());
  expect([button.hidden, button.type, button.classList.contains('mine'), button.classList.contains('nk-latest'), button.style.right, ref.current === button, clicks]).toEqual([true, 'button', true, true, '8px', true, 1]);
});
