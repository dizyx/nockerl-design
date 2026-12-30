// What Nockerl asks in the message box, a notice in the place of the list, and another action on the round button: what opens by itself and what does not, what
// an app and a screen reader hear, and where the keyboard goes. What only a browser knows is in pictures/question.browser.ts.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ANNOUNCEMENTS } from '../announce.js';
import { NockerlApprovalActions, NockerlButton, NockerlChatInput, NockerlTextField, type NockerlChatInputProps, type NockerlQuestion, type NockerlRunning } from '../index.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
const { matchMedia } = window;
let root: Root | undefined;
let clock = 0;
const now = performance.now.bind(performance);
beforeEach(() => {
  clock = 10_000;
  performance.now = () => clock;
  // Everything is at its end at once.
  window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia;
});
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  window.matchMedia = matchMedia;
  performance.now = now;
});

type Props = Partial<NockerlChatInputProps>;
const NOTHING = { value: '', onValueChange: () => {}, onSend: () => {}, onMic: () => {} };
function mount(first: Props) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (props: Props): void => act(() => root!.render(<NockerlChatInput {...NOTHING} {...props} />));
  render(first);
  const button = (name: string): HTMLButtonElement => [...host.querySelectorAll('button')].find((one) => (one.getAttribute('aria-label') ?? one.textContent) === name)!;
  return {
    host,
    render,
    button,
    click: (name: string) => act(() => button(name).click()),
    tags: () => [...host.querySelectorAll('.nk-ci-tag')].map((one) => one.textContent),
    /** What stands in the box: the title of the question, all of a notice, or the list. */
    inBox: () => host.querySelector('.nk-ci-ask__title')?.textContent ?? host.querySelector('.nk-ci-note')?.textContent ?? (host.querySelector('.nk-ci-line__list') ? 'the list' : undefined),
    field: () => host.querySelector('textarea')!,
  };
}
const asks = (more: Partial<NockerlQuestion> = {}): NockerlQuestion => ({ id: 'a', line: '1 question', title: 'Run this command?', actions: <NockerlButton text="Allow" />, ...more });
const LIST: NockerlRunning = { line: '1 running', jobs: [{ id: 'a', line: 'Job a', onStop: () => {} }] };
const press = (at: EventTarget, key: string): void => act(() => void at.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));

test('it opens by itself, also when it is there from the beginning, and the app hears it once', () => {
  const heard: string[] = [];
  const onExpandedChange = (open: boolean): void => void heard.push(open ? 'opens' : 'closes');
  const { host, inBox, render, tags } = mount({ question: asks({ onExpandedChange }) });
  expect([inBox(), tags(), heard]).toEqual(['Run this command?', ['1 question'], ['opens']]);
  // The same one, with something else in it.
  render({ question: asks({ onExpandedChange, content: 'bun run build' }) });
  expect(heard).toEqual(['opens']);
  // Answered, the app takes it away, and hears that the box has closed.
  render({});
  expect([inBox(), tags(), heard]).toEqual([undefined, [], ['opens', 'closes']]);
  render({ question: asks({ id: 'b', onExpandedChange }) });
  expect([inBox(), heard]).toEqual(['Run this command?', ['opens', 'closes', 'opens']]);
  // One that somebody has put away does not close again.
  act(() => host.querySelector<HTMLButtonElement>('.nk-ci-tag')!.click());
  render({});
  expect(heard).toEqual(['opens', 'closes', 'opens', 'closes']);
});

test('put away it stays away, until one more comes', () => {
  const { click, inBox, render } = mount({ question: asks({ at: 1, of: 3 }) });
  click('1 question: Run this command?');
  expect(inBox()).toBeUndefined();
  // Somebody has answered one of them on his phone, and then another one.
  render({ question: asks({ id: 'b', at: 1, of: 2 }) });
  render({ question: asks({ id: 'c' }) });
  expect(inBox()).toBeUndefined();
  // One more, one in the place of the last one, and one beside it.
  for (const next of [asks({ id: 'c', of: 2 }), asks({ id: 'd', of: 2 })]) {
    render({ question: next });
    expect(inBox()).toBe('Run this command?');
    click('1 question: Run this command?');
    expect(inBox()).toBeUndefined();
  }
});

test('an app that only stores the value and gives it back needs nothing else', () => {
  let open = false;
  const { click, inBox, render } = mount({});
  const show = (): void => render({ question: asks({ expanded: open, onExpandedChange: (next) => void (open = next) }) });
  show();
  // It has heard that the box wants to open, and draws again.
  expect([open, inBox()]).toEqual([true, undefined]);
  show();
  expect(inBox()).toBe('Run this command?');
  click('1 question: Run this command?');
  show();
  expect([open, inBox()]).toEqual([false, undefined]);
});

