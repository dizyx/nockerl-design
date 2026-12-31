// What a message says to somebody who can't see it, and that its buttons work. How it looks is in the
// pictures, and that nothing moves while a reply is written is in pictures/streaming.browser.ts.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { contrast, lowest, resolve, THEMES } from '../../../../scripts/contrast';
import { softInk } from '../softInk.js';
import type { NockerlMessageWaits } from '../behaviors/MessageWaits.js';
import { NOCKERL_MESSAGE_STYLES, NockerlMessage, type NockerlMessageStatus } from './Message.js';
import { NockerlProse } from './Prose.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => void | Promise<void> }).act;
let root: Root | undefined;

function mount(element: React.ReactElement) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (next: React.ReactElement): void => void act(() => root!.render(next));
  render(element);
  return { host, render, article: () => host.querySelector('article')!, line: () => host.querySelector('.nk-msg__line') };
}
afterEach(() => {
  void act(() => root?.unmount());
  document.body.replaceChildren();
});

const heard = (): string[] => [...document.querySelectorAll('#nockerl-announcements > div')].map((line) => line.textContent!);
const button = (host: HTMLElement, name: string): HTMLButtonElement =>
  [...host.querySelectorAll('button')].find((one) => (one.getAttribute('aria-label') ?? one.textContent) === name)!;

test('a message says who wrote it, and whether it is chosen', () => {
  const { article, render } = mount(<NockerlMessage from="user">Hi</NockerlMessage>);
  expect(article().getAttribute('aria-label')).toBe('You');
  render(<NockerlMessage from="agent">Hi</NockerlMessage>);
  expect(article().getAttribute('aria-label')).toBe('Reply');
  render(<NockerlMessage from="agent" fromLabel="Ada" selected>Hi</NockerlMessage>);
  expect(article().getAttribute('aria-label')).toBe('Ada, selected');
});

test('one from somewhere else says who has written it, and a click opens the chat of whoever it was', () => {
  let opened = 0;
  const { host, article, render } = mount(<NockerlMessage from="other" sender={{ name: 'Releases', of: 'Bookshop', onOpen: () => void opened++ }}>It is out.</NockerlMessage>);
  expect([article().getAttribute('aria-label'), host.querySelector('.nk-from')!.textContent]).toEqual(['Message from Releases, Bookshop', 'ReleasesBookshop']);
  void act(() => button(host, 'Open the chat of Releases, Bookshop').click());
  expect(opened).toBe(1);
  // A chat that is gone, or a script.
  render(<NockerlMessage from="other" sender={{ name: 'A script' }}>It is out.</NockerlMessage>);
  expect([article().getAttribute('aria-label'), host.querySelectorAll('button, a').length]).toEqual(['Message from A script', 0]);
  render(<NockerlMessage from="other">It is out.</NockerlMessage>);
  expect([article().getAttribute('aria-label'), host.querySelector('.nk-from') === null]).toEqual(['Message from somewhere else', true]);
  render(<NockerlMessage from="other" fromLabel="A note" sender={{ name: 'Releases' }} selected>It is out.</NockerlMessage>);
  expect(article().getAttribute('aria-label')).toBe('A note, selected');
});

test('with an address the name is a link, and a click with a key held down is for the browser', () => {
  let opened = 0;
  const { host } = mount(<NockerlMessage from="other" sender={{ name: 'Releases', href: '#releases', onOpen: () => void opened++ }}>It is out.</NockerlMessage>);
  const link = host.querySelector('a')!;
  expect([link.getAttribute('href'), link.getAttribute('aria-label')]).toEqual(['#releases', 'Open the chat of Releases']);
  const click = (more: MouseEventInit): boolean => link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...more }));
  expect([click({ metaKey: true }), opened, click({}), opened]).toEqual([true, 0, false, 1]);
});

test('in a run only the first one has the name', () => {
  const names = (['alone', 'first', 'middle', 'last'] as const).map((position) => mount(<NockerlMessage from="other" position={position} sender={{ name: 'Releases' }}>It is out.</NockerlMessage>).host.querySelectorAll('.nk-from').length);
  expect(names).toEqual([1, 1, 0, 0]);
  // And nobody else has one.
  expect(mount(<NockerlMessage from="user" sender={{ name: 'Releases' }}>It is out.</NockerlMessage>).host.querySelector('.nk-from') === null).toBe(true);
});

