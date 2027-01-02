// Filtering, accent folding, ranking, grouping, keyboard, chips, ARIA, announcements, and single/multi types for NockerlCombobox.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { ANNOUNCEMENTS } from '../announce.js';
import { NockerlCombobox, type NockerlComboboxOption, type NockerlComboboxProps } from './Combobox.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

const OPTIONS: readonly NockerlComboboxOption[] = [
  { value: 'm-pine', label: 'Mountain pine', secondary: 'North ridge conifer', group: 'Trees', status: 'success' },
  { value: 'p-cone', label: 'Pine cone', secondary: 'Dry seed', group: 'Trees', status: 'info' },
  { value: 'dead', label: 'Dead spruce', secondary: 'Cleared last winter', group: 'Trees', status: 'error', disabled: true },
  { value: 'uber', label: 'Überwinterung', secondary: 'Frost care', group: 'Care', status: 'warning' },
  { value: 'mint', label: 'Café mint', secondary: 'South garden bed', group: 'Herbs', status: 'idle' },
  { value: 'sage', label: 'Sage', secondary: 'Pine companion herb', group: 'Herbs' },
];

async function showSingle(props: Partial<NockerlComboboxProps<false>> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: string[] = [];
  function Demo() {
    const [value, setValue] = useState<string | null>(props.value ?? null);
    return (
      <NockerlCombobox
        label="Plant"
        options={OPTIONS}
        {...props}
        value={value}
        onChange={(next) => {
          heard.push(next);
          setValue(next);
        }}
      />
    );
  }
  await act(() => root!.render(<Demo />));
  const input = host.querySelector<HTMLInputElement>('input[role=combobox]')!;
  const well = host.querySelector<HTMLElement>('.nk-well')!;
  const write = (text: string): Promise<void> =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  const press = async (...keys: string[]): Promise<KeyboardEvent> => {
    let last!: KeyboardEvent;
    for (const key of keys) {
      last = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      await act(() => void input.dispatchEvent(last));
    }
    return last;
  };
  return {
    host,
    input,
    well,
    heard,
    write,
    press,
    open: () => host.querySelectorAll('.nk-above:not([inert]) [role=listbox]').length === 1,
    rows: () => [...host.querySelectorAll<HTMLElement>('[role=option]')],
    at: () => document.getElementById(input.getAttribute('aria-activedescendant') ?? '')?.querySelector('.nk-opt__primary')?.textContent,
  };
}

