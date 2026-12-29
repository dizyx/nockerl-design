// What the code box shows, copies and says. How it looks is in the pictures, and what only a browser knows
// (what is on the screen, how long a line is, where things are) is in pictures/code.browser.ts.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { contrast, THEMES } from '../../../../scripts/contrast';
import { NockerlCodeBlock, type NockerlCodeBlockProps, type NockerlCodePiece } from './CodeBlock.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let copied: string[] = [];
beforeEach(() => {
  copied = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => void copied.push(text) } });
});
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

async function mount(props: NockerlCodeBlockProps) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (next: NockerlCodeBlockProps): Promise<void> => act(() => root!.render(<NockerlCodeBlock {...next} />));
  await render(props);
  const all = (selector: string): HTMLElement[] => [...host.querySelectorAll<HTMLElement>(selector)];
  return {
    render,
    all,
    box: () => all('.nk-code')[0]!,
    text: () => all('.nk-code__lines')[0]!.textContent!,
    numbers: () => all('.nk-code__row').map((row) => row.dataset['line']),
    more: () => all('.nk-code__more')[0],
    click: (selector: string) => act(async () => all(selector)[0]!.click()),
  };
}

const lines = (count: number): string => Array.from({ length: count }, (_, i) => `line ${i + 1}`).join('\n');
const COLORED: NockerlCodePiece[][] = [
  [{ text: 'const', kind: 'keyword' }, { text: ' answer = ' }, { text: '42', kind: 'number' }, { text: ';' }],
  [],
  [{ text: '// done', kind: 'comment' }],
];

test('it shows the text as it is, and the line break at the end is no line', async () => {
  const { text, render } = await mount({ code: '{\n  "a": 1\n}\n' });
  expect(text()).toBe('{\n  "a": 1\n}\n');
  await render({ code: 'one\r\ntwo\r\n', maxLines: 1 });
  expect(text()).toBe('one\n');
});

test('each colored piece has the color of its kind', async () => {
  const { text, all } = await mount({ code: COLORED });
  expect(text()).toBe('const answer = 42;\n\n// done\n');
  expect(all('.nk-code__row span').map((piece) => [piece.className, piece.textContent])).toEqual([
    ['nk-code__keyword', 'const'],
    ['nk-code__number', '42'],
    ['nk-code__comment', '// done'],
  ]);
});

test('numbers begin where the caller says, and a highlighted line is meant by its number', async () => {
  const { numbers, all, render } = await mount({ code: lines(3), showLineNumbers: true, firstLine: 98, highlightLines: [99] });
  expect(numbers()).toEqual(['98', '99', '100']);
  expect(all('.nk-code__row--marked').map((row) => row.textContent)).toEqual(['line 2\n']);
  // Nobody can select a number, and a screen reader does not read it: it is no text of the page.
  expect(all('.nk-code__lines')[0]!.textContent).toBe('line 1\nline 2\nline 3\n');
  await render({ code: lines(3), highlightLines: [1] });
  expect(numbers()).toEqual([undefined, undefined, undefined]);
  expect(all('.nk-code__row--marked').length).toBe(1);
});

test('the head is only there when it has something to say', async () => {
  const { all, render } = await mount({ code: 'a' });
  const head = () => all('.nk-code__head').map((one) => one.textContent);
  expect(head()).toEqual([]);
  await render({ code: 'a', filename: 'Output' });
  expect(head()).toEqual(['Output']);
  await render({ code: 'a', language: 'TypeScript' });
  expect(head()).toEqual(['typescript']);
  await render({ code: 'a', language: '  ' });
  expect(head()).toEqual([]);
  // The language takes the place of a name, and beside a name it is a small label.
  const label = (): number => all('.nk-badge').length;
  await render({ code: 'a', language: 'TypeScript' });
  expect([all('.nk-code__name')[0]!.textContent, label()]).toEqual(['typescript', 0]);
  await render({ code: 'a', filename: 'wait.ts', language: 'TypeScript' });
  expect([all('.nk-code__name')[0]!.textContent, label()]).toEqual(['wait.ts', 1]);
  // The copy button is there in every case.
  expect(all('button').map((one) => one.getAttribute('aria-label'))).toEqual(['Copy code']);
});

