// Several numbers and one slider: which one it belongs to, what counts as changed, and typing a number with the keys.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlNumberTiles, type NockerlNumber } from './NumberTiles.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

const NUMBERS: NockerlNumber[] = [
  { id: 'temperature', label: 'Temperature', own: 1, min: 0, max: 2, step: 0.05 },
  { id: 'seed', label: 'Seed', own: 0, min: 0, step: 1 },
  { id: 'top_k', label: 'Top K', own: -1, min: -1, max: 200, step: 1, off: -1 },
  { id: 'presence', label: 'Presence', own: 0, min: -2, max: 2, step: 0.1 },
];
async function show(before: Record<string, number> = {}) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: (string | [string, number])[] = [];
  function Numbers() {
    const [values, set] = useState(before);
    return (
      <NockerlNumberTiles
        label="Sampling"
        numbers={NUMBERS.map((one) => ({ ...one, value: values[one.id] }))}
        onChange={(id, value) => (heard.push([id, value]), set({ ...values, [id]: value }))}
        onReset={() => (heard.push('back'), set({}))}
      />
    );
  }
  await act(() => root!.render(<Numbers />));
  const said = () => [...host.querySelectorAll('[role=radio]')].map((tile) => tile.getAttribute('aria-label'));
  const tile = (name: string) => [...host.querySelectorAll<HTMLElement>('[role=radio]')].find((one) => one.textContent!.includes(name))!;
  const press = (key: string): Promise<void> => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
  const write = (text: string): Promise<void> =>
    act(() => {
      const field = host.querySelector('input')!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, text);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  return { host, heard, said, tile, press, write, slider: () => host.querySelector('[role=slider]')!, back: host.querySelector('.nk-nt__back')! };
}
const isAway = (back: Element): boolean => back.classList.contains('nk-nt__back--away');

test('it says which number is changed, and "All back" is only there then', async () => {
  const { heard, said, back, tile } = await show({ temperature: 0.6, presence: 0 });
  // One without both ends is not there.
  expect(said()).toEqual(['Temperature, 0.60, changed', 'Top K, off', 'Presence, 0.0']);
  expect(isAway(back)).toBe(false);
  await act(() => (back as HTMLElement).click());
  expect([heard, said()[0], isAway(back)]).toEqual([['back'], 'Temperature, 1.00', true]);
  expect(document.activeElement === tile('Temperature')).toBe(true);
});

test('a press chooses a number, and the slider belongs to that one', async () => {
  const { host, heard, tile, slider, press } = await show();
  const now = () => ['aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuetext'].map((what) => slider().getAttribute(what));
  expect(now()).toEqual(['Temperature', '0', '2', '1.00']);
  await act(() => tile('Top K').click());
  expect(now()).toEqual(['Top K', '-1', '200', 'off']);
  expect([...host.querySelectorAll('.nk-nt__slide > .nk-nt__name')].map((end) => end.textContent)).toEqual(['off', '200']);
  await act(() => (slider() as HTMLElement).focus());
  await press('ArrowRight');
  expect(heard).toEqual([['top_k', 0]]);
});

test('the arrows go from one number to the next, and around the end', async () => {
  const { host, tile, press } = await show();
  await act(() => tile('Temperature').focus());
  const seen: string[] = [];
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowLeft']) {
    await press(key);
    seen.push(document.activeElement!.getAttribute('aria-label')!.split(',')[0]!);
  }
  expect(seen).toEqual(['Top K', 'Presence', 'Temperature', 'Presence']);
  expect([...host.querySelectorAll<HTMLElement>('[role=radio]')].map(({ tabIndex }) => tabIndex)).toEqual([-1, -1, 0]);
});

test('a second press lets somebody type, and each key counts', async () => {
  const { host, heard, said, tile, press, write } = await show();
  await act(() => tile('Temperature').click());
  expect(host.querySelector('input')!.value).toBe('1.00');
  // A comma, more than there is, and nothing at all, which is what it was.
  for (const text of ['0', '0,', '0,73', '7', '']) await write(text);
  expect(heard).toEqual([['temperature', 0], ['temperature', 0.73], ['temperature', 2], ['temperature', 1]]);
  await write('0.5');
  await press('Enter');
  expect([host.querySelectorAll('input').length, said()[0], document.activeElement === tile('Temperature')]).toEqual([0, 'Temperature, 0.50, changed', true]);
});

test('Escape takes back what somebody has typed, and closes nothing around it', async () => {
  const { host, said, tile, press, write } = await show({ temperature: 0.6 });
  const closed: string[] = [];
  const listen = (event: Event) => void closed.push((event as KeyboardEvent).key);
  document.body.addEventListener('keydown', listen);
  await act(() => tile('Temperature').click());
  await write('1.5');
  expect(host.querySelector('[role=slider]')!.getAttribute('aria-valuetext')).toBe('1.50');
  await press('Escape');
  document.body.removeEventListener('keydown', listen);
  expect([said()[0], closed]).toEqual(['Temperature, 0.60, changed', []]);
});

test('"off" can be typed for a number that has it', async () => {
  const { heard, tile, write } = await show({ top_k: 40 });
  await act(() => tile('Top K').click());
  await act(() => tile('Top K').click());
  await write('Off');
  expect(heard).toEqual([['top_k', -1]]);
});
