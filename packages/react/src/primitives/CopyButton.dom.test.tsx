// Whether something was copied: the check, and what a screen reader says. How the button looks is in the pictures.
import { afterEach, expect, jest, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlCodeBlock } from '../composites/CodeBlock.js';
import { NockerlKeyValue } from '../composites/KeyValue.js';
import { NockerlMessage } from '../composites/Message.js';
import { NockerlSystemLine } from '../composites/SystemLine.js';
import { NockerlThinking } from '../composites/Thinking.js';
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

test('it is the same sign everywhere', () => {
  const signs = (part: React.ReactElement): string[] => [...renderToStaticMarkup(part).matchAll(/<button[^>]*nk-copy[^>]*>.*?<svg[^>]*>(.*?)<\/svg>/gs)].map(([, drawing]) => drawing!);
  const nothing = (): void => {};
  const [alone] = signs(<NockerlCopyButton onCopy={nothing} />);
  expect(alone).toContain('<rect x="8" y="8" width="14" height="14" rx="2"');
  const all = [
    <NockerlCodeBlock code="bun test" />,
    <NockerlCodeBlock filename="Input" size="slim" code="bun test" />,
    <NockerlMessage from="agent" onCopy={nothing}>Hm</NockerlMessage>,
    <NockerlKeyValue items={[{ label: 'Session', value: 'sess_3k', mono: true }]} />,
    <NockerlThinking text="Read it first." onCopy={nothing} defaultExpanded />,
    <NockerlSystemLine text="Check-in" line="Look at it" fullText="Look at it, and go on" onCopy={nothing} defaultExpanded />,
  ];
  expect(all.flatMap(signs)).toEqual(all.map(() => alone!));
});
