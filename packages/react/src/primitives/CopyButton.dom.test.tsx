// Whether something was copied: the check, and what a screen reader says. How the button looks is in the pictures.
import { afterEach, expect, jest, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlCopyButton } from './CopyButton.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
  jest.useRealTimers();
});

async function click(onCopy: () => void | Promise<void>): Promise<{ checked: () => boolean; heard: () => string[] }> {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(() => root!.render(<NockerlCopyButton onCopy={onCopy} />));
  await act(async () => host.querySelector('button')!.click());
  return {
    checked: () => host.querySelector('button')!.classList.contains('is-copied'),
    heard: () => [...document.querySelectorAll('#nockerl-announcements > div')].map((line) => line.textContent!),
  };
}

test('after copying there is a check for two seconds, and "Copied" is read out', async () => {
  jest.useFakeTimers();
  const { checked, heard } = await click(() => {});
  expect(checked()).toBe(true);
  expect(heard()).toEqual(['Copied']);
  await act(() => void jest.advanceTimersByTime(1900));
  expect(checked()).toBe(true);
  await act(() => void jest.advanceTimersByTime(200));
  expect(checked()).toBe(false);
});

test('the check waits until the clipboard has it', async () => {
  let arrive = (): void => {};
  const { checked, heard } = await click(() => new Promise((done) => (arrive = done)));
  expect([checked(), heard()]).toEqual([false, []]);
  await act(async () => arrive());
  expect([checked(), heard()]).toEqual([true, ['Copied']]);
});

test.each([
  ['the browser says no', () => Promise.reject(new Error('NotAllowedError'))],
  // On a page without https there is no clipboard, so asking for it already fails.
  ['there is no clipboard', () => { throw new TypeError('undefined is not an object'); }],
] as const)('no check when %s, and "Not copied" is read out', async (_why, onCopy) => {
  const { checked, heard } = await click(onCopy);
  expect([checked(), heard()]).toEqual([false, ['Not copied']]);
});
