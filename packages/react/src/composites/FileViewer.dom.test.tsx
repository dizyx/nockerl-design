// The window for a file: what it says about each one, what somebody can copy, and what an app hears. How it moves, where it stands and what the keyboard does in it
// is in pictures/file.browser.ts, and its numbers are in fileWindow.test.ts.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { ANNOUNCEMENTS } from '../announce.js';
import { NockerlFileViewer, type NockerlFile, type NockerlFileContent } from '../index.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
const { matchMedia } = window;
const wide = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')!;
const heard: string[] = [];
let isRefused = false;
let root: Root | undefined;
beforeEach(() => {
  heard.length = 0;
  isRefused = false;
  // Everything is at its end at once, and there is a lot of room.
  window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia;
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 1000 });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => (isRefused ? Promise.reject(new Error('NotAllowedError')) : void heard.push(`copied ${text}`)) } });
});
afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  window.matchMedia = matchMedia;
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', wide);
});

async function show(file: NockerlFile | undefined): Promise<void> {
  root ??= createRoot(document.body.appendChild(document.createElement('div')));
  await act(() => root!.render(<NockerlFileViewer file={file} onDismiss={() => void heard.push('closed')} />));
}
const one = (selector: string): HTMLElement | null => document.querySelector<HTMLElement>(`.nk-fv ${selector}`);
/** What there is to press. The two views are one of them. */
const buttons = (): string[] => [...document.querySelectorAll('.nk-fv button')].map((button) => button.getAttribute('aria-label') ?? button.textContent!);
const press = (name: string): Promise<void> => act(async () => [...document.querySelectorAll<HTMLElement>('.nk-fv button')].find((button) => (button.getAttribute('aria-label') ?? button.textContent) === name)!.click());
const said = (): string[] => [...document.getElementById(ANNOUNCEMENTS)!.children].map((line) => line.textContent!);
const TEXT: NockerlFileContent = { kind: 'text', text: '# The pump\n', page: <h1>The pump</h1> };

test('without a file there is nothing, and after it has closed there is nothing again', async () => {
  await show(undefined);
  expect(document.querySelectorAll('.nk-fv').length).toBe(0);
  await show({ path: 'notes/pump.md', content: TEXT });
  expect([one('.nk-fv__window')!.getAttribute('role'), one('.nk-fv__window')!.getAttribute('aria-modal'), one('.nk-fv__window')!.getAttribute('aria-label')]).toEqual(['dialog', 'true', 'pump.md, notes']);
  await press('Close');
  // Only the app closes it.
  expect([heard, one('.nk-fv__window') !== null]).toEqual([['closed'], true]);
  await show(undefined);
  expect(document.querySelectorAll('.nk-fv').length).toBe(0);
});

const failed: NockerlFileContent = { kind: 'failed', why: 'The project does not answer.', onRetry: () => void heard.push('again') };
test.each<[string, NockerlFileContent, string, string[]]>([
  ['an empty one', { kind: 'text', text: ' \n\n', page: <p /> }, 'Nothing in it', []],
  ['one that is too large', { kind: 'large', bytes: 48_000_000, most: 1_000_000 }, 'Too large to showIt has 48 MB. Up to 1 MB can be shown here.', ['Copy its path']],
  ['one that nobody can read', { kind: 'other', what: 'a font' }, 'Nothing to readThis file is a font.', ['Copy its path']],
  ['one of which nobody knows what it is', { kind: 'other' }, 'Nothing to readThere is no text in this file.', ['Copy its path']],
  ['one that has not come', failed, "It can't be openedThe project does not answer.", ['Try again', 'Copy its path']],
  ['one that has not come, and nothing more is known', { kind: 'failed' }, "It can't be opened", ['Copy its path']],
])('%s says so', async (_name, content, words, actions) => {
  await show({ path: 'notes/pump.md', content });
  expect([one('.nk-es')!.textContent, buttons()]).toEqual([words + actions.join(''), ['Close', ...actions]]);
  if (actions.includes('Try again')) await press('Try again');
  expect(heard).toEqual(actions.includes('Try again') ? ['again'] : []);
});

