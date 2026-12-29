// A button that has only an icon: its name, and what a click does.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlIconButton, type NockerlIconButtonProps } from './IconButton.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

async function show(props: Partial<NockerlIconButtonProps> = {}): Promise<HTMLButtonElement> {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(<NockerlIconButton icon={<svg />} label="Search" {...props} />));
  return host.querySelector('button')!;
}

test('its label is its name, and a screen reader does not hear the icon', async () => {
  const button = await show();
  expect([button.getAttribute('aria-label'), button.querySelector('svg')!.parentElement!.getAttribute('aria-hidden'), button.type]).toEqual(['Search', 'true', 'button']);
});

test('a click arrives with its event, unless the button is off', async () => {
  const heard: string[] = [];
  const onClick = (event: React.MouseEvent): void => void heard.push(event.type);
  const on = await show({ onClick });
  await act(() => on.click());
  const off = await show({ onClick, disabled: true });
  await act(() => off.click());
  expect([heard, off.disabled]).toEqual([['click'], true]);
});

test('only one that stays on says whether it is', async () => {
  expect((await show()).hasAttribute('aria-pressed')).toBe(false);
  expect((await show({ pressed: false })).getAttribute('aria-pressed')).toBe('false');
  expect((await show({ pressed: true })).getAttribute('aria-pressed')).toBe('true');
});

test('a part that opens something with it gets its ref, and can say so', async () => {
  const ref = React.createRef<HTMLButtonElement>();
  const button = await show({ ref, 'aria-haspopup': 'menu', 'aria-expanded': true, className: 'mine', size: 32, style: { opacity: 0.5 } } as Partial<NockerlIconButtonProps>);
  expect([ref.current === button, button.getAttribute('aria-haspopup'), button.getAttribute('aria-expanded'), button.classList.contains('mine')]).toEqual([true, 'menu', 'true', true]);
  expect([parseInt(button.style.width), parseInt(button.style.height), button.style.opacity]).toEqual([32, 32, '0.5']);
});
