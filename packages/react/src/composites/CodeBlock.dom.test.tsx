// What the code box shows, copies and says. How it looks is in the pictures, and what only a browser knows
// (what is on the screen, how long a line is, where things are) is in pictures/code.browser.ts.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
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
  jest.useRealTimers();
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
    colors: () => all('.nk-code__part span:not(.nk-code__row)').map((piece) => [piece.className.replace('nk-code__', ''), piece.textContent]),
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
  const { text, colors, render } = await mount({ code: COLORED });
  expect(text()).toBe('const answer = 42;\n\n// done\n');
  const seen = [['keyword', 'const'], ['number', '42'], ['comment', '// done']];
  expect(colors()).toEqual(seen);
  // They also keep it when the box could color the text by itself.
  await render({ code: [[{ text: 'const a', kind: 'string' }]], language: 'ts' });
  expect(colors()).toEqual([['string', 'const a']]);
});

const CODE = 'const answer = 42;\n\n// done';

test('a text gets its colors by its language, or by the ending of its file', async () => {
  const { text, colors, render } = await mount({ code: CODE, language: 'TypeScript' });
  const seen = [['keyword', 'const'], ['number', '42'], ['comment', '// done']];
  expect([colors(), text()]).toEqual([seen, `${CODE}\n`]);
  await render({ code: `${CODE}\r\n`, filename: 'src/net/wait.ts', size: 'slim', showLineNumbers: true });
  expect([colors(), text()]).toEqual([seen, `${CODE}\n`]);
  for (const props of [{}, { filename: 'Output' }, { language: 'text', filename: 'wait.ts' }, { language: 'ts', colors: false }]) {
    await render({ code: CODE, ...props });
    expect([colors(), text()], JSON.stringify(props)).toEqual([[], `${CODE}\n`]);
  }
});

test('of a command only what runs stands out, with its texts and numbers, and the head does not say that it is one', async () => {
  const code = 'cd "$APP" && rm -r $OUT | tail -4';
  const { text, colors, all, render } = await mount({ code, filename: 'Command' });
  const head = (): unknown[] => ['.nk-code__name', '.nk-badge', '.nk-code__language'].map((part) => all(part).map((one) => one.textContent));
  const seen = [['function', 'cd'], ['string', '"$APP"'], ['function', 'rm'], ['function', 'tail'], ['number', '-4']];
  expect([colors(), head(), text()]).toEqual([seen, [['Command'], [], []], `${code}\n`]);
  await render({ code, language: 'Command' });
  expect([colors(), head()]).toEqual([seen, [[], [], []]]);
  // The name and its sign stay as they are.
  await render({ code, filename: 'Bash', language: 'command' });
  expect([colors(), head()]).toEqual([seen, [['Bash'], [], ['']]]);
  await render({ code, language: 'bash' });
  expect(colors()).toEqual([...seen.slice(0, 3), ['type', '$OUT'], ...seen.slice(3)]);
});

test('every part of a longer code has its own colors', async () => {
  const count = 120;
  const { text, colors } = await mount({ code: Array.from({ length: count }, (_, i) => `let a${i} = ${i};`).join('\n'), language: 'ts' });
  expect(text()).toBe(Array.from({ length: count }, (_, i) => `let a${i} = ${i};\n`).join(''));
  expect(colors()).toEqual(Array.from({ length: count }, (_, i) => [['keyword', 'let'], ['number', `${i}`]]).flat());
});

test('a long text without colors has its labels as soon as it is on the screen', async () => {
  const { all } = await mount({ code: `${lines(300)}\u202E` });
  expect(all('.nk-unseen').map((label) => label.dataset['label'])).toEqual(['U+202E']);
});