test.each([
  ['sending', 'Sending'],
  ['sent', 'Sent'],
  ['unsure', 'May not have sent'],
  ['notSent', 'Not sent'],
  ['working', 'Working'],
  ['needsAnswer', 'Waits for you'],
  ['stopped', 'Stopped'],
  ['failed', 'Reply failed'],
] as const)('%s is not only a color and a sign', (status, word) => {
  const { line } = mount(<NockerlMessage from="user" status={status} meta={['10:25 AM', '4s']} />);
  expect(line()!.textContent).toBe(`${word} 10:25 AM · 4s`);
  expect(line()!.querySelector('.nk-msg__sign')!.getAttribute('aria-hidden')).toBe('true');
});

test('other words for the status, and no line when there is nothing to say', () => {
  const { line, render } = mount(<NockerlMessage from="user" status="notSent" statusText="Not sent: no connection" />);
  expect(line()!.textContent).toBe('Not sent: no connection');
  render(<NockerlMessage from="user">Hi</NockerlMessage>);
  expect(line() === null).toBe(true);
});

/** Goes on with the clock that the message looks at. */
const now = performance.now.bind(performance);
let clock = 10_000;
const wait = (ms: number): void => void (clock += ms);
afterEach(() => void (performance.now = now));
/** A message that waits, and an app that does what somebody chooses. */
function waiting(first: NockerlMessageWaits, more: Partial<React.ComponentProps<typeof NockerlMessage>> = {}) {
  performance.now = () => clock;
  const chosen: string[] = [];
  const at = (waits: NockerlMessageWaits | undefined) => (
    <NockerlMessage
      from="user"
      waits={waits}
      onWaitsChange={(when) => {
        chosen.push(when);
        render(at(when));
      }}
      {...more}
    />
  );
  const { host, render, article, line } = mount(at(first));
  wait(1000);
  const names = (): (string | null)[] => [...host.querySelectorAll('button')].map((one) => one.textContent);
  const press = (name: string): void => void act(() => [...host.querySelectorAll('button')].find((one) => one.textContent!.startsWith(name))!.click());
  return { host, article, line, chosen, names, press, set: (waits: NockerlMessageWaits | undefined) => render(at(waits)), focused: () => host.querySelector('button:focus')?.textContent ?? (document.activeElement === article() ? 'the message' : document.activeElement?.tagName) };
}
const [NOW, NEXT, DONE] = ['Now: stops the reply and reads it', 'Next step: reads it and goes on', 'When done: finishes the reply first'];

test('a message that waits says when it will be read, and has the other two as buttons', () => {
  const { article, line, names, chosen, press, set } = waiting('nextStep', { status: 'sent', meta: ['3:20 PM'] });
  // It stands in the place of the status, with a dot, and the bubble is as pale as one that is being sent.
  expect([line()!.querySelector('.nk-msg__about')!.textContent, names(), article().classList.contains('nk-msg--sending')]).toEqual([`${NEXT} 3:20 PM`, [NOW, DONE], true]);
  expect(line()!.querySelectorAll('.nk-msg__sign > .nk-msg__dot').length).toBe(1);
  press('When done');
  expect([chosen, line()!.querySelector('.nk-msg__about')!.textContent, names()]).toEqual([['whenDone'], `${DONE} 3:20 PM`, [NOW, NEXT]]);
  wait(1000);
  press('Now');
  expect([chosen.at(-1), line()!.querySelector('.nk-msg__about')!.textContent, names()]).toEqual(['now', `${NOW} 3:20 PM`, []]);
  // Sometimes "Now" is not possible, and the app sets it back.
  set('nextStep');
  expect(names()).toEqual([NOW, DONE]);
  // Read, it is a message as every other one.
  set(undefined);
  expect([line()!.textContent, names(), article().classList.contains('nk-msg--sending')]).toEqual(['Sent 3:20 PM', [], false]);
});

