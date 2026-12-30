// What a diff says, copies and opens. How lines are compared is in compare.test.ts and diffRows.test.ts, how it looks is in the
// pictures, and what only a browser knows is in pictures/diff.browser.ts.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { contrast, THEMES } from '../../../../scripts/contrast';
import { NOCKERL_DIFF_STYLES, NockerlDiff, type NockerlDiffProps } from './Diff.js';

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

async function mount(props: NockerlDiffProps) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (next: NockerlDiffProps): Promise<void> => act(() => root!.render(<NockerlDiff {...next} />));
  await render(props);
  const all = (selector: string): HTMLElement[] => [...host.querySelectorAll<HTMLElement>(selector)];
  return {
    render,
    /** What is in front of a line, and the line. */
    rows: () => all('.nk-code__row').map((row) => `${row.dataset['front']}|${row.textContent!.trimEnd()}`),
    words: (selector: string) => all(selector).map((one) => one.textContent),
    click: (selector: string) => act(async () => all(selector)[0]!.click()),
  };
}

const LINES = Array.from({ length: 12 }, (_, i) => `line ${i + 1}`);
const [OLD, NEW] = [LINES.join('\n'), LINES.join('\n').replace('line 10', 'line 10, new')];

test('a screen reader hears how much has changed, and which lines are new and old', async () => {
  const { words, render } = await mount({ path: 'src/net/wait.ts', before: 'a\nb', after: 'a\nc\nd' });
  expect(words('.nk-diff__said')).toEqual(['2 new lines, 1 old line']);
  // `ins` and `del` mean that by themselves. The signs are only for the eye.
  expect([words('del.nk-code__row'), words('ins.nk-code__row'), words('span.nk-code__row')]).toEqual([['b\n'], ['c\n', 'd\n'], ['a\n']]);
  expect(document.querySelector('pre')!.getAttribute('aria-label')).toBe('Changes in wait.ts');
  await render({ before: 'a', after: 'b' });
  expect(document.querySelector('pre')!.getAttribute('aria-label')).toBe('Changes');
});

test('the head has the file, whether it is new, and the counts, which take the place of a file that nobody named', async () => {
  const { words, render } = await mount({ path: 'src/net/wait.ts', language: 'TypeScript', isNew: true, after: 'a' });
  expect([words('.nk-diff__folder'), words('.nk-diff__file')]).toEqual([['src/net/'], ['wait.ts']]);
  expect(words('.nk-code__tools')).toEqual(['typescriptnew file+1-01 new line, 0 old lines']);
  await render({ before: 'a', after: 'b' });
  expect([words('.nk-code__name'), words('.nk-code__tools')]).toEqual([['+1-11 new line, 1 old line'], ['']]);
});

test('a button behind the path copies all of it, and the other one still copies the new text', async () => {
  const { words, render, click } = await mount({ path: 'src/net/wait.test.ts', before: 'a', after: 'b' });
  const [path, code] = ['button[aria-label="Copy the path"]', 'button[aria-label="Copy code"]'];
  await click(path);
  await click(code);
  expect(copied).toEqual(['src/net/wait.test.ts', 'b']);
  // What stands there is still the path, and nothing else. Its ending holds the button.
  expect([words('.nk-code__name'), words('.nk-diff__last')]).toEqual([['src/net/wait.test.ts'], ['.test.ts']]);
  // Without an ending, or with a long one, it is the last letter, also when that is no simple one.
  for (const [name, last] of [['Dockerfile', 'e'], ['notes/🌱', '🌱'], ['gradle.properties', 's']] as const) {
    await render({ path: name, before: 'a', after: 'b' });
    expect([words('.nk-code__name'), words('.nk-diff__last')]).toEqual([[name], [last]]);
  }
  for (const none of [undefined, '']) {
    await render({ path: none, before: 'a', after: 'b' });
    expect(words(path)).toEqual([]);
  }
});

test('the words that changed are marked', async () => {
  const { words } = await mount({ before: 'let wait = 1000;', after: 'let wait = 3000;' });
  expect([words('del .nk-diff__word'), words('ins .nk-diff__word')]).toEqual([['1000'], ['3000']]);
});

test('the old and the new number stand in front of the lines in the regular size, and in a card only the signs', async () => {
  const { rows, render } = await mount({ before: 'x\na\nb', after: 'a\nc' });
  expect(rows()).toEqual([' 1     -|x', ' 2   1  |a', ' 3     -|b', '     2 +|c']);
  await render({ before: 'a\nb', after: 'a\nc', size: 'slim' });
  expect(rows()).toEqual([' |a', '-|b', '+|c']);
  await render({ before: 'a\nb', after: 'a\nc', size: 'slim', showLineNumbers: true });
  expect(rows()[1]).toBe(' 2     -|b');
});