test('a server sends the colors of a short code, and a long one gets them on the screen', () => {
  const html = (count: number): string => renderToStaticMarkup(<NockerlCodeBlock code={'let a;\n'.repeat(count)} language="ts" />);
  expect(html(200).match(/nk-code__keyword"/g)).toHaveLength(200);
  expect(html(201)).not.toContain('nk-code__keyword"');
});

test('a very long line is there and gray, and the others have their colors', async () => {
  const { text, colors, render } = await mount({ code: '', language: 'ts' });
  const long = 'b'.repeat(3000);
  // Some browsers begin a new line behind these two signs, and the code does not.
  for (const line of [`let b = '${long}';`, `let b;\u2028${long}`, `${long}\rlet b;`]) {
    const code = `let a;\n${line}\nlet c;`;
    await render({ code, language: 'ts' });
    expect([text() === `${code}\n`, colors()[0], colors().at(-1)]).toEqual([true, ['keyword', 'let'], ['keyword', 'let']]);
  }
});

test('while code is being written, a line gets its colors when it is finished, and keeps them', async () => {
  jest.useFakeTimers();
  const { render, text, colors } = await mount({ code: '', language: 'ts' });
  /** A Markdown parser puts a line break behind what is there so far. */
  const write = async (code: string): Promise<unknown> => {
    await render({ code: `${code}\n`, language: 'ts' });
    expect(text()).toBe(`${code}\n`);
    return colors();
  };
  expect(await write('con')).toEqual([]);
  expect(await write('const a = 1')).toEqual([]);
  const first = [['keyword', 'const'], ['number', '12']];
  expect(await write('const a = 12;\nlet')).toEqual(first);
  expect(await write('const a = 12;\nlet b = "t')).toEqual(first);
  // Then nothing comes for half a second.
  await act(() => void jest.advanceTimersByTime(499));
  expect(colors()).toEqual(first);
  await act(() => void jest.advanceTimersByTime(1));
  expect(colors()).toEqual([...first, ['keyword', 'let']]);
  // It goes on.
  expect(await write('const a = 12;\nlet b = "two";')).toEqual([...first, ['keyword', 'let']]);
  expect(await write('const a = 12;\nlet b = "two";\n//')).toEqual([...first, ['keyword', 'let'], ['string', '"two"']]);
  await act(() => void jest.advanceTimersByTime(300));
  expect(await write('const a = 12;\nlet b = "two";\n// e')).toEqual([...first, ['keyword', 'let'], ['string', '"two"']]);
  // The half second begins anew with each letter.
  await act(() => void jest.advanceTimersByTime(300));
  expect(colors()).toHaveLength(4);
  await act(() => void jest.advanceTimersByTime(200));
  expect(colors()).toHaveLength(5);
});

test('another code in the same box has its colors at once', async () => {
  const { render, colors } = await mount({ code: 'const a = 1;', language: 'ts' });
  await render({ code: 'let b;', language: 'ts' });
  expect(colors()).toEqual([['keyword', 'let']]);
  await render({ code: 'let b;', language: 'kotlin' });
  expect(colors()).toEqual([]);
  await render({ code: 'fun b() {}', language: 'kotlin' });
  expect(colors()).toEqual([['keyword', 'fun'], ['function', 'b']]);
  // It was empty until the code had arrived.
  await render({ code: '', language: 'kotlin' });
  await render({ code: 'fun b()', language: 'kotlin' });
  expect(colors()).toEqual([['keyword', 'fun'], ['function', 'b']]);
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

test('a whole file has no head, and its name is only said. The keyboard always reaches it, because it scrolls by itself', async () => {
  const { all, box, colors } = await mount({ code: 'const a = 1;', filename: 'wait.ts', size: 'page', highlightLines: [1] });
  expect([all('.nk-code__head').length, all('.nk-code__scroll')[0]!.getAttribute('aria-label'), all('.nk-code__scroll')[0]!.tabIndex]).toEqual([0, 'wait.ts', 0]);
  expect([box().className, colors()[0], all('button').map((one) => one.getAttribute('aria-label'))]).toEqual(['nk-code nk-code--page nk-code--bare', ['keyword', 'const'], ['Copy code']]);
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
