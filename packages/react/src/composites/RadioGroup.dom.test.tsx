// One of several: with a click, with the arrow keys, and what a screen reader hears about it.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlRadioGroup, type NockerlRadioGroupProps } from './RadioGroup.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

const OPTIONS = [
  { value: 'cloud', label: 'Cloud' },
  { value: 'both', label: 'Both', disabled: true },
  { value: 'local', label: 'Local', description: 'On your own machines' },
];
async function show(props: Partial<NockerlRadioGroupProps> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: string[] = [];
  function Group() {
    const [value, setValue] = useState(props.value ?? 'cloud');
    return <NockerlRadioGroup label="Engine" options={OPTIONS} {...props} value={value} onChange={(next) => (heard.push(next), setValue(next))} />;
  }
  await act(() => root!.render(<Group />));
  const radios = [...host.querySelectorAll('input')];
  const press = (key: string): Promise<void> => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
  return { host, group: host.querySelector('[role=radiogroup]')!, radios, heard, press, focused: () => (document.activeElement as HTMLInputElement).value };
}

test('a click on an option or on its words chooses it', async () => {
  const { host, radios, heard } = await show();
  await act(() => host.querySelector<HTMLElement>('.nk-ro__desc')!.click());
  await act(() => radios[0]!.click());
  expect(heard).toEqual(['local', 'cloud']);
});

test('one that is off is out of reach', async () => {
  const { host, radios, heard } = await show();
  await act(() => [...host.querySelectorAll<HTMLElement>('.nk-ro__label')][1]!.click());
  expect([radios.map((radio) => radio.disabled), heard]).toEqual([[false, true, false], []]);
});

test('the arrow keys choose the next one, leave out what is off, and begin again at the end', async () => {
  const { radios, heard, press, focused } = await show();
  await act(() => radios[0]!.focus());
  for (const key of ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft']) await press(key);
  expect(heard).toEqual(['local', 'cloud', 'local', 'cloud']);
  expect(focused()).toBe('cloud');
});

test('Tab goes to the chosen one, and to the first that can be chosen when there is none', async () => {
  const reach = async (value: string): Promise<string[]> => (await show({ value })).radios.filter((radio) => radio.tabIndex === 0).map((radio) => radio.value);
  expect(await reach('local')).toEqual(['local']);
  expect(await reach('')).toEqual(['cloud']);
  expect(await reach('both')).toEqual(['cloud']);
});

test('a screen reader hears what it is about, what is chosen and what is missing', async () => {
  const named = (element: Element, attribute: string): string | undefined => document.getElementById(element.getAttribute(attribute) ?? '')?.textContent;
  const { group, radios } = await show({ value: 'local' });
  expect([named(group, 'aria-labelledby'), radios.map((radio) => radio.getAttribute('aria-checked')), group.hasAttribute('aria-invalid')]).toEqual(['Engine', ['false', 'false', 'true'], false]);
  const missing = await show({ value: '', invalid: true });
  expect([missing.group.getAttribute('aria-invalid'), named(missing.group, 'aria-describedby')]).toEqual(['true', '!Select an option to continue']);
});