test('without the function one only sees what will happen, the actions of the app come behind it, and a reply never waits', () => {
  const { host, render, line } = mount(<NockerlMessage from="user" waits="whenDone" actions={[{ label: 'Edit', onClick: () => {} }]} />);
  expect([line()!.textContent, host.querySelectorAll('button').length]).toEqual([`${DONE}Edit`, 1]);
  render(<NockerlMessage from="user" waits="nextStep" onWaitsChange={() => {}} actions={[{ label: 'Edit', onClick: () => {} }]} />);
  expect([...host.querySelectorAll('button')].map((one) => one.textContent)).toEqual([NOW, DONE, 'Edit']);
  render(<NockerlMessage from="agent" status="working" waits="nextStep" onWaitsChange={() => {}} />);
  expect([line()!.textContent, host.querySelectorAll('button').length]).toEqual(['Working', 0]);
  // One from somewhere else does.
  render(<NockerlMessage from="other" sender={{ name: 'Releases' }} waits="nextStep" onWaitsChange={() => {}} />);
  expect([...host.querySelectorAll('button')].map((one) => one.textContent)).toEqual([NOW, DONE]);
});

test('a double click counts once, also when the app does not answer at once', () => {
  const late: string[] = [];
  const slow = waiting('nextStep', { onWaitsChange: (when) => void late.push(when) });
  slow.press('When done');
  wait(300);
  slow.press('When done');
  expect(late).toEqual(['whenDone']);
  void act(() => root!.unmount());
  slow.host.remove();

  const { chosen, press, set } = waiting('nextStep');
  press('When done');
  wait(300);
  press('Next step');
  expect(chosen).toEqual(['whenDone']);
  wait(300);
  press('Next step');
  expect(chosen).toEqual(['whenDone', 'nextStep']);
  // Something else stands there since a moment ago.
  wait(1000);
  set('whenDone');
  press('Next step');
  expect(chosen).toHaveLength(2);
});

test('a key that is held down chooses once', () => {
  const { host } = waiting('nextStep');
  const key = (repeat: boolean): boolean => host.querySelector('button')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat, bubbles: true, cancelable: true }));
  expect([key(false), key(true)]).toEqual([true, false]);
});

test('the focus stays in the line, and at the message when there is nothing left to choose', () => {
  const { host, focused, press, set } = waiting('nextStep');
  const [first, second] = host.querySelectorAll('button');
  second!.focus();
  press('When done');
  // The same place, with the other word. So a second Enter takes it back, and does not stop the reply.
  expect(focused()).toBe(NEXT);
  wait(1000);
  first!.focus();
  press('Now');
  expect([focused(), host.querySelector('article')!.tabIndex]).toEqual(['the message', -1]);
  // Read while somebody is at a button.
  set('nextStep');
  host.querySelector('button')!.focus();
  set(undefined);
  expect(focused()).toBe('the message');
  // Somebody who is somewhere else stays there.
  const field = document.body.appendChild(document.createElement('input'));
  set('nextStep');
  field.focus();
  set('now');
  expect(document.activeElement === field).toBe(true);
});

test('a message that the app has made focusable itself stays like that, and its ref is the message', () => {
  const ref = React.createRef<HTMLElement>();
  const { host, focused, press } = waiting('nextStep', { tabIndex: 0, ref });
  host.querySelector('button')!.focus();
  press('Now');
  expect([focused(), host.querySelector('article')!.tabIndex, ref.current === host.querySelector('article')]).toEqual(['the message', 0, true]);
});

test('a click with the mouse takes no focus away from the field', () => {
  const { host } = waiting('nextStep');
  const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  host.querySelector('button')!.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});

test('each change is read out once, and that it has been read is quiet', () => {
  const { set } = waiting('nextStep');
  expect(heard()).toEqual([]);
  for (const when of ['whenDone', 'whenDone', 'nextStep', 'now', undefined] as const) set(when);
  expect(heard()).toEqual(['Reads it when done', 'Reads it at the next step', 'Reads it now']);
});

