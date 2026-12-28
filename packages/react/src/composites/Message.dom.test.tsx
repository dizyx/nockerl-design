// What a message says to somebody who can't see it, and that its buttons work. How it looks is in the
// pictures, and that nothing moves while a reply is written is in pictures/streaming.browser.ts.
import { afterEach, expect, jest, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { lowest } from '../../../../scripts/contrast';
import { softInk } from '../softInk.js';
import { NOCKERL_MESSAGE_STYLES, NockerlMessage, type NockerlMessageStatus } from './Message.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;

function mount(element: React.ReactElement) {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (next: React.ReactElement): void => act(() => root!.render(next));
  render(element);
  return { host, render, article: () => host.querySelector('article')!, line: () => host.querySelector('.nk-msg__line') };
}
afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
  jest.useRealTimers();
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

test.each([
  ['sending', 'Sending'],
  ['sent', 'Sent'],
  ['unsure', 'May not have sent'],
  ['notSent', 'Not sent'],
  ['working', 'Working'],
  ['stopped', 'Stopped'],
  ['failed', 'Reply failed'],
] as const)('%s is not only a color and a sign', (status, word) => {
  const { line } = mount(<NockerlMessage from="user" status={status} meta={['10:25 AM', '4s']} />);
  expect(line()!.textContent).toBe(`${word} 10:25 AM · 4s`);
  expect(line()!.querySelector('.nk-msg__sign')!.getAttribute('aria-hidden')).toBe('true');
});

test('other words than ours, and no line when there is nothing to say', () => {
  const { line, render } = mount(<NockerlMessage from="user" status="notSent" statusText="Not sent: no connection" />);
  expect(line()!.textContent).toBe('Not sent: no connection');
  render(<NockerlMessage from="user">Hi</NockerlMessage>);
  expect(line()).toBeNull();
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
});

test('the buttons work, and an action that cannot be used does nothing', () => {
  const done: string[] = [];
  const action = (label: string, disabled = false) => ({ label, disabled, onClick: () => void done.push(label) });
  const { host } = mount(<NockerlMessage from="user" onCopy={() => void done.push('copied')} actions={[action('Retry'), action('Discard', true)]} />);
  for (const name of ['Copy message', 'Retry', 'Discard']) act(() => button(host, name).click());
  expect(done).toEqual(['copied', 'Retry']);
});

test('after copying there is a check for two seconds, and "Copied" is read out', () => {
  jest.useFakeTimers();
  const { host } = mount(<NockerlMessage from="agent" onCopy={() => {}} />);
  const check = (): boolean => button(host, 'Copy message').classList.contains('is-copied');
  act(() => button(host, 'Copy message').click());
  expect(check()).toBe(true);
  expect(heard()).toEqual(['Copied']);
  act(() => jest.advanceTimersByTime(1900));
  expect(check()).toBe(true);
  act(() => jest.advanceTimersByTime(200));
  expect(check()).toBe(false);
});

test('the words of every status can be read on the ground of a chat', () => {
  const inks = [...NOCKERL_MESSAGE_STYLES.matchAll(/--nk-msg-tone: (.+?); --nk-msg-word: (.+?);/g)];
  expect(inks).toHaveLength(5);
  for (const [, tone, word] of inks) {
    expect(word).toBe(softInk(tone!, 'var(--color-on-canvas)'));
    expect(lowest({ color: word!, background: 'transparent' }, ['color-chat-bg', 'color-canvas'])).toBeGreaterThan(4.5);
  }
});
