// What somebody does with the message box: writing, sending, recording, and pictures that wait. What stands on its line is in MessageLine.dom.test.tsx, and
// how it looks is in the pictures.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlChatInput, type NockerlChatInputProps } from './ChatInput.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let heard: string[] = [];
beforeEach(() => void (heard = []));
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

/** The box in an app that keeps what somebody writes, and takes away what he removes. */
function Page({ value: first = '', attachments: all, ...props }: Partial<NockerlChatInputProps>) {
  const [value, setValue] = React.useState(first);
  const [pictures, setPictures] = React.useState(all);
  return (
    <NockerlChatInput
      value={value}
      onValueChange={(next) => {
        heard.push(`writes ${next}`);
        setValue(next);
      }}
      onSend={() => {
        heard.push(`sends ${value}`);
        setValue('');
      }}
      onMic={() => heard.push('records')}
      attachments={pictures}
      onRemoveAttachment={(i) => {
        heard.push(`removes ${i}`);
        setPictures((was) => was!.filter((_, k) => k !== i));
      }}
      {...props}
    />
  );
}
async function show(props: Partial<NockerlChatInputProps> = {}) {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(<Page {...props} />));
  const field = (): HTMLTextAreaElement => host.querySelector('textarea')!;
  const named = (name: string): HTMLButtonElement | null => host.querySelector(`button[aria-label="${name}"]`);
  const round = (): HTMLButtonElement => host.querySelector('.nk-ci__action')!;
  /** A key in the field. Says whether the browser may do what it always does with it. */
  const key = async (key: string, more: KeyboardEventInit = {}): Promise<boolean> => {
    let isFree = true;
    await act(() => void (isFree = field().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }))));
    return isFree;
  };
  const write = (words: string): Promise<void> =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field(), words);
      field().dispatchEvent(new Event('input', { bubbles: true }));
    });
  return { host, field, named, round, key, write, click: (one: HTMLElement) => act(() => one.click()) };
}
/** Where the focus is: the name of a button, or the field. */
const focused = (): string => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName ?? '';

test('the round button sends as soon as there is something to send, and records before that', async () => {
  const { round, click } = await show();
  expect(round().getAttribute('aria-label')).toBe('Voice input');
  await click(round());
  const { round: other, click: press, field } = await show({ value: ' Do the tests pass?' });
  expect(other().getAttribute('aria-label')).toBe('Send');
  await press(other());
  expect([heard, field().value, other().getAttribute('aria-label')]).toEqual([['records', 'sends  Do the tests pass?'], '', 'Voice input']);
  // Spaces are nothing to send.
  expect((await show({ value: '  ' })).round().getAttribute('aria-label')).toBe('Voice input');
});

test('Enter sends, Shift and Enter breaks the line, and without a word nothing is sent', async () => {
  const { key } = await show({ value: 'Yes' });
  expect([await key('Enter', { shiftKey: true }), await key('a'), heard]).toEqual([true, true, []]);
  expect([await key('Enter'), heard]).toEqual([false, ['sends Yes']]);
  // Now it is empty. And spaces are nothing to send.
  expect([await key('Enter'), heard]).toEqual([false, ['sends Yes']]);
  const { key: other } = await show({ value: '  ' });
  expect([await other('Enter'), heard]).toEqual([false, ['sends Yes']]);
});

test('Enter only ends a word that is still being put together, like one in Japanese', async () => {
  const { key } = await show({ value: 'にほん' });
  expect([await key('Enter', { isComposing: true }), heard]).toEqual([true, []]);
  // Safari says so with a number.
  expect([await key('Enter', { keyCode: 229 } as KeyboardEventInit), heard]).toEqual([true, []]);
  await key('Enter');
  expect(heard).toEqual(['sends にほん']);
});

test('a long press turns the round button around, and the click at its end does nothing', async () => {
  const { round, click } = await show({ value: 'Yes' });
  const press = (type: string): Promise<void> => act(() => void round().dispatchEvent(new PointerEvent(type, { bubbles: true })));
  await press('pointerdown');
  await act(() => new Promise((done) => setTimeout(done, 520)));
  await press('pointerup');
  await click(round());
  expect([round().getAttribute('aria-label'), heard]).toEqual(['Voice input', []]);
  // It stays like that, also with words in the field. The keyboard presses it without a finger.
  await click(round());
  expect(heard).toEqual(['records']);
});