/** One that waits, and what the app says about it. */
function because(first: NockerlMessageWaits, more: Partial<React.ComponentProps<typeof NockerlMessage>> = {}) {
  const at = (waits: NockerlMessageWaits | undefined, why: typeof more = {}) => <NockerlMessage from="user" status="sent" waits={waits} onWaitsChange={() => {}} {...why} />;
  const { host, render, line } = mount(at(first, more));
  return { says: () => line()!.querySelector('.nk-msg__about')!.textContent, choices: () => host.querySelectorAll('button').length, put: (...next: Parameters<typeof at>) => render(at(...next)) };
}

test('an app can say why it takes longer, and every new reason is read out once', () => {
  const { says, choices, put } = because('now');
  put('nextStep', { waitsReason: 'subagents still work' });
  // The word and the sign are the ones of the part, and what the word means would be too much with it.
  expect([says(), choices(), document.querySelectorAll('.nk-msg__sign > .nk-msg__dot').length]).toEqual(['Next step: subagents still work', 2, 1]);
  put('nextStep', { waitsReason: 'subagents still work' });
  put('nextStep', { waitsReason: 'one subagent still works' });
  put('whenDone', { waitsReason: 'one subagent still works' });
  expect(says()).toBe('When done: one subagent still works');
  // Its end is no news.
  put('whenDone');
  expect(says()).toBe(DONE);
  expect(heard()).toEqual(['Reads it at the next step: subagents still work', 'Reads it at the next step: one subagent still works', 'Reads it when done: one subagent still works']);
});

test('a reason that was there from the start is no news, and it is over with "Now" and as soon as the message has been read', () => {
  const { says, put } = because('nextStep', { waitsReason: 'subagents still work' });
  expect([says(), heard()]).toEqual(['Next step: subagents still work', []]);
  put('now', { waitsReason: 'subagents still work' });
  expect(says()).toBe(NOW);
  put(undefined, { waitsReason: 'subagents still work' });
  expect([says(), heard()]).toEqual(['Sent', ['Reads it now']]);
});

test('an app can say something else altogether, and that is read out once', () => {
  const { says, put } = because('now');
  for (const statusText of ['Goes on at 3:30 PM', 'Goes on at 3:30 PM', 'Goes on at 4:00 PM']) put('nextStep', { statusText, waitsReason: 'the limit is reached' });
  expect(says()).toBe('Goes on at 4:00 PM');
  put('nextStep');
  expect([says(), heard()]).toEqual([NEXT, ['Goes on at 3:30 PM', 'Goes on at 4:00 PM']]);
});

const [BACK, TRY] = ['Take back: nobody reads it', 'Now: tries it right away'];

test('a message that waits for a moment says until when, and the only other way is to try it now', () => {
  const later = { waitsUntil: 'Sunday, 11 PM' };
  const { line, names, chosen, press } = waiting('nextStep', later);
  expect([line()!.querySelector('.nk-msg__about')!.textContent, names()]).toEqual(['Waits until Sunday, 11 PM', [TRY]]);
  press('Now');
  expect([chosen, line()!.querySelector('.nk-msg__about')!.textContent, names()]).toEqual([['now'], NOW, []]);

  // It is read out as soon as it is known, and once more with another moment. The end of it is no news.
  const { says, choices, put } = because('nextStep');
  put('nextStep', later);
  put('nextStep', later);
  put('nextStep', { waitsUntil: 'Monday, 4 AM', waitsReason: 'Research is empty' });
  expect([says(), choices()]).toEqual(['Waits until Monday, 4 AM: Research is empty', 1]);
  put('nextStep');
  expect([says(), choices()]).toEqual([NEXT, 2]);
  expect(heard()).toEqual(['Reads it now', 'Waits until Sunday, 11 PM', 'Waits until Monday, 4 AM: Research is empty']);
});

test('"Take back" stands behind the others or alone, as long as nobody has read it', () => {
  let taken = 0;
  const onTakeBack = (): void => void (taken += 1);
  const { names, press, set } = waiting('nextStep', { onTakeBack });
  expect(names()).toEqual([NOW, DONE, BACK]);
  press('Take back');
  expect(taken).toBe(1);
  set('now');
  expect(names()).toEqual([]);
  set(undefined);
  expect(names()).toEqual([]);
  expect(waiting('whenDone', { onTakeBack, waitsUntil: '11 PM' }).names()).toEqual([TRY, BACK]);
  expect(waiting('whenDone', { onTakeBack, onWaitsChange: undefined }).names()).toEqual([BACK]);
});

