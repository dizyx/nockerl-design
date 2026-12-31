// The main button of a dialog while it works. What Enter does otherwise is in pictures/dialog.browser.ts, and the layer in Overlay.dom.test.tsx.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlTextField } from '../primitives/Field.js';
import { NockerlDialog, type NockerlDialogProps } from './Dialog.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
const heard: string[] = [];
afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  heard.length = 0;
  document.body.replaceChildren();
});

async function show({ children = <NockerlTextField label="Name" value="" />, ...props }: Partial<NockerlDialogProps> = {}): Promise<HTMLButtonElement> {
  root ??= createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => {
    root!.render(
      <NockerlDialog open title="Rename the session" confirmLabel="Save" onConfirm={() => heard.push('yes')} onDismiss={() => heard.push('no')} {...props}>
        {children}
      </NockerlDialog>,
    );
    await new Promise((done) => setTimeout(done, 40));
  });
  return [...document.querySelectorAll<HTMLButtonElement>('.nk-dlg-actions button')].at(-1)!;
}
/** What the button says to somebody who sees it, and to somebody who hears it. */
const says = (button: HTMLElement): string => [...button.querySelectorAll('.nk-btn__face')].filter((face) => !face.hasAttribute('aria-hidden')).map((face) => face.textContent).join('');
const press = (key: string): Promise<void> => act(() => void document.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));

test('while it works, the main button says so, and neither a click nor Enter says yes once more', async () => {
  const button = await show({ loadingText: 'Saving…' });
  expect([says(button), button.disabled]).toEqual(['Save', false]);
  await press('Enter');
  await act(() => button.click());
  await show({ loadingText: 'Saving…', loading: true });
  expect([says(button), button.disabled, button.getAttribute('aria-busy')]).toEqual(['Saving…', true, 'true']);
  await press('Enter');
  await act(() => button.click());
  expect(heard).toEqual(['yes', 'yes']);
});

test('it takes the focus by itself when its main button is off and there is no field', async () => {
  const props = { children: 'Words', confirmDisabled: true };
  await show({ ...props, open: false });
  await show(props);
  expect(document.activeElement!.getAttribute('role')).toBe('dialog');
});

test('before something is gone for good, the keyboard begins on the other button, and one Enter too many does nothing', async () => {
  const props = { tone: 'destructive' as const, title: 'Delete the session?', confirmLabel: 'Delete', children: 'Its chat goes with it.' };
  await show({ ...props, open: false });
  await show(props);
  expect(document.activeElement!.textContent).toBe('Cancel');
  // Somebody has clicked on the words, so the dialog itself has the focus.
  const dialog = document.querySelector<HTMLElement>('[role=dialog]')!;
  dialog.focus();
  const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  await act(() => void dialog.dispatchEvent(enter));
  expect(heard).toEqual([]);
});

test('without the other button, it begins at the dialog itself, and with a field in that field', async () => {
  const props = { tone: 'destructive' as const, cancelLabel: null, children: 'Its chat goes with it.' };
  await show({ ...props, open: false });
  await show(props);
  expect(document.activeElement!.getAttribute('role')).toBe('dialog');
  await show({ tone: 'destructive', open: false });
  await act(() => new Promise((gone) => setTimeout(gone, 300)));
  await show({ tone: 'destructive' });
  expect(document.activeElement!.tagName).toBe('INPUT');
  await press('Enter');
  expect(heard).toEqual(['yes']);
});

test('somebody can still leave it meanwhile, and the app decides what that means', async () => {
  await show({ loading: true });
  await press('Escape');
  await act(() => document.querySelector<HTMLElement>('[aria-label=Close]')!.click());
  expect(heard).toEqual(['no', 'no']);
});
