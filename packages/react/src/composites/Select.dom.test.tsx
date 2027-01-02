// Choosing one entry with the mouse and with the keyboard, and what a screen reader hears while the list is open.
import { afterEach, expect, setSystemTime, test } from 'bun:test';
import * as React from 'react';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { NockerlSelect, type NockerlSelectOption, type NockerlSelectProps } from './Select.js';
import { NockerlTextArea } from './TextArea.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  setSystemTime();
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

// Nobody changes it, so it says so. A list that can be changed fits as well.
const MODELS: readonly NockerlSelectOption[] = [
  { value: 'l', label: 'Large', group: 'Cloud' },
  { value: 'o', label: 'Old', group: 'Cloud', disabled: true },
  { value: 's', label: 'Small', group: 'Own' },
  { value: 'c', label: 'Coder', group: 'Own' },
  { value: 'cs', label: 'Coder small', group: 'Own' },
];
async function show(props: Partial<NockerlSelectProps> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: string[] = [];
  function Model() {
    const [value, setValue] = useState<string | null>(props.value ?? null);
    return <NockerlSelect label="Model" options={MODELS} {...props} value={value} onChange={(next) => (heard.push(next), setValue(next))} />;
  }
  await act(() => root!.render(<Model />));
  const button = host.querySelector('button')!;
  const press = async (...keys: string[]): Promise<void> => {
    for (const key of keys) await act(() => void button.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
  };
  return {
    host, button, heard, press,
    options: () => [...host.querySelectorAll<HTMLElement>('[role=option]')],
    /** While it goes away one still sees it, but nobody can reach it. */
    open: () => host.querySelectorAll('.nk-above:not([inert]) [role=listbox]').length === 1,
    /** The entry that Enter would take. */
    at: () => document.getElementById(button.getAttribute('aria-activedescendant') ?? '')?.textContent,
  };
}

test('a click opens the list, a click on an entry takes it, and the focus is back on the button', async () => {
  const { button, heard, options, open } = await show();
  await act(() => button.click());
  expect([open(), options().map((option) => option.textContent)]).toEqual([true, ['Large', 'Old', 'Small', 'Coder', 'Coder small']]);
  await act(() => options()[2]!.click());
  expect([heard, open(), button.textContent, document.activeElement === button]).toEqual([['s'], false, 'Small', true]);
});

test('a click on its label gives it the focus, and no click', async () => {
  const { host, button } = await show();
  const label = host.querySelector('label')!;
  expect([label.htmlFor === button.id, button.id === '']).toEqual([true, false]);
  const click = new MouseEvent('click', { bubbles: true, cancelable: true });
  await act(() => void label.dispatchEvent(click));
  // With this, a browser makes no click on the button out of it. That the list stays closed is in pictures/above-select.browser.ts.
  expect([document.activeElement === button, click.defaultPrevented]).toEqual([true, true]);
});

test('one that is needed has a star behind its label, and a screen reader says so', async () => {
  const needed = await show({ required: true });
  expect([needed.host.querySelector('label')!.textContent, needed.button.getAttribute('aria-required')]).toEqual(['Model*', 'true']);
  expect(needed.host.querySelector('label > span')!.getAttribute('aria-hidden')).toBe('true');
  const other = await show();
  expect([other.host.querySelector('label')!.textContent, other.button.hasAttribute('aria-required')]).toEqual(['Model', false]);
});

test('a second click closes the list again', async () => {
  const { button, heard, open } = await show();
  await act(() => button.click());
  await act(() => button.click());
  expect([open(), heard]).toEqual([false, []]);
});

test('Enter, Space and the arrows open it, and it begins at what is chosen', async () => {
  for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp']) {
    const { press, open, at } = await show({ value: 's' });
    await press(key);
    expect([key, open(), at()]).toEqual([key, true, 'Small']);
  }
  const { press, at } = await show();
  await press('Enter');
  expect(at()).toBe('Large');
});

