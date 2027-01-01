// A field for a prompt has a microphone, and somebody can say what he would have to type. How it looks is in the pictures, and where everything stands and how
// it moves is in pictures/prompt.browser.ts. What it has in common with the text field is in primitives/Field.dom.test.tsx.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlButton } from '../primitives/Button.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { NockerlIconButton } from '../primitives/IconButton.js';
import { NockerlTextArea, type NockerlFieldRecording, type NockerlTextAreaProps } from './TextArea.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let heard: string[] = [];
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
  heard = [];
});

const says = (phase: NockerlFieldRecording['phase'], more: Partial<NockerlFieldRecording> = {}): NockerlFieldRecording => ({
  phase,
  elapsedLabel: '0:48',
  onCancel: () => void heard.push('cancel'),
  onDone: () => void heard.push('done'),
  onRetry: () => void heard.push('again'),
  ...more,
});
async function show(first: Partial<NockerlTextAreaProps> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const hear = { onChange: (text: string) => void heard.push(text), onMic: () => void heard.push('mic') };
  const render = (more: Partial<NockerlTextAreaProps>): Promise<void> => act(() => root!.render(<NockerlTextArea label="What should it do?" value="" {...hear} {...more} />));
  await render(first);
  const field = (): HTMLTextAreaElement => host.querySelector('textarea')!;
  /** What somebody can press, as a screen reader hears it. */
  const buttons = (): string[] =>
    [...host.querySelectorAll('button')].filter((one) => !one.disabled && !one.closest('[inert]')).map((one) => one.getAttribute('aria-label') ?? one.textContent!);
  const press = (name: string): Promise<void> => act(() => [...host.querySelectorAll('button')].find((one) => (one.getAttribute('aria-label') ?? one.textContent) === name)!.click());
  /** What has the keyboard, by its name. */
  const at = (): string | null => {
    const one = document.activeElement!;
    return one === field() ? 'the field' : one === document.body ? 'nowhere' : (one.getAttribute('aria-label') ?? one.textContent);
  };
  return { host, render, field, buttons, press, at };
}
const MIC = 'Voice input, What should it do?';
/** A cross at the end of the first line, that takes the field away. */
const CROSS = 'Take it away';
const cross = <NockerlIconButton variant="plain" icon={<NockerlIcon name="x" />} label={CROSS} />;
const account = <NockerlButton variant="ghost" text="Personal 2" />;

test('the field, the corner, the accessory and the microphone stand in this order', async () => {
  const { host } = await show({ accessory: account, corner: cross });
  /** What stands in the field, as far as it is one of the four. */
  const places = (): string[] =>
    [...host.querySelector('.nk-area__well')!.children].flatMap((one) => {
      if (one.tagName === 'TEXTAREA') return ['the field'];
      if (one.classList.contains('nk-area__corner')) return ['the corner'];
      if (one.classList.contains('nk-area__with')) return ['the accessory'];
      if (one.classList.contains('nk-area__end')) return ['the microphone'];
      return [];
    });
  expect(places()).toEqual(['the field', 'the corner', 'the accessory', 'the microphone']);
});

test('while somebody speaks the corner fades and cannot be reached, and afterwards it can', async () => {
  const { host, buttons, render } = await show({ value: 'Water it', corner: cross });
  /** Whether something lies about the corner that takes it away. */
  const hidden = (): boolean => host.querySelector('.nk-area__corner')!.closest('[inert]') !== null;
  expect([hidden(), buttons()]).toEqual([false, [CROSS, MIC]]);
  await render({ value: 'Water it', corner: cross, recording: says('recording') });
  expect([hidden(), buttons()]).toEqual([true, ['Cancel', 'Done']]);
  await render({ value: 'Water it', corner: cross, recording: says('transcribing') });
  expect([hidden(), buttons()]).toEqual([true, ['Cancel']]);
  await render({ value: 'Water it', corner: cross });
  expect([hidden(), buttons()]).toEqual([false, [CROSS, MIC]]);
});

test('without a corner there is no place for one, and neither is there in a field without a microphone', async () => {
  const { host, render } = await show({ value: 'Water it', accessory: account });
  const places = (): number => host.querySelectorAll('.nk-area__corner, .nk-area__well--corner').length;
  expect(places()).toBe(0);
  await render({ value: 'Water it', onMic: undefined, corner: cross });
  expect(places()).toBe(0);
});

test('the microphone says to which field it belongs, and is off with its field, or when the app says so', async () => {
  const { buttons, press, render } = await show();
  expect(buttons()).toEqual([MIC]);
  await press(MIC);
  expect(heard).toEqual(['mic']);
  for (const off of [{ micDisabled: true }, { disabled: true }, { readOnly: true }]) {
    await render(off);
    expect(buttons()).toEqual([]);
  }
});