test('with a page, there is "Preview" and "Code". What somebody has chosen stays until it closes', async () => {
  const seen = (): string[] => [one('[role=radio][aria-checked=true]')?.textContent ?? 'nothing to choose', one('.nk-fv__pane[data-shown] .nk-fv__pane[data-shown] h1') ? 'the page' : one('.nk-fv__pane[data-shown] .nk-fv__pane[data-shown] .nk-code') ? 'code' : 'nothing'];
  await show({ path: 'notes/pump.md', content: TEXT });
  expect(seen()).toEqual(['Preview', 'the page']);
  await act(() => [...document.querySelectorAll<HTMLElement>('.nk-fv [role=radio]')].find((view) => view.textContent === 'Code')!.click());
  expect(seen()).toEqual(['Code', 'code']);
  await show({ path: 'notes/parts.md', content: TEXT });
  expect(seen()).toEqual(['Code', 'code']);
  await show(undefined);
  await show({ path: 'notes/pump.md', content: TEXT });
  expect(seen()).toEqual(['Preview', 'the page']);
  // A page has no lines, so a name with one behind it opens as code.
  await show(undefined);
  await show({ path: 'notes/pump.md', line: 1, content: TEXT });
  expect(seen()).toEqual(['Code', 'code']);
  // Without a page there is only code.
  await show({ path: 'notes/pump.md', content: { kind: 'text', text: 'one' } });
  expect(seen()).toEqual(['nothing to choose', 'code']);
});

test('the lines that it is about stand out, and never more than the file has', async () => {
  const marked = (): (string | undefined)[] => [...document.querySelectorAll<HTMLElement>('.nk-fv .nk-code__row--marked')].map((row) => row.dataset['line']);
  const content: NockerlFileContent = { kind: 'text', text: 'one\ntwo\nthree\nfour\n' };
  await show({ path: 'a.ts', line: 2, lastLine: 3, content });
  expect(marked()).toEqual(['2', '3']);
  await show({ path: 'a.ts', line: 4, content });
  expect(marked()).toEqual(['4']);
  // Somebody has written a number that there is not.
  await show({ path: 'a.ts', line: 3, lastLine: 900_000_000, content });
  expect(marked()).toEqual(['3', '4']);
  await show({ path: 'a.ts', line: 90, lastLine: 900_000_000, content });
  expect(marked()).toEqual([]);
});

test('its text can be copied, also while one sees the page, and so can the path of one that is not shown', async () => {
  await show({ path: 'notes/pump.md', content: TEXT });
  await press('Copy');
  expect([heard, said()]).toEqual([['copied # The pump\n'], ['Copied']]);
  await show({ path: 'notes/pump.md', content: { kind: 'other' } });
  await press('Copy its path');
  expect([heard.at(-1), buttons().at(-1), said()]).toEqual(['copied notes/pump.md', 'Copied', ['Copied', 'Copied']]);
  // The browser says no.
  isRefused = true;
  await show({ path: 'notes/parts.md', content: { kind: 'other' } });
  await press('Copy its path');
  expect([heard.length, buttons().at(-1), said().at(-1)]).toEqual([2, 'Copy its path', 'Not copied']);
});

test('a picture that does not come says so, and nobody hears how large it would be', async () => {
  // Here, every picture fails at once.
  await show({ path: 'pictures/pump.png', content: { kind: 'picture', src: 'pump.png', width: 1600, height: 900, bytes: 214_000 } });
  expect([one('.nk-es')!.textContent, one('.nk-fv__folder')!.textContent, buttons()]).toEqual(["It can't be openedCopy its path", 'pictures', ['Close', 'Copy its path']]);
});