test('only one tag is open: the question takes the place of the list, and a click on the list that of the question', () => {
  const heard: string[] = [];
  const listen = (name: string) => (open: boolean) => void heard.push(`${name} ${open ? 'opens' : 'closes'}`);
  const running = { ...LIST, onExpandedChange: listen('list') };
  const { button, click, inBox, render, tags } = mount({ running });
  click('1 running');
  render({ running, question: asks({ onExpandedChange: listen('question') }) });
  expect([inBox(), tags(), heard]).toEqual(['Run this command?', ['1 question', '1 running'], ['list opens', 'question opens', 'list closes']]);
  heard.length = 0;
  click('1 running');
  expect([inBox(), heard, button('1 running').getAttribute('aria-expanded'), button('1 question: Run this command?').getAttribute('aria-expanded')]).toEqual(['the list', ['list opens', 'question closes'], 'true', 'false']);
  click('1 question: Run this command?');
  // Answered, the box closes, and the list does not come back.
  render({ running });
  expect([inBox(), tags()]).toEqual([undefined, ['1 running']]);
});

test('going from one question to the next, the app hears nothing new, and the box stays open', () => {
  const heard: string[] = [];
  const several = (id: string, at: number): NockerlQuestion => asks({ id, at, of: 2, onExpandedChange: (open) => void heard.push(open ? 'opens' : 'closes') });
  const { inBox, render } = mount({ question: several('a', 1) });
  render({ question: several('b', 2) });
  render({ question: several('a', 1) });
  expect([inBox(), heard]).toEqual(['Run this command?', ['opens']]);
});

test('when the last job goes behind an open question, the question stays', () => {
  const heard: string[] = [];
  const running = { ...LIST, expanded: true, onExpandedChange: (open: boolean) => void heard.push(open ? 'opens' : 'closes') };
  const { inBox, render } = mount({ running, question: asks() });
  expect(inBox()).toBe('Run this command?');
  render({ running: { ...running, jobs: [] }, question: asks() });
  expect([inBox(), heard.at(-1)]).toEqual(['Run this command?', 'closes']);
});

test('with several of them, two small arrows lead from one to the next', () => {
  const moves: number[] = [];
  const onMove = (at: number): void => void moves.push(at);
  const { button, click, host, render } = mount({ question: asks({ at: 2, of: 3, onMove }) });
  const place = (): string | undefined => host.querySelector('.nk-ci-ask__place')?.textContent;
  expect(place()).toBe('2 of 3');
  click('The question before');
  click('The next question');
  expect(moves).toEqual([1, 3]);
  render({ question: asks({ at: 1, of: 3, onMove }) });
  expect([button('The question before').disabled, button('The next question').disabled]).toEqual([true, false]);
  render({ question: asks({ at: 3, of: 3, onMove }) });
  expect([button('The question before').disabled, button('The next question').disabled]).toEqual([false, true]);
  // Without the function it only says which one it is. And one alone says nothing.
  render({ question: asks({ at: 2, of: 3 }) });
  expect([place(), host.querySelectorAll('.nk-ci-ask__arrow').length]).toEqual(['2 of 3', 0]);
  render({ question: asks({ at: 1, of: 1, onMove }) });
  expect(place()).toBeUndefined();
});

test('the answers wait 0.7 seconds after each question, and each time the box opens. What it is about does not wait', () => {
  const done: string[] = [];
  const say = (what: string) => () => void done.push(what);
  const question = (id: string): NockerlQuestion =>
    asks({ id, content: <NockerlButton text="Copy" onClick={say('content')} />, actions: <NockerlApprovalActions confirmLabel="Allow" onConfirm={say(`allow ${id}`)} onCancel={say(`deny ${id}`)} others={[{ label: 'Always allow', onClick: say(`always ${id}`) }]} /> });
  const { click, render } = mount({ question: question('a') });
  click('Copy');
  clock += 699;
  for (const one of ['Deny', 'Always allow', 'Allow']) click(one);
  expect(done).toEqual(['content']);
  clock += 1;
  for (const one of ['Deny', 'Always allow', 'Allow']) click(one);
  expect(done).toEqual(['content', 'deny a', 'always a', 'allow a']);
  done.length = 0;
  render({ question: question('b') });
  click('Allow');
  clock += 700;
  // The same one again, because the app has drawn itself anew. It does not begin to wait again.
  render({ question: question('b') });
  click('Allow');
  expect(done).toEqual(['allow b']);
  click('1 question: Run this command?');
  click('1 question: Run this command?');
  click('Allow');
  expect(done).toEqual(['allow b']);
});

