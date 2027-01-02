// Typing, clearing, Enter, Escape, loading, shortcut, sizes, shapes, ref forwarding, and screen reader labels for NockerlSearchField.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { NockerlSearchField, type NockerlSearchFieldProps } from './SearchField.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

async function show(props: Partial<NockerlSearchFieldProps> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const changes: string[] = [];
  const searches: string[] = [];
  function Demo() {
    const [value, setValue] = useState(props.value ?? '');
    return (
      <NockerlSearchField
        label="Search stations"
        {...props}
        value={value}
        onChange={(next) => {
          changes.push(next);
          setValue(next);
        }}
        onSearch={(q) => searches.push(q)}
      />
    );
  }
  await act(() => root!.render(<Demo />));
  const input = host.querySelector<HTMLInputElement>('input')!;
  const write = (text: string): Promise<void> =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  const press = async (key: string): Promise<KeyboardEvent> => {
    const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    await act(() => void input.dispatchEvent(ev));
    return ev;
  };
  return { host, input, changes, searches, write, press };
}

test('label is only for a screen reader, default placeholder is Search, and type is search', async () => {
  const { host, input } = await show();
  expect([host.querySelector('label') === null, input.getAttribute('aria-label'), input.type, input.placeholder]).toEqual([
    true,
    'Search stations',
    'search',
    'Search',
  ]);
});

test('typing updates value and Enter calls onSearch', async () => {
  const { input, changes, searches, write, press } = await show();
  await write('rain');
  expect([changes, input.value]).toEqual([['rain'], 'rain']);
  const ev = await press('Enter');
  expect([searches, ev.defaultPrevented]).toEqual([['rain'], true]);
});

test('clear x empties the field and keeps focus inside', async () => {
  const { host, input, changes } = await show({ value: 'frost' });
  await act(() => input.focus());
  const clearBtn = host.querySelector<HTMLButtonElement>('button[aria-label="Clear search"]')!;
  expect(clearBtn.tagName).toBe('BUTTON');
  await act(() => clearBtn.click());
  expect([changes, input.value, document.activeElement === input]).toEqual([[''], '', true]);
  expect(host.querySelector('button[aria-label="Clear search"]') === null).toBe(true);
});

test('Escape empties non-empty field and stops bubbling, while Escape on an empty field bubbles up', async () => {
  const parentHeard: string[] = [];
  const onParent = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') parentHeard.push('parent');
  };
  document.body.addEventListener('keydown', onParent);
  try {
    const { input, changes, press } = await show({ value: 'wind' });
    await act(() => input.focus());
    const first = await press('Escape');
    expect([changes, input.value, first.defaultPrevented, parentHeard, document.activeElement === input]).toEqual([
      [''],
      '',
      true,
      [],
      true,
    ]);
    // Now the field is empty: Escape belongs to whatever encloses it.
    const second = await press('Escape');
    expect([second.defaultPrevented, parentHeard]).toEqual([false, ['parent']]);
  } finally {
    document.body.removeEventListener('keydown', onParent);
  }
});

test('shortcut stands there only while empty, and loading puts a ring in place of the x', async () => {
  const { host, write } = await show({ shortcut: '/' });
  expect(host.querySelector('kbd')?.textContent).toBe('/');
  await write('snow');
  expect([host.querySelector('kbd') === null, host.querySelector('button[aria-label="Clear search"]') !== null]).toEqual([true, true]);

  const busy = await show({ value: 'snow', loading: true, shortcut: '/' });
  expect([
    busy.input.getAttribute('aria-busy'),
    busy.host.querySelector('.nk-spin') !== null,
    busy.host.querySelector('button[aria-label="Clear search"]') === null,
    busy.host.querySelector('kbd') === null,
  ]).toEqual(['true', true, true, true]);
});

test('disabled prevents editing, clearing, and Enter submit', async () => {
  const { host, input, changes, searches, write, press } = await show({ value: 'pine', disabled: true });
  expect([input.disabled, host.querySelector('button[aria-label="Clear search"]') === null]).toEqual([true, true]);
  await write('oak');
  await press('Enter');
  await press('Escape');
  expect([changes, searches]).toEqual([[], []]);
});

test('size and shape apply their well classes', async () => {
  const { host } = await show({ size: 'sm', shape: 'pill' });
  const classes = host.querySelector('.nk-well')!.className;
  expect([classes.includes('nk-sf__well--sm'), classes.includes('nk-sf__well--pill')]).toEqual([true, true]);
});

test('ref points to the input, className and style sit on the root, and native input attributes pass through', async () => {
  const ref = React.createRef<HTMLInputElement>();
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const events: string[] = [];
  await act(() =>
    root!.render(
      <NockerlSearchField
        ref={ref}
        label="Search"
        value=""
        onChange={() => {}}
        className="custom-search"
        style={{ opacity: 0.7 }}
        name="q"
        data-test="finder"
        onFocus={() => events.push('in')}
        onBlur={() => events.push('out')}
      />,
    ),
  );
  const outer = host.firstElementChild as HTMLElement;
  const input = host.querySelector<HTMLInputElement>('input')!;
  expect([outer.classList.contains('custom-search'), outer.style.opacity, input.classList.contains('custom-search')]).toEqual([true, '0.7', false]);
  expect([ref.current === input, input.name, input.getAttribute('data-test')]).toEqual([true, 'q', 'finder']);
  await act(() => input.focus());
  await act(() => input.blur());
  expect(events).toEqual(['in', 'out']);
});

test('server render produces a valid search input without client errors', () => {
  const html = renderToString(<NockerlSearchField label="Search" value="rain" onChange={() => {}} shortcut="/" />);
  expect([html.includes('type="search"'), html.includes('aria-label="Search"'), html.includes('Clear search')]).toEqual([true, true, true]);
});
