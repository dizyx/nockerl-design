// What somebody does with the name of the file above a change: he opens the file, or he copies its path. Where the check stands and what a finger hits is in
// pictures/diff.browser.ts, because only a browser knows that.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlDiff } from '../composites/Diff.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let copied: string[] = [];
let ticks: number[] = [];
let opened: (string | null)[] = [];
beforeEach(() => {
  jest.useFakeTimers();
  [copied, ticks, opened] = [[], [], []];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => void copied.push(text) } });
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (long: number) => ticks.push(long) });
});
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
  jest.useRealTimers();
});

const PATH = 'src/pages/Footer.tsx';
async function show(path: string | undefined, onOpen?: (from: HTMLElement) => void) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(<NockerlDiff path={path} onOpen={onOpen} before="a" after="b" />));
  const name = host.querySelector<HTMLElement>('.nk-diff__file');
  /** Something happens at the name. Says whether the browser may still do what it always does then. */
  const send = async (type: string, more: PointerEventInit & KeyboardEventInit = {}): Promise<boolean> => {
    const Kind = type.startsWith('pointer') ? PointerEvent : type.startsWith('key') ? KeyboardEvent : MouseEvent;
    let isFree = true;
    await act(async () => void (isFree = name!.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, ...more }))));
    return isFree;
  };
  return {
    name,
    send,
    words: () => host.querySelector('.nk-code__name')!.textContent,
    wait: (ms: number) => act(async () => void jest.advanceTimersByTime(ms)),
    hasCheck: () => host.querySelector('.nk-diff__check')!.classList.contains('is-there'),
    heard: () => [...document.querySelectorAll('#nockerl-announcements > div')].map((line) => line.textContent),
  };
}
const opens = (from: HTMLElement): void => void opened.push(from.textContent);
const FINGER = { pointerType: 'touch', isPrimary: true };

test('a tap on the name opens the file, and so do Enter and Space', async () => {
  const { name, send, words } = await show(PATH, opens);
  expect([words(), name!.textContent, name!.getAttribute('role'), name!.tabIndex]).toEqual([PATH, 'Footer.tsx', 'button', 0]);
  expect([name!.getAttribute('aria-label'), name!.getAttribute('aria-description')]).toEqual(['Footer.tsx, open the file', 'Hold it, or press the menu key, to copy the path']);
  await send('click', { detail: 1 });
  expect([await send('keydown', { key: 'Enter' }), await send('keydown', { key: ' ' }), await send('keydown', { key: 'a' })]).toEqual([false, false, true]);
  // It gets the name itself, so a window can grow out of it.
  expect([opened, copied]).toEqual([['Footer.tsx', 'Footer.tsx', 'Footer.tsx'], []]);
});

test('whoever holds the name copies the whole path, sees a check for two seconds, and opens nothing', async () => {
  const { send, wait, hasCheck, heard } = await show(PATH, opens);
  await send('pointerdown', FINGER);
  await wait(499);
  expect([copied, hasCheck()]).toEqual([[], false]);
  await wait(1);
  expect([copied, ticks, hasCheck(), heard()]).toEqual([[PATH], [16], true, ['Copied']]);
  // A phone sends all of that when the finger goes away.
  await send('contextmenu');
  await send('pointerup', FINGER);
  await send('click', { detail: 1 });
  expect([copied, opened]).toEqual([[PATH], []]);
  await wait(1900);
  expect(hasCheck()).toBe(true);
  await wait(200);
  expect(hasCheck()).toBe(false);
});

test('the right button of a mouse and the menu key copy it as well, and the browser shows no menu of its own', async () => {
  const { send } = await show(PATH, opens);
  await send('pointerdown', { pointerType: 'mouse', isPrimary: true, button: 2 });
  expect([await send('contextmenu'), copied]).toEqual([false, [PATH]]);
  ticks = [];
  await send('keydown', { key: 'ContextMenu' });
  expect([await send('contextmenu'), copied, opened, ticks]).toEqual([false, [PATH, PATH], [], []]);
});

test('without a file to open the name is no link. A click does nothing, and a key copies the path', async () => {
  const { name, send, hasCheck } = await show(PATH);
  expect([name!.className, name!.getAttribute('aria-label'), name!.hasAttribute('aria-description')]).toEqual(['nk-diff__file', 'Footer.tsx, copy the path', false]);
  // Somebody clicks into the words, for example to mark one of them. That must not take what he has in his clipboard.
  await send('click', { detail: 1 });
  expect([copied, hasCheck()]).toEqual([[], false]);
  await send('keydown', { key: 'Enter' });
  // A screen reader clicks without a pointer.
  await send('click', { detail: 0 });
  await send('pointerdown', { pointerType: 'mouse', isPrimary: true, button: 2 });
  await send('contextmenu');
  expect([copied, hasCheck()]).toEqual([[PATH, PATH, PATH], true]);
});

test('no check when the browser does not allow it', async () => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  const { send, hasCheck, heard } = await show(PATH);
  await send('contextmenu');
  expect([hasCheck(), heard(), ticks]).toEqual([false, ['Not copied'], []]);
});

test('a path without a folder, one that is only a folder, and none', async () => {
  expect((await show('Dockerfile', opens)).name!.getAttribute('aria-label')).toBe('Dockerfile, open the file');
  const { name, send } = await show('C:\\garden\\beds.kt', opens);
  await send('contextmenu');
  expect([name!.textContent, copied]).toEqual(['beds.kt', ['C:\\garden\\beds.kt']]);
  for (const path of ['src/pages/', '', undefined]) expect([path, (await show(path, opens)).name === null]).toEqual([path, true]);
  // A letter that nobody sees is seen, and heard.
  expect((await show('src/Foo\u202Eter.tsx', opens)).name!.getAttribute('aria-label')).toBe('Foo invisible character U+202E ter.tsx, open the file');
});