test('a screen reader hears each question once, and the tag says it, too', () => {
  const { host, render } = mount({ question: asks() });
  const said = (): string[] => [...document.getElementById(ANNOUNCEMENTS)!.children].map((one) => one.textContent!);
  expect(said()).toEqual(['Question: Run this command?']);
  render({ question: asks({ content: 'bun run build' }) });
  expect(said()).toHaveLength(1);
  render({ question: asks({ id: 'b' }) });
  expect(said()).toHaveLength(2);
  const group = host.querySelector('.nk-ci-ask')!;
  expect([group.getAttribute('role'), document.getElementById(group.getAttribute('aria-labelledby')!)!.textContent]).toEqual(['group', 'Run this command?']);
});

test('what gets lost stands between what it is about and the answers', () => {
  const { host } = mount({ question: asks({ content: 'git push --force', riskNote: '2 commits get lost' }) });
  const all = [...host.querySelector('.nk-ci-ask')!.children].map((one) => one.className);
  expect(all).toEqual(['nk-ci-ask__head', 'nk-ci-ask__content', 'nk-ci-ask__risk', 'nk-ci-ask__answers']);
  // It lies outside of what can scroll.
  expect(host.querySelector('.nk-ci-ask__content')!.textContent).toBe('git push --force');
});

test('whoever answers with the keyboard is in the field then, and whoever puts it away is at its tag', () => {
  const { button, field, host, inBox, render } = mount({ question: asks() });
  const allow = (): HTMLButtonElement => button('Allow');
  allow().focus();
  press(allow(), 'Escape');
  expect([inBox(), document.activeElement === button('1 question: Run this command?')]).toEqual([undefined, true]);
  act(() => button('1 question: Run this command?').click());
  allow().focus();
  render({});
  expect([document.activeElement === field(), host.querySelectorAll('.nk-ci-ask').length]).toEqual([true, 0]);
});

test('a click on an answer, an arrow or a tag leaves the focus in the field', () => {
  const { button } = mount({ question: asks({ at: 1, of: 2, onMove: () => {} }), notice: { line: 'No connection', onDismiss: () => {} } });
  for (const name of ['Allow', 'The next question', '1 question: Run this command?', 'Dismiss: No connection']) {
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    button(name).dispatchEvent(event);
    expect(event.defaultPrevented, name).toBe(true);
  }
});

test('Escape belongs to whoever has used it already, like a list in the question that is open', () => {
  const { host, inBox } = mount({ question: asks({ content: <NockerlTextField label="Another answer" value="" onChange={() => {}} /> }) });
  const input = host.querySelector('.nk-ci-ask input')!;
  input.addEventListener('keydown', (event) => event.preventDefault(), { once: true });
  press(input, 'Escape');
  expect(inBox()).toBe('Run this command?');
  press(input, 'Escape');
  expect(inBox()).toBeUndefined();
});

test('a box that is not shown has no width, and no words are cut off for that', () => {
  const { host } = mount({ question: asks(), onStop: () => {} });
  expect([...host.querySelectorAll<HTMLElement>('.nk-ci-tag__words')].map((one) => one.style.cssText)).toEqual(['', '']);
});

test('a notice takes the place of the list, and gives it back when somebody dismisses it', () => {
  const heard: string[] = [];
  const running = { ...LIST, onExpandedChange: (open: boolean) => void heard.push(open ? 'opens' : 'closes') };
  const { click, host, inBox, render, tags } = mount({ running });
  click('1 running');
  render({ running, notice: { line: 'The recording gave no text', isError: true, onDismiss: () => void heard.push('dismiss') } });
  expect([inBox(), tags(), heard]).toEqual([undefined, ['The recording gave no text'], ['opens', 'closes']]);
  const tag = host.querySelector('.nk-ci-tag')!;
  // It is no button, and only says something. Its cross is one.
  expect([tag.tagName, tag.classList.contains('nk-ci-tag--error'), tag.querySelectorAll('svg').length]).toEqual(['DIV', true, 2]);
  expect([...document.getElementById(ANNOUNCEMENTS)!.children].map((one) => one.textContent)).toEqual(['The recording gave no text']);
  click('Dismiss: The recording gave no text');
  render({ running });
  expect([inBox(), tags(), heard.at(-1)]).toEqual([undefined, ['1 running'], 'dismiss']);
  // Without an error, a sign and a cross, only the words are left.
  render({ running, notice: { line: 'No connection' } });
  const plain = host.querySelector('.nk-ci-tag')!;
  expect([plain.classList.contains('nk-ci-tag--error'), plain.querySelectorAll('svg, button').length]).toEqual([false, 0]);
});

const UNSURE = { line: 'May not have sent', fullText: 'The gateway did not answer. Look in the chat whether the message is there.', isError: true };