test('the next picture has nothing to do with the one before it', async () => {
  await show({ path: 'pictures/pump.png', content: { kind: 'picture', src: 'pump.png' } });
  expect(one('.nk-es')!.textContent).toBe("It can't be openedCopy its path");
  await show({ path: 'pictures/lid.png' });
  expect(one('.nk-fv__pane[data-shown] .nk-spin') !== null).toBe(true);
});

test('React may do everything twice at the beginning, and it still moves', async () => {
  window.matchMedia = (() => ({ matches: false })) as unknown as typeof matchMedia;
  const { requestAnimationFrame: request, cancelAnimationFrame: cancel } = window;
  const waiting = new Map<number, FrameRequestCallback>();
  let [asked, now] = [0, 0];
  Object.assign(globalThis, { requestAnimationFrame: (run: FrameRequestCallback) => (waiting.set(++asked, run), asked), cancelAnimationFrame: (which: number) => void waiting.delete(which) });
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(() =>
    root!.render(
      <React.StrictMode>
        <NockerlFileViewer file={{ path: 'a.ts', content: TEXT }} onDismiss={() => {}} />
      </React.StrictMode>,
    ),
  );
  const before = one('.nk-fv__window')!.style.opacity;
  for (let i = 0; i < 90; i++) {
    now += 16;
    const due = [...waiting.values()];
    waiting.clear();
    await act(() => due.forEach((run) => run(now)));
  }
  expect([before, one('.nk-fv__window')!.style.opacity]).toEqual(['0', '1']);
  Object.assign(globalThis, { requestAnimationFrame: request, cancelAnimationFrame: cancel });
});

test('while it loads, that is said once', async () => {
  await show({ path: 'src/pump.ts' });
  expect([...document.querySelectorAll('.nk-fv [role=status]')].map((place) => place.textContent)).toEqual(['Loading pump.ts']);
});

const BEFORE = 'one\ntwo\nthree\n';
const AFTER = 'one\n2\nthree\nfour\n';
/** What is chosen, what else there is, and what stands behind the folder. */
const choice = (): (string | undefined)[] => [
  [...document.querySelectorAll('.nk-fv [role=radio]')].map((view) => (view.getAttribute('aria-checked') === 'true' ? `[${view.textContent}]` : view.textContent)).join(' '),
  one('.nk-fv__below .nk-lc')?.textContent ?? one('.nk-fv__below .nk-badge')?.textContent,
];
/** What one sees of it: the lines of a change, or of the file. */
const shown = (): string[] => [...document.querySelectorAll('.nk-fv__pane[data-shown] .nk-fv__pane[data-shown] .nk-code__row')].map((row) => `${row.className.match(/added|removed/)?.[0] ?? 'line'} ${row.textContent!.trim()}`);
const choose = (name: string): Promise<void> => act(() => [...document.querySelectorAll<HTMLElement>('.nk-fv [role=radio]')].find((view) => view.textContent === name)!.click());

test('one that has changed opens with that, and "Copy" takes its new text from both views', async () => {
  await show({ path: 'src/pump.ts', change: { before: BEFORE, after: AFTER } });
  expect([choice(), shown()]).toEqual([['[Change] Code', '+2−12 new lines, 1 old line'], ['line one', 'removed two', 'added 2', 'line three', 'added four']]);
  await press('Copy');
  await choose('Code');
  expect([choice()[0], shown()]).toEqual(['Change [Code]', ['line one', 'line 2', 'line three', 'line four']]);
  await press('Copy');
  expect(heard).toEqual([`copied ${AFTER}`, `copied ${AFTER}`]);
  // The next one opens the same way, until the window closes.
  await show({ path: 'src/lid.ts', change: { before: 'a\n', after: 'b\n' } });
  expect(choice()[0]).toBe('Change [Code]');
  await show(undefined);
  await show({ path: 'src/lid.ts', change: { before: 'a\n', after: 'b\n' } });
  expect(choice()[0]).toBe('[Change] Code');
  // A line behind its name opens the code there.
  await show(undefined);
  await show({ path: 'src/pump.ts', line: 2, change: { before: BEFORE, after: AFTER } });
  expect([choice()[0], one('.nk-code__row--marked')!.dataset['line']]).toEqual(['Change [Code]', '2']);
});