test('the arrows leave out what is off and begin again at the end, and Home and End go all the way', async () => {
  const { press, at, heard } = await show();
  await press('Enter');
  const seen: (string | null | undefined)[] = [];
  for (const key of ['ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'End', 'Home']) {
    await press(key);
    seen.push(at());
  }
  expect(seen).toEqual(['Small', 'Large', 'Coder small', 'Large', 'Coder small', 'Large']);
  await press('End', 'Enter');
  expect(heard).toEqual(['cs']);
});

test('letters go to the entry that begins with them, and the same letter a moment later to the next one', async () => {
  const { press, at } = await show();
  await press('Enter', ...'sma');
  expect(at()).toBe('Small');
  for (const next of ['Coder', 'Coder small', 'Coder']) {
    setSystemTime(Date.now() + 1000);
    await press('c');
    expect(at()).toBe(next);
  }
});

test('while it is closed, letters take an entry at once, and nothing opens', async () => {
  const { button, press, heard, open } = await show();
  await press(...'co');
  expect([heard, open(), button.textContent]).toEqual([['c'], false, 'Coder']);
  // The same letter goes to the next one, a space belongs to the name, and what is off or not there changes nothing.
  for (const [letters, all] of [['c', 'c cs'], ['coder s', 'c cs c cs'], ['o', 'c cs c cs'], ['x', 'c cs c cs'], ['l', 'c cs c cs l'], ['l', 'c cs c cs l']] as const) {
    setSystemTime(Date.now() + 1000);
    await press(...letters);
    expect([letters, heard.join(' '), open()]).toEqual([letters, all, false]);
  }
});

test('right after somebody has typed and taken an entry, a space opens the list again', async () => {
  const { press, heard, open } = await show();
  await press('Enter', ...'sma', 'Enter', ' ');
  expect([heard, open()]).toEqual([['s'], true]);
});

test('Escape closes it and takes nothing, and so does Tab', async () => {
  for (const key of ['Escape', 'Tab']) {
    const { button, press, open, heard } = await show({ value: 'l' });
    await press('Enter', 'ArrowDown', key);
    expect([key, open(), heard, button.textContent]).toEqual([key, false, [], 'Large']);
  }
});

test('it closes when the focus goes somewhere else', async () => {
  const { button, open } = await show();
  await act(() => button.focus());
  await act(() => button.click());
  await act(() => button.blur());
  expect(open()).toBe(false);
});

test('an app may put the focus somewhere when something is chosen, and it stays there', async () => {
  const next = document.body.appendChild(document.createElement('input'));
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(<NockerlSelect label="Model" options={MODELS} value={null} onChange={() => next.focus()} />));
  await act(() => host.querySelector('button')!.click());
  await act(() => host.querySelector<HTMLElement>('[role=option]')!.click());
  expect([host.querySelectorAll('.nk-above:not([inert]) [role=listbox]').length, document.activeElement === next]).toEqual([0, true]);
});

test('a server sends neither the list nor its layer', () => {
  const sent = renderToString(<NockerlSelect label="Model" options={MODELS} value="l" onChange={() => {}} />);
  expect([sent.includes('Large'), sent.includes('Small'), sent.includes('popover=')]).toEqual([true, false, false]);
});

test('one that is off does nothing, and neither does an entry that is off', async () => {
  const off = await show({ disabled: true });
  await act(() => off.button.click());
  await off.press('Enter', 's');
  expect([off.button.disabled, off.open(), off.heard]).toEqual([true, false, []]);
  const { button, options, open, heard } = await show();
  await act(() => button.click());
  await act(() => options()[1]!.click());
  expect([options()[1]!.getAttribute('aria-disabled'), open(), heard]).toEqual(['true', true, []]);
});

test('a screen reader hears what it is about, whether it is open, what is chosen and what is wrong', async () => {
  const named = (element: Element, attribute: string): string | undefined => document.getElementById(element.getAttribute(attribute) ?? '')?.textContent;
  const { host, button, options } = await show({ value: 'c', errorText: 'It is not there any more' });
  expect([button.getAttribute('role'), named(button, 'aria-labelledby'), button.getAttribute('aria-expanded'), button.hasAttribute('aria-controls')]).toEqual(['combobox', 'Model', 'false', false]);
  expect([button.getAttribute('aria-invalid'), named(button, 'aria-describedby')]).toEqual(['true', 'It is not there any more']);
  await act(() => button.click());
  const list = host.querySelector('[role=listbox]')!;
  expect([button.getAttribute('aria-expanded'), button.getAttribute('aria-controls') === list.id, named(list, 'aria-labelledby')]).toEqual(['true', true, 'Model']);
  expect(options().map((option) => option.getAttribute('aria-selected'))).toEqual(['false', 'false', 'false', 'true', 'false']);
});

test('each group has its heading once', async () => {
  const { host, button } = await show({ grouped: true });
  await act(() => button.click());
  expect([...host.querySelectorAll('.nk-sel__group')].map((heading) => heading.textContent)).toEqual(['Cloud', 'Own']);
});

const ACCOUNTS: readonly NockerlSelectOption[] = [
  { value: 'p2', label: 'Personal 2', note: '38% left', secondary: '38% left' },
  { value: 'p1', label: 'Personal 1', note: '26% left', secondary: '26% left, reads the whole chat once' },
  { value: 'club', label: 'Alpine Club', note: '100% left', secondary: '100% left, reads the whole chat once' },
];

test('a note stands behind the chosen name in the normal field too, and without one nothing changes', async () => {
  const plain = await show({ value: 'l' });
  expect([plain.host.querySelectorAll('.nk-sel__note').length, plain.host.querySelectorAll('.nk-sel__text').length, plain.button.textContent]).toEqual([0, 0, 'Large']);

  const withNote = await show({ label: 'Account', options: ACCOUNTS, value: 'p2' });
  expect([
    withNote.host.querySelector('.nk-sel__value')?.textContent,
    withNote.host.querySelector('.nk-sel__note')?.textContent,
    withNote.host.querySelectorAll('.nk-well').length,
  ]).toEqual(['Personal 2', '38% left', 1]);
});