test('a notice with more to say opens with a click on its tag, and an arrow stands in the place of its cross', () => {
  const heard: string[] = [];
  const notice = { ...UNSURE, onDismiss: () => void heard.push('dismiss'), onExpandedChange: (open: boolean) => void heard.push(open ? 'opens' : 'closes') };
  const { button, click, field, host, inBox, render } = mount({ notice });
  const tag = (): HTMLButtonElement => button('May not have sent');
  // It does not open by itself.
  expect([inBox(), tag().getAttribute('aria-expanded'), heard]).toEqual([undefined, 'false', []]);
  // Its words are read out as the name of the button, and not a second time. And one button never stands in another one.
  expect([host.querySelector('.nk-ci-tag__words')!.getAttribute('aria-hidden'), host.querySelectorAll('button button').length]).toEqual(['true', 0]);
  click('May not have sent');
  expect([inBox(), tag().getAttribute('aria-expanded'), document.getElementById(tag().getAttribute('aria-controls')!)!.textContent, host.querySelector('.nk-ci-tag--open') !== null]).toEqual([UNSURE.fullText, 'true', UNSURE.fullText, true]);
  press(tag(), 'Escape');
  expect([inBox(), heard]).toEqual([undefined, ['opens', 'closes']]);
  // Gone with the keyboard on its tag, whoever wrote is in the field again. And the box has closed.
  click('May not have sent');
  tag().focus();
  render({});
  expect([inBox(), document.activeElement === field(), heard]).toEqual([undefined, true, ['opens', 'closes', 'opens', 'closes']]);
  // The next one stays closed.
  render({ notice });
  expect(inBox()).toBeUndefined();
  click('Dismiss: May not have sent');
  expect(heard.at(-1)).toBe('dismiss');
});

test('a question takes the box from a notice, and a notice takes it from the list', () => {
  const heard: string[] = [];
  const hears = (name: string) => (open: boolean) => void heard.push(`${name} ${open ? 'opens' : 'closes'}`);
  const running = { ...LIST, onExpandedChange: hears('list') };
  const notice = { ...UNSURE, onExpandedChange: hears('notice') };
  const { click, inBox, render } = mount({ running });
  click('1 running');
  render({ running, notice });
  expect([inBox(), heard.splice(0)]).toEqual([undefined, ['list opens', 'list closes']]);
  click('May not have sent');
  render({ running, notice, question: asks({ onExpandedChange: hears('question') }) });
  expect([inBox(), heard.splice(0)]).toEqual(['Run this command?', ['notice opens', 'question opens', 'notice closes']]);
  render({ running, notice });
  expect([inBox(), heard.splice(0)]).toEqual([undefined, ['question closes']]);
});

test('an app can keep track of whether a notice is open, and without more to say there is nothing to open', () => {
  const heard: boolean[] = [];
  const at = (more: object) => ({ notice: { ...UNSURE, onExpandedChange: (open: boolean) => void heard.push(open), ...more } });
  const { button, click, inBox, render } = mount(at({ expanded: true }));
  expect(inBox()).toBe(UNSURE.fullText);
  click('May not have sent');
  expect([inBox(), heard]).toEqual([UNSURE.fullText, [false]]);
  render(at({ expanded: false }));
  expect(inBox()).toBeUndefined();
  for (const fullText of [undefined, '', ' \n']) {
    render(at({ fullText, expanded: true }));
    expect([inBox(), !!button('May not have sent')], JSON.stringify(fullText)).toEqual([undefined, false]);
  }
});

test('the round button does something else, and Enter still sends', () => {
  const done: string[] = [];
  const say = (what: string) => () => void done.push(what);
  const box = { value: 'Hello', onSend: say('send'), onMic: say('mic') };
  const { button, click, field, render } = mount({ ...box, action: { icon: <svg />, label: 'Try again', onClick: say('again') } });
  click('Try again');
  press(field(), 'Enter');
  expect(done).toEqual(['again', 'send']);
  render(box);
  click('Send');
  expect([done.at(-1), button('Try again') === undefined]).toEqual(['send', true]);
});

test.each([
  ['primary', ['ghost', 'ghost', 'tertiary'], 0],
  ['destructive', ['ghost', 'ghost', 'destructive'], 0],
  ['neutral', ['ghost', 'ghost', 'ghost'], 3],
] as const)('more answers stand between no and yes, and with %s they look like this', (tone, variants, even) => {
  const done: string[] = [];
  const say = (what: string) => () => void done.push(what);
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(<NockerlApprovalActions tone={tone} confirmLabel="Allow" others={[{ label: 'Always allow', onClick: say('always') }]} onConfirm={say('yes')} onCancel={say('no')} />));
  const all = [...host.querySelectorAll('button')];
  for (const one of all) act(() => one.click());
  expect([all.map((one) => one.textContent), done]).toEqual([['Deny', 'Always allow', 'Allow'], ['no', 'always', 'yes']]);
  expect(all.map((one) => variants.find((variant) => one.classList.contains(`nk-btn--${variant}`)))).toEqual([...variants]);
  expect(host.querySelectorAll('.nk-ac__even').length).toBe(even);
});