test('while somebody speaks, the check is the only filled button, and nobody can type or press anything else', async () => {
  const account = <NockerlButton variant="ghost" text="Personal 2" />;
  const { host, buttons, press, render, field } = await show({ value: 'Water it', accessory: account });
  expect([buttons(), field().readOnly]).toEqual([['Personal 2', MIC], false]);
  await render({ value: 'Water it', accessory: account, recording: says('recording') });
  expect([buttons(), field().readOnly, field().value]).toEqual([['Cancel', 'Done'], true, 'Water it']);
  expect([...host.querySelectorAll('.nk-ico--filled-circle, .nk-btn--primary')].map((one) => one.getAttribute('aria-label'))).toEqual(['Done']);
  await press('Done');
  await press('Cancel');
  expect(heard).toEqual(['done', 'cancel']);
});

test('while the words are on their way there is only a way back, and after an error also another try', async () => {
  const { host, buttons, press, render } = await show({ recording: says('transcribing') });
  expect(buttons()).toEqual(['Cancel']);
  await render({ recording: says('error', { errorMessage: 'Nothing was heard' }) });
  expect([buttons(), host.querySelector('.nk-hud')!.textContent]).toEqual([['Cancel', 'Try again'], 'Nothing was heard']);
  await press('Try again');
  expect(heard).toEqual(['again']);
  await render({ recording: says('error', { errorMessage: 'Nothing was heard', onRetry: undefined }) });
  expect(buttons()).toEqual(['Cancel']);
  await render({ recording: says('paused') });
  expect(buttons()).toEqual(['Cancel', 'Done']);
});

test('when it is over, the field is as before, and a moment later nothing of the recording is left', async () => {
  const { host, buttons, render, field } = await show({ value: 'Water it', recording: says('recording') });
  await render({ value: 'Water it' });
  expect([buttons(), field().readOnly, field().value, host.querySelector('.nk-hud') !== null]).toEqual([[MIC], false, 'Water it', true]);
  await act(() => new Promise((gone) => setTimeout(gone, 200)));
  expect(host.querySelector('.nk-hud') !== null).toBe(false);
});

test('whoever works with the keyboard is on the check, then in the field, and is behind the words in the end', async () => {
  const { host, render, field, at } = await show({ value: 'Water it' });
  const mic = host.querySelector<HTMLElement>('.nk-ico')!;
  await act(() => mic.focus());
  await render({ value: 'Water it', recording: says('recording') });
  expect([at(), document.activeElement === mic]).toEqual(['Done', true]);
  await render({ value: 'Water it', recording: says('transcribing') });
  // Not on "Cancel": one more press on the check, a little too late, would throw the words away.
  expect(at()).toBe('the field');
  await render({ value: 'Water it every day' });
  expect([at(), field().selectionStart, field().selectionEnd]).toEqual(['the field', 18, 18]);
});

test('whoever writes when a recording begins goes on with the check, and whoever is somewhere else stays there', async () => {
  const { host, render, at, field } = await show();
  await act(() => field().focus());
  await render({ recording: says('recording') });
  expect(at()).toBe('Done');
  const other = host.appendChild(document.createElement('input'));
  other.setAttribute('aria-label', 'Name');
  await act(() => other.focus());
  await render({ recording: says('transcribing') });
  await render({ value: 'Water it' });
  expect(at()).toBe('Name');
});

test('without a microphone it is the field that it always was, and its label can be left to a screen reader', async () => {
  const { host, render, field } = await show({ onMic: undefined });
  const around = (): number => host.querySelectorAll('.nk-area__well--prompt, .nk-area__well button').length;
  expect([around(), host.querySelector('label')?.textContent, field().getAttribute('aria-label')]).toEqual([0, 'What should it do?', null]);
  await render({ onMic: undefined, showLabel: false });
  expect([around(), host.querySelector('label')?.textContent, field().getAttribute('aria-label')]).toEqual([0, undefined, 'What should it do?']);
});

/** Without a browser a field has no height. One of several lines is as high as its lines. */
const area = HTMLTextAreaElement.prototype as unknown as Record<string, unknown>;
const ownScrollHeight = Object.getOwnPropertyDescriptor(area, 'scrollHeight');
const manyLines = (): void => {
  Object.defineProperty(area, 'scrollHeight', {
    configurable: true,
    get(this: HTMLTextAreaElement) {
      return this.value.split('\n').length * 22;
    },
  });
};
const TEXT = Array.from({ length: 6 }, (_, i) => `Line ${i + 1}`).join('\n');
afterEach(() => {
  if (ownScrollHeight) Object.defineProperty(area, 'scrollHeight', ownScrollHeight);
  else Reflect.deleteProperty(area, 'scrollHeight');
});

test('without restRows there is no sign over the field, also with a long text', async () => {
  manyLines();
  const { host } = await show({ value: TEXT });
  expect(host.querySelector('.nk-area__rest') !== null).toBe(false);
});

test('with restRows it lies over long words only while nobody is in the field and nobody records', async () => {
  manyLines();
  const { host, render, field } = await show({ value: TEXT, restRows: 2 });
  const rests = (): boolean => host.querySelector('.nk-area__rest') !== null;
  expect(rests()).toBe(true);
  await act(() => field().focus());
  expect(rests()).toBe(false);
  await render({ value: TEXT, restRows: 2, recording: says('recording') });
  expect(rests()).toBe(false);
});