test('after sending, the round button goes by the words again', async () => {
  const { round, key, write } = await show({ value: 'Yes' });
  await act(() => void round().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await act(() => new Promise((done) => setTimeout(done, 520)));
  expect(round().getAttribute('aria-label')).toBe('Voice input');
  await key('Enter');
  // Also when they are the same ones.
  await write('Yes');
  expect([heard, round().getAttribute('aria-label')]).toEqual([['sends Yes', 'writes Yes'], 'Send']);
});

test('switched off, nobody can write, send, attach or take a picture away', async () => {
  const { field, round, named } = await show({ value: 'Yes', disabled: true, onAttach: () => heard.push('attaches'), attachments: [{ src: 'data:,a', alt: 'A plan' }] });
  expect([field().disabled, round().disabled, named('Attach')!.disabled, named('Remove A plan')!.disabled]).toEqual([true, true, true, true]);
});

test('the plus is only there when somebody can attach something, and an app can put something else in its place', async () => {
  expect((await show()).named('Attach') === null).toBe(true);
  const { named, click } = await show({ onAttach: () => heard.push('attaches') });
  await click(named('Attach')!);
  expect(heard).toEqual(['attaches']);
  const { named: other, host } = await show({ onAttach: () => {}, leadingAccessory: <i>mine</i> });
  expect([other('Attach') === null, host.querySelector('.nk-ci > i')?.textContent]).toEqual([true, 'mine']);
});

const PICTURES = ['One', 'Two', 'Three'].map((alt) => ({ src: `data:,${alt}`, alt }));

test('a picture is enough to send, with the round button and with Enter, and without one there is nothing to send again', async () => {
  const { round, key, named, click } = await show({ attachments: PICTURES.slice(0, 1) });
  expect(round().getAttribute('aria-label')).toBe('Send');
  await click(round());
  expect([await key('Enter', { shiftKey: true }), await key('Enter'), heard]).toEqual([true, false, ['sends ', 'sends ']]);
  await click(named('Remove One')!);
  expect([await key('Enter'), round().getAttribute('aria-label'), heard.slice(2)]).toEqual([false, 'Voice input', ['removes 0']]);
});

test('while somebody still speaks, Enter leaves a picture where it is, because its words are on their way', async () => {
  const action = { icon: <i />, label: 'Finish the recording', onClick: () => heard.push('finishes') };
  const { key, write } = await show({ attachments: PICTURES, action });
  expect([await key('Enter'), heard]).toEqual([false, []]);
  await write('The left one');
  await key('Enter');
  expect(heard).toEqual(['writes The left one', 'sends The left one']);
});

test('a long press brings the microphone back for a picture, and as soon as the words have come, the button sends', async () => {
  const { round, click, write } = await show({ attachments: PICTURES });
  await act(() => void round().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await act(() => new Promise((done) => setTimeout(done, 520)));
  await click(round()); // the click at the end of the long press
  await click(round());
  expect([round().getAttribute('aria-label'), heard]).toEqual(['Voice input', ['records']]);
  await write('The left one');
  expect(round().getAttribute('aria-label')).toBe('Send');
});

test('whoever takes a picture away with the mouse goes on writing', async () => {
  const { field, named } = await show({ attachments: PICTURES });
  field().focus();
  // A press takes the focus along, unless somebody stops it.
  const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  await act(() => void named('Remove Two')!.dispatchEvent(press));
  expect([press.defaultPrevented, focused()]).toEqual([true, 'Message']);
});

test('whoever does it with the keyboard is at the next one then, at the last one, and in the field in the end', async () => {
  const { named, click } = await show({ attachments: PICTURES });
  const remove = async (name: string): Promise<string> => {
    named(`Remove ${name}`)!.focus();
    await click(named(`Remove ${name}`)!);
    return focused();
  };
  expect([await remove('Two'), await remove('Three'), await remove('One')]).toEqual(['Remove Three', 'Remove One', 'Message']);
  expect(heard).toEqual(['removes 1', 'removes 1', 'removes 0']);
});

test('its ref is the field, its class is on the frame around everything, and it says how many lines it grows to', async () => {
  const ref = React.createRef<HTMLTextAreaElement>();
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(<NockerlChatInput ref={ref} value="" onValueChange={() => {}} onSend={() => {}} onMic={() => {}} className="mine" maxLines={8} ariaLabel="Answer" placeholder="Write" />));
  expect([ref.current === host.querySelector('textarea'), host.firstElementChild!.className, focused.length]).toEqual([true, 'nk-ci-host mine', 0]);
  expect([ref.current!.getAttribute('aria-label'), ref.current!.placeholder, host.querySelector<HTMLElement>('.nk-ci')!.style.getPropertyValue('--nk-ci-max-lines')]).toEqual(['Answer', 'Write', '8']);
});

const ASIDE = { icon: <svg />, words: 'No ZDR' };
test('a few quiet words stand at the end of the field as long as it is empty, also when a picture waits', async () => {
  const { field, write } = await show({ aside: ASIDE, attachments: [{ src: 'a.png', alt: 'A picture' }] });
  const isThere = (): boolean => !document.querySelector('.nk-ca')!.classList.contains('nk-ca--gone');
  expect([document.querySelector('.nk-ca')!.textContent, isThere()]).toEqual(['No ZDR', true]);
  await write('H');
  expect(isThere()).toBe(false);
  // The placeholder goes with a space, too.
  await write(' ');
  expect(isThere()).toBe(false);
  await write('');
  expect([isThere(), field().getAttribute('aria-label')]).toEqual([true, 'Message']);
});

test('a screen reader hears them with the field, and a click on them goes there', async () => {
  const { field } = await show({ aside: ASIDE });
  const words = (): HTMLElement => document.querySelector('.nk-ca')!;
  expect([field().getAttribute('aria-description'), words().getAttribute('aria-hidden')]).toEqual(['No ZDR', 'true']);
  // The field keeps the cursor when it has it already.
  const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  await act(() => void words().dispatchEvent(press));
  expect([press.defaultPrevented, document.activeElement === field()]).toEqual([true, true]);
  await show({ aside: { ...ASIDE, label: 'This chat is not ZDR safe' } });
  expect(document.querySelector('textarea')!.getAttribute('aria-description')).toBe('This chat is not ZDR safe');
  await show();
  expect([document.querySelectorAll('.nk-ca').length, document.querySelector('textarea')!.hasAttribute('aria-description')]).toEqual([0, false]);
});