test('a double click on another word takes nothing back', () => {
  let taken = 0;
  const { press } = waiting('nextStep', { onTakeBack: () => void (taken += 1) });
  press('When done');
  wait(300);
  press('Take back');
  expect(taken).toBe(0);
  wait(300);
  press('Take back');
  press('Take back');
  expect(taken).toBe(1);
});

const Nothing = (): null => null;
test.each([
  ['nothing', undefined],
  ['false', false],
  ['no words', ''],
  ['only spaces', ' \n'],
  ['a part that draws nothing yet', <Nothing key="part" />],
  ['a frame for a text without a text', <NockerlProse key="text" />],
  ['the same, with a part that draws nothing yet', <NockerlProse key="text"><Nothing /></NockerlProse>],
] as const)('a reply without a word yet has no box, and a line in its place: %s', (_, children) => {
  const { article, render } = mount(<NockerlMessage from="agent" status="working">{children}</NockerlMessage>);
  const seen = (): [isEmpty: boolean, lines: number] => [article().querySelector('.nk-msg__bubble')!.hasAttribute('data-empty'), article().querySelectorAll('.nk-first').length];
  expect(seen()).toEqual([true, 1]);
  // It has ended without a word, and after a reload it is the same.
  for (const status of ['failed', 'stopped', undefined] as const) {
    render(<NockerlMessage key={status} from="agent" status={status}>{children}</NockerlMessage>);
    expect([status, ...seen()]).toEqual([status, true, 0]);
  }
  // What React writes into a page from a server is nothing either.
  article().querySelector('.nk-msg__bubble')!.append(document.createComment('$'));
  render(<NockerlMessage from="agent" status="working">{children}</NockerlMessage>);
  expect(seen()).toEqual([true, 1]);
  // A message of the user is never like that.
  render(<NockerlMessage key="mine" from="user" status="sending">{children}</NockerlMessage>);
  expect(seen()).toEqual([false, 0]);
});

test.each([
  ['words', 'Yes'],
  ['a text', <NockerlProse key="text"><p>Yes</p></NockerlProse>],
  ['a number', 0],
  ['a picture', <img key="picture" alt="" />],
  ['a shape without words', <div key="shape" />],
] as const)('a reply that has something in it has its box at once: %s', (_, children) => {
  const { article } = mount(<NockerlMessage from="agent" status="working">{children}</NockerlMessage>);
  expect([article().querySelectorAll('.nk-first').length, article().querySelector('.nk-msg__bubble')!.getAttributeNames()]).toEqual([0, ['class']]);
});

test('the line goes when the box is open, also in the strict mode of React, and the style of the app stays', () => {
  const waits: FrameRequestCallback[] = [];
  const { requestAnimationFrame: next, cancelAnimationFrame: cancel } = globalThis;
  globalThis.requestAnimationFrame = (run) => waits.push(run);
  globalThis.cancelAnimationFrame = () => void waits.splice(0);
  try {
    let now = 0;
    const goOn = (pictures: number): void => {
      for (let i = 0; i < pictures; i++) void act(() => waits.splice(0).forEach((run) => run((now += 16))));
    };
    const at = (words?: string) => (
      <React.StrictMode>
        <NockerlMessage from="agent" status="working" style={{ opacity: 0.5 }}>
          {words}
        </NockerlMessage>
      </React.StrictMode>
    );
    const { host, article, render } = mount(at());
    goOn(60);
    const lines = (): number => host.querySelectorAll('.nk-first').length;
    expect([lines(), article().querySelector<HTMLElement>('.nk-first__view')!.style.opacity, waits.length]).toEqual([1, '1', 0]);
    render(at('Yes'));
    goOn(10);
    expect([lines(), article().querySelector('.nk-msg__bubble')!.getAttributeNames()]).toEqual([1, ['class', 'data-opens']]);
    goOn(30);
    expect([lines(), article().querySelector('.nk-msg__bubble')!.getAttributeNames(), article().getAttribute('style'), waits.length]).toEqual([0, ['class'], 'opacity: 0.5;', 0]);
    // In a tab that nobody sees, all of that is done at once.
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    render(at());
    expect([lines(), waits.length]).toEqual([1, 0]);
    render(at('Yes'));
    expect([lines(), waits.length, article().querySelector('.nk-msg__bubble')!.getAttributeNames()]).toEqual([0, 0, ['class']]);
    Reflect.deleteProperty(document, 'hidden');
    // Somebody leaves the page in the middle.
    render(at());
    goOn(5);
    void act(() => root!.unmount());
    expect(waits.length).toBe(0);
  } finally {
    globalThis.requestAnimationFrame = next;
    globalThis.cancelAnimationFrame = cancel;
  }
});

