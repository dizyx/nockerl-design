// The buttons of a window. Where it stands, where the keyboard begins and how somebody pulls it down is in pictures/window.browser.ts.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlTextField } from '../primitives/Field.js';
import { NockerlWindow, type NockerlWindowProps } from './Window.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
const heard: string[] = [];
afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  heard.length = 0;
  document.body.replaceChildren();
});

/** Its buttons at the lower right. */
async function show(props: Partial<NockerlWindowProps> = {}): Promise<HTMLButtonElement[]> {
  root ??= createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => {
    root!.render(
      <NockerlWindow open title="New task" confirmLabel="Create task" onConfirm={() => heard.push('yes')} onDismiss={() => heard.push('no')} {...props}>
        <NockerlTextField label="Name" value="" />
      </NockerlWindow>,
    );
    await new Promise((done) => setTimeout(done, 40));
  });
  return [...document.querySelectorAll<HTMLButtonElement>('.nk-win__foot button')];
}
/** What a button says to somebody who sees it. One that can also say something else has both words in it. */
const says = (button: HTMLElement): string => (button.querySelector('.nk-btn__face:not([aria-hidden])') ?? button).textContent;
const press = (key: string): Promise<void> => act(() => void document.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));

test('it is a dialog with its title, and with "Cancel" and the main button', async () => {
  const buttons = await show();
  const dialog = document.querySelector('[role=dialog]')!;
  expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)!.textContent).toBe('New task');
  expect(buttons.map(says)).toEqual(['Cancel', 'Create task']);
  await act(() => buttons[1]!.click());
  await act(() => buttons[0]!.click());
  expect(heard).toEqual(['yes', 'no']);
  expect((await show({ cancelLabel: null })).map(says)).toEqual(['Create task']);
});

test('without words for the main button there are no buttons, and Enter says nothing', async () => {
  expect((await show({ confirmLabel: undefined })).length).toBe(0);
  await press('Enter');
  expect(heard).toEqual([]);
});

test('while it works, or when something is missing, nobody can say yes, and he can still close it', async () => {
  for (const props of [{ loading: true, loadingText: 'Creating…' }, { confirmDisabled: true }]) {
    const [cancel, main] = await show(props);
    expect([says(main!), main!.disabled]).toEqual([props.loading ? 'Creating…' : 'Create task', true]);
    await act(() => main!.click());
    await press('Enter');
    await act(() => cancel!.click());
    await press('Escape');
    expect(heard.splice(0)).toEqual(['no', 'no']);
  }
});