test('a page that has changed has all three', async () => {
  await show({ path: 'notes/pump.md', content: TEXT, change: { before: '# The lid\n', after: '# The pump\n' } });
  expect(choice()).toEqual(['[Change] Preview Code', '+1−11 new line, 1 old line']);
  await choose('Preview');
  expect([choice()[0], one('.nk-fv__pane[data-shown] .nk-fv__pane[data-shown] h1')!.textContent]).toEqual(['Change [Preview] Code', 'The pump']);
});

test('a new one opens as always and says so, and one that is gone has only its change', async () => {
  await show({ path: 'src/pump.ts', change: { after: AFTER } });
  expect([choice(), shown()[1]]).toEqual([['', 'new file'], 'line 2']);
  await show({ path: 'notes/pump.md', content: TEXT, change: { after: '# The pump\n' } });
  expect(choice()).toEqual(['[Preview] Code', 'new file']);
  await show(undefined);
  await show({ path: 'src/lid.ts', change: { before: BEFORE } });
  expect([choice(), shown(), buttons()]).toEqual([['', '−33 old lines'], ['removed one', 'removed two', 'removed three'], ['Copy', 'Close', 'Copy code']]);
  // There is no new text, so one can still have the old one.
  await press('Copy');
  expect(heard).toEqual([`copied ${BEFORE}`]);
});

test('while its change loads, nobody sees the code first', async () => {
  const seen = (): (string | undefined)[] => [one('.nk-fv__pane[data-shown] .nk-fv__pane[data-shown] [role=status]')?.textContent, shown()[0], ...choice()];
  await show({ path: 'src/pump.ts', content: { kind: 'text', text: AFTER }, change: {} });
  expect(seen()).toEqual(['Loading pump.ts', undefined, '', undefined]);
  await show({ path: 'src/pump.ts', content: { kind: 'text', text: AFTER }, change: { before: BEFORE, after: AFTER } });
  expect(seen()).toEqual([undefined, 'line one', '[Change] Code', '+2−12 new lines, 1 old line']);
  // Nor the picture, when there is one: what has changed in a drawing comes first, too.
  await show({ path: 'pictures/pump.svg', content: { kind: 'picture', src: 'pump.svg' }, change: {} });
  expect([one('.nk-fv__pane[data-shown] .nk-fv__pane[data-shown] .nk-spin')?.getAttribute('aria-label'), document.querySelectorAll('.nk-fv img').length]).toEqual(['Loading pump.svg', 0]);
});

test('when nobody can show the change, the window says why', async () => {
  await show({ path: 'data/all.json', change: { why: 'This file is larger than 1 MB.' } });
  expect([one('.nk-es')!.textContent, choice(), buttons()]).toEqual(['Nothing to compareThis file is larger than 1 MB.Copy its path', ['', undefined], ['Close', 'Copy its path']]);
  // Somebody else has compared the lines.
  await show({ path: 'src/pump.ts', change: { lines: [{ kind: 'same', text: 'one' }, { kind: 'added', text: 'two' }] } });
  expect([choice(), shown()]).toEqual([['', '+11 new line'], ['line one', 'added two']]);
  await press('Copy');
  expect(heard).toEqual(['copied one\ntwo']);
});

test('a server can draw the page around it', () => {
  expect(renderToStaticMarkup(<NockerlFileViewer file={undefined} onDismiss={() => {}} />)).toBe('');
  expect(renderToStaticMarkup(<NockerlFileViewer file={{ path: 'notes/pump.md', content: TEXT }} onDismiss={() => {}} />)).toContain('aria-label="pump.md, notes"');
});