test('the sign of the language stands before the name, and only in the large head', async () => {
  const { all, render } = await mount({ code: 'a', filename: 'wait.ts' });
  const seen = (): unknown[] => [all('.nk-code__language').map((one) => one.getAttribute('aria-hidden')), all('.nk-code__name')[0]!.textContent];
  expect(seen()).toEqual([['true'], 'wait.ts']);
  await render({ code: 'a', language: 'json' });
  expect(seen()).toEqual([['true'], 'json']);
  for (const props of [{ filename: 'Output' }, { filename: 'wait.ts', size: 'slim' }, { filename: 'wait.ts', tone: 'error' }] as const) {
    await render({ code: 'a', ...props });
    expect(seen(), JSON.stringify(props)).toEqual([[], props.filename]);
  }
});

test('something that went wrong has a sign before its name, and a screen reader hears it as before', async () => {
  const { all, render } = await mount({ code: 'a', filename: 'Result', tone: 'error' });
  const seen = (): unknown[] => [all('.nk-code__name--error').map((one) => one.textContent), all('.nk-code__name--error > svg').map((one) => one.getAttribute('aria-hidden')), all('pre')[0]!.getAttribute('aria-label')];
  expect(seen()).toEqual([['Result'], ['true'], 'Result, error']);
  await render({ code: 'a', language: 'JSON', tone: 'error' });
  expect(seen()).toEqual([['json'], ['true'], 'Code, error']);
  // Without a name there is no head, and only the edge is red.
  await render({ code: 'a', tone: 'error' });
  expect([...seen(), all('.nk-code__head').length]).toEqual([[], [], 'Code, error', 0]);
});

test('copying gives all of the code, also what is cut off', async () => {
  const { click, render } = await mount({ code: `${lines(30)}\n`, maxLines: 2 });
  await click('.nk-code__copy');
  await render({ code: COLORED, showLineNumbers: true });
  await click('.nk-code__copy');
  await render({ code: '$ bun test', copyText: 'bun test' });
  await click('.nk-code__copy');
  expect(copied).toEqual([lines(30), 'const answer = 42;\n\n// done', 'bun test']);
});

test('what is cut off opens with a click, and closes again', async () => {
  const { text, more, click } = await mount({ code: lines(1204), maxLines: 2 });
  expect(text()).toBe('line 1\nline 2\n');
  expect([more()!.textContent, more()!.getAttribute('aria-expanded')]).toEqual(['Show all 1,204 lines', 'false']);
  await click('.nk-code__more');
  expect(text()).toBe(`${lines(1204)}\n`);
  expect([more()!.textContent, more()!.getAttribute('aria-expanded')]).toEqual(['Show less', 'true']);
  await click('.nk-code__more');
  expect(text()).toBe('line 1\nline 2\n');
});

test('nothing to open when everything fits', async () => {
  const { more, render } = await mount({ code: lines(12), maxLines: 12 });
  expect(more() === undefined).toBe(true);
  await render({ code: lines(13), maxLines: 12 });
  expect(more()!.textContent).toBe('Show all 13 lines');
});

test('the caller can keep track of whether it is open', async () => {
  const asked: boolean[] = [];
  const props = { code: lines(9), maxLines: 2, onExpandedChange: (open: boolean) => void asked.push(open) };
  const { more, click, render } = await mount({ ...props, expanded: false });
  await click('.nk-code__more');
  expect([asked, more()!.textContent]).toEqual([[true], 'Show all 9 lines']);
  await render({ ...props, expanded: true });
  expect(more()!.textContent).toBe('Show less');
  await click('.nk-code__more');
  expect(asked).toEqual([true, false]);
});

test('an error is not only a red edge', async () => {
  const { all, render } = await mount({ code: 'a', filename: 'Result', tone: 'error' });
  const name = () => all('pre')[0]!.getAttribute('aria-label');
  expect(name()).toBe('Result, error');
  await render({ code: 'a' });
  expect(name()).toBe('Code');
});

test('the numbers and the small words of the box can be read, also on a highlighted line', () => {
  const wash = 'color-mix(in srgb, var(--color-accent-primary) 12%, transparent)';
  for (const theme of THEMES) {
    for (const [words, on, ground] of [
      ['on-card-muted', 'transparent', 'color-canvas-alt'],
      ['on-card-muted', wash, 'color-canvas-alt'],
      ['on-card', wash, 'color-canvas-alt'],
      ['on-card', 'transparent', 'color-card-surface3'],
    ] as const) {
      expect(contrast(`var(--color-${words})`, on, ground, theme), `${words} in the ${theme} theme`).toBeGreaterThan(4.5);
    }
  }
});
