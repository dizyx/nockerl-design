// What a fact says, what can be copied, and what stands in a code box. What only a browser knows, where the label
// goes and what is cut off, is in pictures/values.browser.ts.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlKeyValue, type NockerlKeyValueItem, type NockerlKeyValueProps } from './KeyValue.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => void }).act;
let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
});

/** The value of each fact, as elements. */
const mount = (...items: NockerlKeyValueItem[]): HTMLElement[] => mountAs('regular', items);
function mountAs(size: NonNullable<NockerlKeyValueProps['size']>, items: NockerlKeyValueItem[]): HTMLElement[] {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(<NockerlKeyValue size={size} items={items} />));
  expect([...host.querySelectorAll('dl > div > dt')].map((label) => label.textContent)).toEqual(items.map((item) => item.label));
  return [...host.querySelectorAll<HTMLElement>('dl > div > dt + dd')];
}
/** What lands in the clipboard. */
function clipboard(): string[] {
  const written: string[] = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => void written.push(text) } });
  return written;
}
const said = (value: HTMLElement): string => value.textContent!.trim();
const copies = (value: HTMLElement): string | null => value.querySelector('.nk-copy')?.getAttribute('aria-label') ?? null;

const SENTENCE = 'Find all uses of the storage';
const PARAGRAPH = `${SENTENCE}, and say for each one which key it uses and what happens when it is full.`;

test('what is not there says so, and an empty text, false and 0 are values', () => {
  const values = mount({ label: 'model' }, { label: 'parent', value: null }, { label: 'new_string', value: '' }, { label: 'blocked_domains', value: [] }, { label: 'replace_all', value: false }, { label: 'limit', value: 0 }, { label: 'background', value: true });
  expect(values.map(said)).toEqual(['Not set', 'Not set', 'Empty', 'Empty', 'false', '0', 'true']);
  expect(values.map(copies)).toEqual([null, null, null, null, null, null, null]);
});

test('a list has something between its texts, on the page and when it is copied', async () => {
  const written = clipboard();
  const values = mount({ label: 'allowed_domains', value: ['docs.astro.build', 'nodejs.org'], mono: true }, { label: 'lines', value: [12, 40] }, { label: 'Owner', value: ['by ', <b key="who">Ada</b>] });
  expect(values.map(said)).toEqual(['docs.astro.build, nodejs.org', '12, 40', 'by Ada']);
  await act(async () => values[0]!.querySelector<HTMLElement>('.nk-copy')!.click());
  expect(written).toEqual(['docs.astro.build, nodejs.org']);
});

test('long values and everything in the letters for code can be copied, and the button says what', () => {
  const values = mount(
    { label: 'description', value: SENTENCE },
    { label: 'prompt', value: PARAGRAPH },
    { label: 'file_path', value: '/etc/hosts', mono: true },
    { label: 'limit', value: 40, mono: true },
    { label: 'Tokens', value: '128,420', copyText: '128420' },
    { label: 'Owner', value: <b>Ada</b> },
    { label: 'Repository', value: <b>dizyx/nockerl-design</b>, copyText: 'https://github.com/dizyx/nockerl-design' },
  );
  expect(values.map(copies)).toEqual([null, 'Copy prompt', 'Copy file_path', 'Copy limit', 'Copy Tokens', null, 'Copy Repository']);
});

test('it copies the value, or what it was told to', async () => {
  const written = clipboard();
  const values = mount({ label: 'file_path', value: 'src/net/reconnect.ts', mono: true }, { label: 'limit', value: 40, mono: true }, { label: 'Tokens', value: '128,420', copyText: '128420' }, { label: 'command', value: 'cd site\nbun run build' });
  for (const value of values) await act(async () => value.querySelector<HTMLElement>('.nk-copy')!.click());
  expect(written).toEqual(['src/net/reconnect.ts', '40', '128420', 'cd site\nbun run build']);
});

test('in a card there is no button to copy with, unless somebody asks for it', () => {
  const facts: NockerlKeyValueItem[] = [{ label: 'file_path', value: 'src/net/reconnect.ts', mono: true }, { label: 'prompt', value: PARAGRAPH }, { label: 'call', value: 'call-3', copyText: 'call-3' }];
  expect(mountAs('compact', facts).map(copies)).toEqual([null, null, 'Copy call']);
  // Several lines stand in a box, and that has its own.
  expect(mountAs('compact', [{ label: 'script', value: 'cd site\nbun run build' }]).map(copies)).toEqual(['Copy code']);
});

test('several lines stand in a code box, and one line does not', () => {
  const [one, many] = mount({ label: 'command', value: 'bun test', mono: true }, { label: 'script', value: 'cd site\nbun run build' });
  expect(one!.querySelectorAll('.nk-code').length).toBe(0);
  expect(many!.querySelector('.nk-code__lines')!.textContent!.trim()).toBe('cd site\nbun run build');
});

test('a long name can break between its words, and stays the same text', () => {
  mount({ label: 'dangerouslyDisableSandbox', value: true }, { label: 'run_in_background', value: true }, { label: 'Working directory', value: '~' });
  const parts = [...document.querySelectorAll('dt')].map((label) => [...label.childNodes].filter((node) => node.nodeName === '#text').map((node) => node.textContent));
  expect(parts).toEqual([['dangerously', 'Disable', 'Sandbox'], ['run_', 'in_', 'background'], ['Working directory']]);
});
