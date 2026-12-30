// The name of a file is a button for everybody: with the mouse, with the keyboard and with a screen reader. How it looks is in the pictures, and what a real
// browser makes of its lines is in `pictures/file-link.browser.ts`.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlFileLink } from './FileLink.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function show(element: React.ReactElement): Promise<HTMLElement> {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(element));
  return host.querySelector<HTMLElement>('.nk-fl')!;
}
/** Presses a key, and says whether the browser would still do something of its own, like scrolling with Space. */
async function press(at: HTMLElement, key: string, repeat = false): Promise<boolean> {
  let goesOn = true;
  await act(() => void (goesOn = at.dispatchEvent(new window.KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true }))));
  return goesOn;
}

test('it is a button with its path and its lines', async () => {
  const ref = React.createRef<HTMLSpanElement>();
  const name = await show(<NockerlFileLink ref={ref} id="it" className="mine" path="src/line.ts" line={31} lastLine={40} onOpen={() => {}} />);
  expect([name.getAttribute('role'), name.tabIndex, name.getAttribute('aria-label')]).toEqual(['button', 0, 'src/line.ts:31-40, open the file']);
  expect([name.textContent, name.id, name.className, ref.current === name]).toEqual(['src/line.ts:31-40', 'it', 'nk-fl mine', true]);
});

test('a click, Enter and Space open it, and nothing else does', async () => {
  const opened: boolean[] = [];
  const name = await show(<NockerlFileLink path="Dockerfile" onOpen={(from) => opened.push(from === name)} />);
  await act(() => name.click());
  expect([await press(name, 'Enter'), await press(name, ' ')]).toEqual([false, false]);
  expect(opened).toEqual([true, true, true]);
  // Somebody holds the key.
  await press(name, 'Enter', true);
  expect([await press(name, 'Tab'), await press(name, 'a')]).toEqual([true, true]);
  expect(opened.length).toBe(3);
});

test('an app can do something else with a click and a key', async () => {
  const opened: string[] = [];
  const stop = (event: React.SyntheticEvent): void => event.preventDefault();
  const name = await show(<NockerlFileLink path="a.ts" onClick={stop} onKeyDown={stop} onOpen={() => opened.push('it')} />);
  await act(() => name.click());
  await press(name, 'Enter');
  expect(opened).toEqual([]);
});

test('a letter that nobody sees is seen, and heard', async () => {
  const name = await show(<NockerlFileLink path={'src/li‮ne.ts'} onOpen={() => {}} />);
  expect([name.querySelector('.nk-unseen')?.getAttribute('data-label'), name.getAttribute('aria-label')]).toEqual(['U+202E', 'src/li invisible character U+202E ne.ts, open the file']);
});