async function showMulti(props: Partial<NockerlComboboxProps<true>> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: string[][] = [];
  function Demo() {
    const [value, setValue] = useState<readonly string[]>(props.value ?? []);
    return (
      <NockerlCombobox
        label="Tags"
        options={OPTIONS}
        multiple
        {...props}
        value={value}
        onChange={(next) => {
          heard.push(next);
          setValue(next);
        }}
      />
    );
  }
  await act(() => root!.render(<Demo />));
  const input = host.querySelector<HTMLInputElement>('input[role=combobox]')!;
  const well = host.querySelector<HTMLElement>('.nk-well')!;
  const write = (text: string): Promise<void> =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  const press = async (...keys: string[]): Promise<void> => {
    for (const key of keys) {
      await act(() => void input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
    }
  };
  return {
    host,
    input,
    well,
    heard,
    write,
    press,
    open: () => host.querySelectorAll('.nk-above:not([inert]) [role=listbox]').length === 1,
    rows: () => [...host.querySelectorAll<HTMLElement>('[role=option]')],
    chips: () => [...host.querySelectorAll<HTMLElement>('.nk-chip--token')],
  };
}

test('typing filters label and secondary without case or accents, highlights matches, and ranks prefix first', async () => {
  const { well, write, rows } = await showSingle();
  await act(() => well.click());
  await write('pine');
  expect(rows().map((r) => r.querySelector('.nk-opt__primary')?.textContent)).toEqual(['Pine cone', 'Mountain pine', 'Sage']);
  expect(rows()[0]!.querySelector('.nk-opt__primary mark')?.textContent).toBe('Pine');
  expect(rows()[2]!.querySelector('.nk-opt__secondary mark')?.textContent).toBe('Pine');

  await write('uber');
  expect(rows().map((r) => r.querySelector('.nk-opt__primary')?.textContent)).toEqual(['Überwinterung']);
  expect(rows()[0]!.querySelector('.nk-opt__primary mark')?.textContent).toBe('Über');
});

test('grouped mode keeps groups in their original order', async () => {
  const { host, well, write, rows } = await showSingle({ grouped: true });
  await act(() => well.click());
  await write('pine');
  expect([...host.querySelectorAll('.nk-cmb__group')].map((h) => h.textContent)).toEqual(['Trees', 'Herbs']);
  expect(rows().map((r) => r.querySelector('.nk-opt__primary')?.textContent)).toEqual(['Pine cone', 'Mountain pine', 'Sage']);
});

test('no matches shows quiet "No matches" and loading shows a ring in the field and says so in the list', async () => {
  const { host, well, write } = await showSingle();
  await act(() => well.click());
  await write('zzzz');
  expect(host.querySelector('.nk-cmb__empty')?.textContent).toBe('No matches');

  const busy = await showSingle({ options: [], loading: true });
  expect([busy.input.getAttribute('aria-busy'), busy.host.querySelector('.nk-spin') !== null]).toEqual(['true', true]);
  await act(() => busy.well.click());
  expect(busy.host.querySelector('.nk-cmb__empty')?.textContent).toBe('Loading…');
});

test('leaving without choosing restores the previous selection and discards unmatched text', async () => {
  const { input, well, write, open, heard } = await showSingle({ value: 'mint' });
  expect(input.value).toBe('Café mint');
  await act(() => well.click());
  await write('unmatched text');
  expect([open(), input.value]).toEqual([true, 'unmatched text']);
  await act(() => input.blur());
  expect([open(), input.value, heard]).toEqual([false, 'Café mint', []]);
  // Reopening starts with an empty query, never the discarded text.
  await act(() => well.click());
  expect(input.value).toBe('');

  const multi = await showMulti({ value: ['mint'] });
  await act(() => multi.well.click());
  await multi.write('stale query');
  await act(() => multi.input.blur());
  expect([multi.open(), multi.input.value]).toEqual([false, '']);
});

test('arrows open and navigate skipping disabled, Enter chooses, Escape closes only the list, Tab leaves without choosing, Home and End stay in the text', async () => {
  const { input, press, open, at, heard, write } = await showSingle({ value: 'p-cone' });
  await press('ArrowDown');
  expect([open(), at()]).toEqual([true, 'Pine cone']);
  // Next after Pine cone skips disabled Dead spruce and lands on Überwinterung.
  await press('ArrowDown');
  expect(at()).toBe('Überwinterung');
  await press('Enter');
  expect([heard, open(), input.value]).toEqual([['uber'], false, 'Überwinterung']);

  // Escape closes only the list; parent does not hear it while open, and hears it when closed.
  const parentHeard: string[] = [];
  const onParent = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') parentHeard.push('parent');
  };
  document.body.addEventListener('keydown', onParent);
  try {
    await press('ArrowDown');
    expect(open()).toBe(true);
    await press('Escape');
    expect([open(), parentHeard, input.value]).toEqual([false, [], 'Überwinterung']);
    await press('Escape');
    expect(parentHeard).toEqual(['parent']);
  } finally {
    document.body.removeEventListener('keydown', onParent);
  }

  // Tab closes and takes nothing.
  await press('ArrowDown', 'ArrowDown', 'Tab');
  expect([open(), heard]).toEqual([false, ['uber']]);

  // Home and End are not prevented so they move the caret inside the input.
  await press('ArrowDown');
  await write('pine');
  const home = await press('Home');
  const end = await press('End');
  expect([home.defaultPrevented, end.defaultPrevented]).toEqual([false, false]);
});

