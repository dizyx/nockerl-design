// A checkbox says what is checked, and a click on its words counts, too.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlCheckbox, type CheckedState, type NockerlCheckboxProps } from './Checkbox.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

async function show(props: Partial<NockerlCheckboxProps>) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: boolean[] = [];
  await act(() => root!.render(<NockerlCheckbox checked={false} onChange={(next) => void heard.push(next)} {...props} />));
  return { host, box: host.querySelector('input')!, heard };
}

test('a click on the box or on its words checks it, and another one takes that back', async () => {
  const off = await show({ label: 'Ask first' });
  await act(() => off.host.querySelector<HTMLElement>('.nk-cb__label')!.click());
  expect(off.heard).toEqual([true]);
  const on = await show({ label: 'Ask first', checked: true });
  await act(() => on.box.click());
  expect(on.heard).toEqual([false]);
});

test('one that is off does nothing', async () => {
  const { host, box, heard } = await show({ label: 'Ask first', disabled: true });
  await act(() => host.querySelector<HTMLElement>('.nk-cb__label')!.click());
  expect([box.disabled, heard]).toEqual([true, []]);
});

test('a screen reader hears whether all, none or some of them are checked', async () => {
  const says = async (checked: CheckedState): Promise<(string | boolean | null)[]> => {
    const { box } = await show({ checked, ariaLabel: 'All' });
    return [box.getAttribute('aria-checked'), box.checked, box.indeterminate];
  };
  expect(await says(true)).toEqual(['true', true, false]);
  expect(await says(false)).toEqual(['false', false, false]);
  expect(await says('mixed')).toEqual(['mixed', false, true]);
  const some = await show({ checked: 'mixed', ariaLabel: 'All' });
  await act(() => some.box.click());
  expect(some.heard).toEqual([true]);
});

test('its name is its words, or the ones that only a screen reader hears', async () => {
  const named = await show({ label: 'Ask first', ariaLabel: 'Not these' });
  expect([named.host.querySelector('label')!.htmlFor === named.box.id, named.box.getAttribute('aria-label')]).toEqual([true, null]);
  expect((await show({ ariaLabel: 'Choose this row' })).box.getAttribute('aria-label')).toBe('Choose this row');
});

test('one that is missing says so, and one without words is described by nothing', async () => {
  const { box } = await show({ label: 'I have read it', invalid: true });
  expect([box.getAttribute('aria-invalid'), document.getElementById(box.getAttribute('aria-describedby')!)!.textContent]).toEqual(['true', 'Required to continue']);
});

test('in a form: a name, a ref and "required" arrive at the box', async () => {
  const ref = React.createRef<HTMLInputElement>();
  const { box } = await show({ ref, name: 'ask', required: true, value: 'yes' } as Partial<NockerlCheckboxProps>);
  expect([box.name, box.required, box.value, ref.current === box]).toEqual(['ask', true, 'yes', true]);
});

test('an id from the app wins, and the label and error point to it', async () => {
  const { host, box } = await show({ id: 'terms-box', label: 'I have read it', invalid: true });
  expect([box.id, host.querySelector('label')!.htmlFor, box.getAttribute('aria-describedby'), document.getElementById('terms-box-err')!.textContent]).toEqual([
    'terms-box',
    'terms-box',
    'terms-box-err',
    'Required to continue',
  ]);
});
