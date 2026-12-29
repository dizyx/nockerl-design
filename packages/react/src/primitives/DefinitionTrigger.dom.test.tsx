// A word in a text that has an explanation: it is a button, and passes on whatever a tooltip gives it.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlTooltip } from '../behaviors/Tooltip.js';
import { NockerlDefinitionTrigger } from './DefinitionTrigger.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function show(element: React.ReactElement): Promise<HTMLButtonElement> {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(element));
  return host.querySelector('button')!;
}

test('it is a button with nothing but its word, and sends no form', async () => {
  const ref = React.createRef<HTMLButtonElement>();
  const heard: string[] = [];
  const word = await show(
    <NockerlDefinitionTrigger ref={ref} className="mine" title="more" onClick={() => heard.push('click')}>
      cap
    </NockerlDefinitionTrigger>,
  );
  await act(() => word.click());
  expect([word.type, word.textContent, word.className, word.title, ref.current === word, heard]).toEqual(['button', 'cap', 'nk-dfn mine', 'more', true, ['click']]);
});

test('with a tooltip around it, the mouse brings the explanation, and a screen reader hears it with the word', async () => {
  const word = await show(
    <NockerlTooltip text="The longest time that it waits." delayMs={0}>
      <NockerlDefinitionTrigger>cap</NockerlDefinitionTrigger>
    </NockerlTooltip>,
  );
  expect([word.getAttribute('aria-description'), document.querySelectorAll('[role=tooltip]').length]).toEqual(['The longest time that it waits.', 0]);
  await act(() => void word.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })));
  await act(() => new Promise((done) => setTimeout(done, 50)));
  expect(document.querySelector('[role=tooltip]')!.textContent).toBe('The longest time that it waits.');
});
