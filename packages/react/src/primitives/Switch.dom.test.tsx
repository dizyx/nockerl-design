// The words beside a switch, and its name for a screen reader.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlSwitch, type NockerlSwitchProps } from './Switch.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

async function show(props: Partial<NockerlSwitchProps>) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const heard: boolean[] = [];
  await act(() => root!.render(<NockerlSwitch checked={false} onChange={(next) => void heard.push(next)} {...props} />));
  return { host, control: host.querySelector('button')!, heard };
}

test('a label stands beside the switch and is its name', async () => {
  const { host, control } = await show({ label: 'Push', description: 'Alerts' });
  const label = host.querySelector('label')!;
  expect([label.textContent, label.htmlFor]).toEqual(['Push', control.id]);
  expect(control.hasAttribute('aria-label')).toBe(false);
  expect(document.getElementById(control.getAttribute('aria-describedby')!)!.textContent).toBe('Alerts');
});

test('a click on the words switches, too, unless the switch is disabled', async () => {
  const on = await show({ label: 'Push' });
  await act(() => on.host.querySelector('label')!.click());
  expect(on.heard).toEqual([true]);
  await act(() => root!.unmount());
  const off = await show({ label: 'Push', disabled: true });
  await act(() => off.host.querySelector('label')!.click());
  expect(off.heard).toEqual([]);
});

test('without a label there is only the switch', async () => {
  const { host, control } = await show({ ariaLabel: 'Push', className: 'mine', style: { opacity: 0.5 } });
  expect(host.firstElementChild === control).toBe(true);
  expect([control.getAttribute('aria-label'), control.classList.contains('mine'), control.style.opacity]).toEqual(['Push', true, '0.5']);
  expect([control.hasAttribute('id'), control.hasAttribute('aria-describedby')]).toEqual([false, false]);
});

test('className and style belong to the row, and everything else to the switch', async () => {
  const { host, control } = await show({ label: 'Push', className: 'mine', style: { opacity: 0.5 }, id: 'it', title: 'T' });
  const row = host.firstElementChild as HTMLElement;
  expect([row.className, row.style.opacity]).toEqual(['nk-sw-row mine', '0.5']);
  expect([control.id, control.title, control.classList.contains('mine'), control.style.opacity]).toEqual(['it', 'T', false, '']);
});
