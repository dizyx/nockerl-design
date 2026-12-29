// A chip can be chosen, and one with an X can be taken away, without the one doing the other.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlChip, type NockerlChipProps } from './Chip.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

async function show(props: Partial<NockerlChipProps> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: string[] = [];
  await act(() => root!.render(<NockerlChip text="Running" onClick={() => void heard.push('chosen')} {...props} />));
  return { host, chip: host.firstElementChild as HTMLElement, x: host.querySelector<HTMLElement>('.nk-chip__x')!, heard };
}
const press = (element: HTMLElement, key: string): Promise<void> => act(() => void element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));

test('a click chooses it, and a screen reader hears whether it is chosen', async () => {
  const off = await show({ selected: false });
  await act(() => off.chip.click());
  expect([off.heard, off.chip.tagName, off.chip.getAttribute('aria-pressed')]).toEqual([['chosen'], 'BUTTON', 'false']);
  expect((await show({ selected: true })).chip.getAttribute('aria-pressed')).toBe('true');
});

test('only one that somebody can choose is pressed or not', async () => {
  const pressed = async (props: Partial<NockerlChipProps>): Promise<string | null> => (await show(props)).chip.getAttribute('aria-pressed');
  const onRemove = (): void => undefined;
  // With nothing but an X, also when it is filled.
  expect([await pressed({ onClick: undefined, onRemove }), await pressed({ onClick: undefined, onRemove, selected: true })]).toEqual([null, null]);
  // One that only does something.
  expect(await pressed({})).toBeNull();
  expect([await pressed({ onRemove, selected: false }), await pressed({ onClick: undefined, disabled: true, selected: true })]).toEqual(['false', 'true']);
});

test('the X takes it away and does not choose it, with the mouse and with the keyboard', async () => {
  const taken: string[] = [];
  const { x, heard } = await show({ onRemove: () => void taken.push('gone') });
  await act(() => x.click());
  await press(x, 'Enter');
  await press(x, ' ');
  await press(x, 'a');
  expect([taken, heard]).toEqual([['gone', 'gone', 'gone'], []]);
  expect([x.getAttribute('role'), x.getAttribute('aria-label'), x.tabIndex]).toEqual(['button', 'Remove Running', 0]);
});

test('one that is off cannot be chosen, and not be taken away either', async () => {
  const taken: string[] = [];
  for (const token of [false, true]) {
    const { chip, x, heard } = await show({ disabled: true, token, onRemove: () => void taken.push('gone') });
    await act(() => chip.click());
    await act(() => x.click());
    await press(x, 'Enter');
    expect([heard, taken, x.tabIndex, x.getAttribute('aria-disabled')]).toEqual([[], [], -1, 'true']);
  }
});

test('in a field it is no button, so that one can stand in another button', async () => {
  const { host, chip } = await show({ token: true, onRemove: () => undefined });
  expect([chip.tagName, host.querySelectorAll('button').length, chip.hasAttribute('aria-pressed')]).toEqual(['SPAN', 0, false]);
});