test('a quiet select has no well, visible label, or help line, and a screen reader still hears its label', async () => {
  const { host, button, options, open } = await show({
    label: 'Account',
    options: ACCOUNTS,
    value: 'p2',
    helperText: 'Ignored in quiet mode',
    errorText: 'Also ignored in quiet mode',
    quiet: true,
  });
  expect([
    host.querySelectorAll('label').length,
    host.querySelectorAll('.nk-well').length,
    host.querySelectorAll('.nk-sel__help').length,
    button.classList.contains('nk-sel__trigger--quiet'),
    button.getAttribute('aria-label'),
    button.hasAttribute('aria-labelledby'),
    host.querySelector('.nk-sel__value')?.textContent,
    host.querySelector('.nk-sel__note')?.textContent,
  ]).toEqual([0, 0, 0, true, 'Account', false, 'Personal 2', '38% left']);

  await act(() => button.click());
  const list = host.querySelector('[role=listbox]')!;
  expect([open(), list.getAttribute('aria-label'), list.hasAttribute('aria-labelledby')]).toEqual([true, 'Account', false]);
  expect(options().map((o) => o.querySelector('.nk-opt__primary')?.textContent)).toEqual(['Personal 2', 'Personal 1', 'Alpine Club']);
  expect(options().map((o) => o.querySelector('.nk-opt__secondary')?.textContent)).toEqual([
    '38% left',
    '26% left, reads the whole chat once',
    '100% left, reads the whole chat once',
  ]);
});

test('a quiet select supports all keys of the normal select', async () => {
  const { host, button, press, open, heard, at } = await show({ label: 'Account', options: ACCOUNTS, value: 'p2', quiet: true });
  await press('Enter');
  expect([open(), at()?.startsWith('Personal 2')]).toEqual([true, true]);
  await press('ArrowDown');
  expect(at()?.startsWith('Personal 1')).toBe(true);
  await press('End');
  expect(at()?.startsWith('Alpine Club')).toBe(true);
  await press('Home');
  expect(at()?.startsWith('Personal 2')).toBe(true);
  await press('a');
  expect(at()?.startsWith('Alpine Club')).toBe(true);
  await press('Enter');
  expect([open(), heard, host.querySelector('.nk-sel__value')?.textContent, host.querySelector('.nk-sel__note')?.textContent]).toEqual([
    false,
    ['club'],
    'Alpine Club',
    '100% left',
  ]);

  // Escape and Tab close without choosing.
  await press('ArrowDown', 'ArrowDown', 'Escape');
  expect([open(), heard]).toEqual([false, ['club']]);
  await press(' ', 'ArrowDown', 'Tab');
  expect([open(), heard]).toEqual([false, ['club']]);

  // Closed type-ahead picks without opening.
  setSystemTime(Date.now() + 1000);
  await press('p');
  expect([open(), heard]).toEqual([false, ['club', 'p2']]);
  expect(button.getAttribute('aria-expanded')).toBe('false');
});

test('a quiet select inside NockerlTextArea opens on click without moving focus into the textarea', async () => {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  function Row() {
    const [text, setText] = useState('Check the south ridge');
    const [account, setAccount] = useState<string | null>('p2');
    return (
      <NockerlTextArea
        label="Idea 1"
        showLabel={false}
        value={text}
        onChange={setText}
        onMic={() => {}}
        accessory={<NockerlSelect quiet label="Account" options={ACCOUNTS} value={account} onChange={setAccount} />}
      />
    );
  }
  await act(() => root!.render(<Row />));
  const ta = host.querySelector('textarea')!;
  const sel = host.querySelector<HTMLButtonElement>('button[role=combobox]')!;
  await act(() => void sel.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
  await act(() => sel.click());
  expect([
    document.activeElement === ta,
    document.activeElement === sel,
    host.querySelectorAll('.nk-above:not([inert]) [role=listbox]').length,
  ]).toEqual([false, true, 1]);
});

test('a quiet select renders no list on the server and does nothing when disabled', async () => {
  const html = renderToString(<NockerlSelect quiet label="Account" options={ACCOUNTS} value="p2" onChange={() => {}} />);
  expect([html.includes('Personal 2'), html.includes('38% left'), html.includes('Personal 1'), html.includes('popover=')]).toEqual([true, true, false, false]);

  const off = await show({ label: 'Account', options: ACCOUNTS, value: 'p2', quiet: true, disabled: true });
  await act(() => off.button.click());
  await off.press('Enter', 'a');
  expect([off.button.disabled, off.open(), off.heard]).toEqual([true, false, []]);
});
