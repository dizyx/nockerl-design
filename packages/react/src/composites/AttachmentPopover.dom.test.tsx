// The pictures that wait above the message box: what each of them is called, and what happens when one goes. Where the focus is with the box around them stands
// in ChatInput.dom.test.tsx.
import { afterEach, expect, spyOn, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlAttachmentPopover, type NockerlAttachment } from './AttachmentPopover.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

async function show(attachments: NockerlAttachment[], more: { disabled?: boolean | undefined } = {}) {
  const heard: number[] = [];
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (all: NockerlAttachment[]): Promise<void> => act(() => root!.render(<NockerlAttachmentPopover attachments={all} onRemove={(i) => heard.push(i)} {...more} />));
  await render(attachments);
  return { host, heard, render, pictures: () => [...host.querySelectorAll('img')], buttons: () => [...host.querySelectorAll('button')] };
}

test('each picture has a name, and so has the button that takes it away', async () => {
  const { pictures, buttons, heard } = await show([{ src: 'data:,a', alt: 'A plan' }, { src: 'data:,b' }]);
  expect(pictures().map(({ alt }) => alt)).toEqual(['A plan', 'Attachment 2']);
  expect(buttons().map((one) => one.getAttribute('aria-label'))).toEqual(['Remove A plan', 'Remove attachment 2']);
  await act(() => buttons()[1]!.click());
  expect(heard).toEqual([1]);
});

test('without a picture there is nothing, and switched off nobody can take one away', async () => {
  expect((await show([])).host.childElementCount).toBe(0);
  await act(() => root!.unmount());
  const { buttons, heard } = await show([{ src: 'data:,a' }], { disabled: true });
  await act(() => buttons()[0]!.click());
  expect([buttons()[0]!.disabled, heard]).toEqual([true, []]);
});

test('when one goes, the others stay the same pictures, also when two of them are alike', async () => {
  const complaints = spyOn(console, 'error');
  const [a, b, c] = ['a', 'b', 'a'].map((name) => ({ src: `data:,${name}` })) as [NockerlAttachment, NockerlAttachment, NockerlAttachment];
  const { pictures, render } = await show([a, b, c]);
  const before = pictures();
  await render([a, c]);
  const after = pictures();
  // React says it when two of them have the same name.
  expect([after.length, after[0] === before[0], after[1] === before[2], complaints.mock.calls.length]).toEqual([2, true, true, 0]);
  complaints.mockRestore();
});

test('after one is gone, the focus only goes to another one when it would be nowhere', async () => {
  const all = ['a', 'b', 'c'].map((name) => ({ src: `data:,${name}`, alt: name }));
  const { buttons, render } = await show(all);
  const focused = (): string => document.activeElement?.getAttribute('aria-label') ?? document.activeElement!.tagName;
  const remove = async (i: number, left: NockerlAttachment[]): Promise<void> => {
    buttons()[i]!.focus();
    await act(() => buttons()[i]!.click());
    await render(left);
  };
  await remove(0, all.slice(1));
  expect(focused()).toBe('Remove b');
  // An app can put it somewhere else.
  const field = document.body.appendChild(document.createElement('input'));
  buttons()[0]!.focus();
  await act(() => buttons()[0]!.click());
  field.focus();
  await render(all.slice(2));
  expect(focused()).toBe('INPUT');
  // One that comes later takes it from nobody.
  field.blur();
  await render(all);
  expect(focused()).toBe('BODY');
});
