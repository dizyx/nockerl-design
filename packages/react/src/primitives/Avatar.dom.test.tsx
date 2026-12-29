// A picture can be gone, and a color says nothing to somebody who does not see it. So there is always something to see, and the name to hear.
import { afterEach, expect, spyOn, test } from 'bun:test';
import { act, createRef, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlAvatar, NockerlAvatarStack, type NockerlAvatarProps } from './Avatar.js';

let root: Root | undefined;
let host: HTMLElement;
afterEach(async () => {
  await act(async () => root?.unmount());
  host.remove();
  root = undefined;
});
async function show(element: ReactElement): Promise<HTMLElement> {
  if (!root) {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  }
  await act(async () => root!.render(element));
  return host.firstElementChild as HTMLElement;
}
/** What stands in the disc: the address of a picture, letters, or the sign for nobody. */
const seen = (avatar: Element): string => avatar.querySelector('img')?.getAttribute('src') ?? avatar.querySelector('.nk-av__initials')?.textContent ?? avatar.querySelector('svg')!.tagName;
const label = (element: Element | null): string | null | undefined => element?.getAttribute('aria-label');

/** Two pictures that are there. The simulated browser loads nothing from the net, so there an address leads to nothing. */
const [ADA, NEW] = ['P4WbDlPwAHoAMdfhFHSw', 'PgOXD/PwAFMgKrwIQAqQ'].map(
  (color) => `data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42m${color}AAAABJRU5ErkJggg==`,
) as [string, string];

test('first comes the picture, then the letters, and without a name a sign', async () => {
  expect(seen(await show(<NockerlAvatar src={ADA} name="Ada Lovelace" />))).toBe(ADA);
  expect(seen(await show(<NockerlAvatar name="Ada Lovelace" />))).toBe('AL');
  expect(seen(await show(<NockerlAvatar />))).toBe('svg');
});

test('a picture that cannot be loaded makes room for the letters, and another one gets its chance', async () => {
  const avatar = await show(<NockerlAvatar src={ADA} name="Ada Lovelace" />);
  await act(async () => void avatar.querySelector('img')!.dispatchEvent(new Event('error')));
  expect(seen(avatar)).toBe('AL');
  await show(<NockerlAvatar src={ADA} name="Ada Lovelace" size="lg" />);
  expect(seen(avatar)).toBe('AL');
  await show(<NockerlAvatar src={NEW} name="Ada Lovelace" />);
  expect(seen(avatar)).toBe(NEW);
});

test('one that was gone before React came makes room, too', async () => {
  expect(seen(await show(<NockerlAvatar src="https://example.com/gone.jpg" name="Ada Lovelace" />))).toBe('AL');
});

test.each([
  ['Ada Lovelace', 'AL'],
  ['ada', 'AD'],
  ['  Ada   King  Lovelace ', 'AL'],
  ['   ', '?'],
  ['🦊 Fox', '🦊F'],
  ['a🦊', 'A🦊'],
  ['👩‍💻 Dev', '👩‍💻D'],
  ['E\u0301mile Zola', 'E\u0301Z'],
])('the letters of "%s" are %s', async (name, letters) => {
  expect(seen(await show(<NockerlAvatar name={name} />))).toBe(letters);
});

test('a screen reader hears the name, and how somebody is doing', async () => {
  const said = async (props: NockerlAvatarProps): Promise<string | null | undefined> => label(await show(<NockerlAvatar name="Ada Lovelace" {...props} />));
  expect(await said({})).toBe('Ada Lovelace');
  const all: (string | null | undefined)[] = [];
  for (const presence of ['active', 'streaming', 'attention', 'idle', 'offline'] as const) all.push(await said({ presence }));
  expect(all).toEqual(['active', 'streaming', 'needs attention', 'idle', 'offline'].map((state) => `Ada Lovelace, ${state}`));
  expect(await said({ presence: 'idle', onClick: () => {} })).toBe('Ada Lovelace, idle');
  expect(label(await show(<NockerlAvatar />))).toBe('User');
});

test('with a click it is a button, which passes on what a menu gives it, and one that is off does nothing', async () => {
  const button = createRef<HTMLButtonElement>();
  let clicks = 0;
  const click = (): void => void clicks++;
  const avatar = await show(<NockerlAvatar ref={button} name="Ada Lovelace" onClick={click} aria-haspopup="menu" id="me" className="mine" style={{ opacity: 0.5 }} />);
  expect([avatar.tagName, avatar.getAttribute('type'), avatar.getAttribute('aria-haspopup'), avatar.id, avatar.classList.contains('mine'), avatar.style.opacity]).toEqual(['BUTTON', 'button', 'menu', 'me', true, '0.5']);
  expect(button.current === avatar).toBe(true);
  await act(async () => avatar.click());
  await show(<NockerlAvatar name="Ada Lovelace" onClick={click} disabled />);
  await act(async () => (host.firstElementChild as HTMLElement).click());
  expect(clicks).toBe(1);
  const image = await show(<NockerlAvatar name="Ada Lovelace" />);
  expect([image.tagName, image.getAttribute('role')]).toEqual(['SPAN', 'img']);
});

const people = (...names: string[]) => names.map((name) => ({ name }));

test('a stack shows the first ones, and says how many there are', async () => {
  const stack = await show(<NockerlAvatarStack people={people('Ada', 'Alan', 'Grace', 'Edsger', 'Barbara', 'Ken')} />);
  expect([stack.getAttribute('role'), label(stack)]).toEqual(['group', '6 members']);
  expect([...stack.querySelectorAll('[role=img]')].map(label)).toEqual(['Ada', 'Alan', 'Grace', 'Edsger', '2 more']);
  expect(stack.querySelector('.nk-av__more')!.textContent).toBe('+2');
  const few = await show(<NockerlAvatarStack people={people('Ada')} max={2} />);
  expect([label(few), [...few.querySelectorAll('[role=img]')].map(label)]).toEqual(['1 member', ['Ada']]);
  const large = await show(<NockerlAvatarStack people={[{ name: 'Ada', src: ADA }, { name: 'Alan' }]} size="xl" />);
  expect([...large.querySelectorAll<HTMLElement>('.nk-av')].map((avatar) => [seen(avatar), avatar.style.getPropertyValue('--nk-av-size')])).toEqual([[ADA, 'var(--space-16)'], ['AL', 'var(--space-16)']]);
});

test('two of them can have the same name, and nobody is made anew when another one goes', async () => {
  const words = spyOn(console, 'error').mockImplementation(() => {});
  const stack = await show(<NockerlAvatarStack people={people('Grace', 'Ada', 'Ada')} />);
  const [, second, third] = stack.querySelectorAll('.nk-av');
  await show(<NockerlAvatarStack people={people('Ada', 'Ada')} />);
  const left = [...stack.querySelectorAll('.nk-av')];
  expect([left.length, left[0] === second, left[1] === third, words.mock.calls.length]).toEqual([2, true, true, 0]);
  words.mockRestore();
});