test('folded lines open with a click, and the keyboard goes on from there', async () => {
  const { rows, words, click } = await mount({ size: 'slim', before: OLD, after: NEW });
  expect(words('button.nk-diff__band')).toEqual(['Expand 6 unchanged lines']);
  expect(rows()[0]).toBe(' |line 7');
  await click('button.nk-diff__band');
  expect([words('button.nk-diff__band'), rows().length, rows()[0]]).toEqual([[], 13, ' |line 1']);
  expect(document.activeElement!.className).toBe('nk-code__part');
});

test('the place is a row of its own, above the lines that are folded up there', async () => {
  const { words } = await mount({ before: OLD, after: NEW });
  expect(words('.nk-diff__band')).toEqual(['@@ -1,12 +1,12 @@', 'Expand 6 unchanged lines']);
  expect([words('.nk-diff__place'), words('button.nk-diff__band')]).toEqual([['@@ -1,12 +1,12 @@'], ['Expand 6 unchanged lines']]);
});

test('it copies the new text, also from lines that somebody else has compared', async () => {
  const { click, render } = await mount({ before: 'a\nb\n', after: 'a\nc\n' });
  await click('.nk-code__copy');
  await render({ lines: [{ kind: 'same', text: 'a' }, { kind: 'removed', text: 'b' }, { kind: 'added', text: 'c' }] });
  await click('.nk-code__copy');
  await render({ before: 'a', after: 'b', copyText: 'git apply' });
  await click('.nk-code__copy');
  expect(copied).toEqual(['a\nc\n', 'a\nc', 'git apply']);
});

test('a long one shows its first lines, and all of them after a click', async () => {
  const asked: boolean[] = [];
  const props: NockerlDiffProps = { before: '', after: OLD, maxLines: 5, onExpandedChange: (next) => void asked.push(next) };
  const { rows, words, click, render } = await mount(props);
  expect([rows().length, words('.nk-code__more')]).toEqual([5, ['Show all 12 lines']]);
  await click('.nk-code__more');
  expect([rows().length, words('.nk-code__more'), asked]).toEqual([12, ['Show less'], [true]]);
  await render({ ...props, expanded: false });
  expect(rows().length).toBe(5);
  await render({ ...props, maxLines: 12 });
  expect(words('.nk-code__more')).toEqual([]);
});

test('it says when it did not compare, and when only the ends of the lines are different', async () => {
  const { rows, words, render } = await mount({ before: 'a\r\nb\r\n', after: 'a\nb\n' });
  expect(words('.nk-diff__band')).toEqual(['Only the line breaks are different.', '@@ -1,2 +1,2 @@']);
  await render({ before: 'a\nb', after: 'a\nb' });
  expect(words('.nk-diff__band')).toEqual(['@@ -1,2 +1,2 @@']);
  await render({ before: 'a', after: 'b\n'.repeat(5001), maxLines: 1 });
  expect([words('.nk-diff__band'), rows(), words('.nk-diff__counts')]).toEqual([['More than 5,000 lines are not compared. This is the new text.'], ['   1  |b'], []]);
});

test('every word can be read: on the wash of its row, on the stronger one of a changed word, the place on its own, and the folder and the two numbers in the head', () => {
  const css = (pattern: RegExp): string => pattern.exec(NOCKERL_DIFF_STYLES)![1]!;
  const strong = Number(css(/nk-diff__word \{ background: color-mix\(in srgb, var\(--nk-diff-tone\) (\d+)%/));
  for (const theme of THEMES) {
    for (const [kind, tone] of [['added', 'success'], ['removed', 'error']] as const) {
      const color = `var(--color-status-${tone})`;
      const row = Number(css(new RegExp(`nk-code__row--${kind} \\{ --nk-code-ground: color-mix\\(in srgb, var\\(--color-status-${tone}\\) (\\d+)%`)));
      const words = css(new RegExp(`nk-code__row--${kind} \\{.*? color: (color-mix\\(.+?\\)\\)); \\}`));
      const changed = css(/nk-diff__word \{.*? color: (color-mix\(.+?\)\)); \}/).replace('var(--nk-diff-tone)', color);
      // Two washes of one color are one that is stronger.
      for (const [ink, wash] of [[words, row], [changed, 100 - ((100 - row) * (100 - strong)) / 100]] as const) expect(contrast(ink, `color-mix(in srgb, ${color} ${wash}%, transparent)`, 'color-canvas-alt', theme), `${kind} ${wash} ${theme}`).toBeGreaterThan(4.5);
    }
    const [, place, ground] = /nk-diff__place \{.*? color: (color-mix\(.+?\)\)); background: (color-mix\(.+? transparent\));/.exec(NOCKERL_DIFF_STYLES)!;
    expect(contrast(place!, ground!, 'color-canvas-alt', theme), `place ${theme}`).toBeGreaterThan(4.5);
    for (const one of ['folder', 'new', 'old']) {
      const ink = css(new RegExp(`nk-diff__${one} \\{ color: (.+?); \\}`));
      for (const ground of ['color-card-surface3', 'color-canvas-alt']) expect(contrast(ink, 'transparent', ground, theme), `${one} ${ground} ${theme}`).toBeGreaterThan(4.5);
    }
  }
});