test('multiple mode shows removable chips, keeps list open after each choice, and Backspace on empty input removes the last chip', async () => {
  const { host, input, well, write, press, open, rows, chips, heard } = await showMulti({ value: ['p-cone', 'mint'] });
  expect(chips().map((c) => c.querySelector('.nk-chip__x')?.getAttribute('aria-label'))).toEqual(['Remove Pine cone', 'Remove Café mint']);

  // Clicking a chip's remove button removes that chip.
  const removeFirst = host.querySelector<HTMLElement>('[aria-label="Remove Pine cone"]')!;
  await act(() => removeFirst.click());
  expect([heard.at(-1), chips().length]).toEqual([['mint'], 1]);

  // Picking an option keeps the list open and appends the chip.
  await act(() => well.click());
  await write('uber');
  await act(() => rows()[0]!.click());
  expect([open(), input.value, heard.at(-1), chips().length]).toEqual([true, '', ['mint', 'uber'], 2]);
  // All entries are there again, and the keyboard stays on the one that was chosen.
  expect([rows().length > 1, input.getAttribute('aria-activedescendant')?.endsWith('-opt-uber')]).toEqual([true, true]);

  // Backspace in an empty input removes the last chip.
  await press('Backspace');
  expect([heard.at(-1), chips().length]).toEqual([['mint'], 1]);
});

test('ARIA attributes match combobox-with-listbox and match count is announced when typing stops', async () => {
  const { host, input, well, write } = await showSingle({ errorText: 'Pick a plant', required: true });
  const label = host.querySelector('label')!;
  expect([
    label.htmlFor === input.id,
    input.getAttribute('role'),
    input.getAttribute('aria-autocomplete'),
    input.getAttribute('aria-haspopup'),
    input.getAttribute('aria-expanded'),
    input.getAttribute('aria-required'),
    input.getAttribute('aria-invalid'),
    document.getElementById(input.getAttribute('aria-describedby') ?? '')?.textContent,
  ]).toEqual([true, 'combobox', 'list', 'listbox', 'false', 'true', 'true', 'Pick a plant']);

  await act(() => well.click());
  const list = host.querySelector('[role=listbox]')!;
  expect([input.getAttribute('aria-expanded'), input.getAttribute('aria-controls') === list.id, list.getAttribute('aria-labelledby') === label.id]).toEqual([
    'true',
    true,
    true,
  ]);

  // Rapid typing does not announce immediately; pausing announces the count.
  await write('pi');
  await write('pin');
  await write('pine');
  const live = document.getElementById(ANNOUNCEMENTS)!;
  expect(live.textContent).toBe('');
  await new Promise((r) => setTimeout(r, 360));
  expect(live.textContent).toContain('3 matches');
});

test('disabled combobox ignores clicks and keys, and server render sends no list', async () => {
  const off = await showSingle({ value: 'mint', disabled: true });
  await act(() => off.well.click());
  await off.press('ArrowDown', 'Enter');
  expect([off.input.disabled, off.open(), off.heard]).toEqual([true, false, []]);

  const html = renderToString(<NockerlCombobox label="Plant" options={OPTIONS} value="mint" onChange={() => {}} />);
  expect([html.includes('Café mint'), html.includes('role="listbox"'), html.includes('popover=')]).toEqual([true, false, false]);
});

// Type-level verification: single and multiple forms cannot mix value or onChange shapes.
export function _typeChecks() {
  const okSingle = <NockerlCombobox label="Plant" options={OPTIONS} value="mint" onChange={(v: string) => void v} />;
  const okSingleNull = <NockerlCombobox label="Plant" options={OPTIONS} value={null} onChange={(v: string) => void v} />;
  const okMulti = <NockerlCombobox label="Tags" options={OPTIONS} multiple value={['mint']} onChange={(v: string[]) => void v} />;
  // @ts-expect-error array value requires multiple
  const badSingleVal = <NockerlCombobox label="Plant" options={OPTIONS} value={['mint']} onChange={(v: string) => void v} />;
  // @ts-expect-error string value not allowed with multiple
  const badMultiVal = <NockerlCombobox label="Tags" options={OPTIONS} multiple value="mint" onChange={(v: string[]) => void v} />;
  // @ts-expect-error null value not allowed with multiple
  const badMultiNull = <NockerlCombobox label="Tags" options={OPTIONS} multiple value={null} onChange={(v: string[]) => void v} />;
  // @ts-expect-error single onChange callback not allowed with multiple
  const badMultiCb = <NockerlCombobox label="Tags" options={OPTIONS} multiple value={['mint']} onChange={(v: string) => void v} />;
  return [okSingle, okSingleNull, okMulti, badSingleVal, badMultiVal, badMultiNull, badMultiCb];
}