test('bad news is read out once, and only when it is news', () => {
  const at = (status: NockerlMessageStatus, text?: string) => <NockerlMessage from="user" status={status} {...(text && { statusText: text })} />;
  // It was like this already when the page came up.
  const { render } = mount(at('failed'));
  expect(heard()).toEqual([]);
  // Good news and progress are quiet.
  render(at('sending'));
  render(at('sent'));
  render(at('working'));
  expect(heard()).toEqual([]);
  render(at('notSent', 'Not sent: no connection'));
  render(at('notSent', 'Not sent: no connection'));
  expect(heard()).toEqual(['Not sent: no connection']);
  render(at('stopped'));
  render(at('unsure'));
  expect(heard()).toEqual(['Not sent: no connection', 'Stopped', 'May not have sent']);
  // Nobody would wait for somebody who does not know it.
  render(at('needsAnswer'));
  expect(heard().at(-1)).toBe('Waits for you');
});

test('the buttons work, and an action that cannot be used does nothing', async () => {
  const done: string[] = [];
  const action = (label: string, disabled = false) => ({ label, disabled, onClick: () => void done.push(label) });
  const { host } = mount(<NockerlMessage from="user" onCopy={() => void done.push('copied')} actions={[action('Retry'), action('Discard', true)]} />);
  for (const name of ['Copy message', 'Retry', 'Discard']) await act(async () => button(host, name).click());
  expect(done).toEqual(['copied', 'Retry']);
});

test('the words of every status can be read on the ground of a chat', () => {
  const inks = [...NOCKERL_MESSAGE_STYLES.matchAll(/--nk-msg-tone: (.+?); --nk-msg-word: (.+?);/g)];
  // Each status with a tone. "Sent" has none, and is as gray as the time beside it.
  expect(inks).toHaveLength(4);
  for (const [, tone, word] of inks) {
    expect(word).toBe(softInk(tone!, 'var(--color-on-canvas)'));
    expect(lowest({ color: word!, background: 'transparent' }, ['color-chat-bg', 'color-canvas'])).toBeGreaterThan(4.5);
  }
});

test('one from somewhere else can be read, and so can its name and "Show all"', () => {
  const warm = /--nk-msg-warm: (.+?);/.exec(NOCKERL_MESSAGE_STYLES)![1]!;
  for (const color of ['var(--color-on-other-card)', warm]) expect(lowest({ color, background: 'transparent' }, ['color-other-card', 'color-other-card2', 'color-chrome-surface'])).toBeGreaterThan(4.5);
});

test('the words of every status can be read on every facet of the background, and so can the gray words', () => {
  // In NockerlFacetedBackground, a facet is up to 0.05 (the wave) and 0.022 (the grain) darker or lighter than the ground.
  const furthest = 0.05 + 0.022;
  const inks = [...NOCKERL_MESSAGE_STYLES.matchAll(/--nk-msg-word: (.+?);/g)].map(([, word]) => word!);
  for (const theme of THEMES)
    for (const by of [-furthest, furthest]) {
      const channels = resolve('var(--color-surface-facet-base)', theme).slice(0, 3);
      const facet = `#${channels.map((c) => Math.round((c + by) * 255).toString(16).padStart(2, '0')).join('')}`;
      for (const ink of [...inks, 'var(--color-on-canvas-muted)'])
        expect(contrast(ink, facet, 'color-chat-bg', theme), `${ink} on ${facet}`).toBeGreaterThan(4.5);
    }
});
