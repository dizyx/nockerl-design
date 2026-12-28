// What a message says to somebody who can't see it, and that its buttons work. How it looks is in the
// pictures, and that nothing moves while a reply is written is in pictures/streaming.browser.ts.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { contrast, lowest, resolve, THEMES } from '../../../../scripts/contrast';
import { softInk } from '../softInk.js';
import { NOCKERL_MESSAGE_STYLES, NockerlMessage, type NockerlMessageStatus } from './Message.js';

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
  expect(line() === null).toBe(true);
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

test('the buttons work, and an action that cannot be used does nothing', async () => {
  const done: string[] = [];
  const action = (label: string, disabled = false) => ({ label, disabled, onClick: () => void done.push(label) });
  const { host } = mount(<NockerlMessage from="user" onCopy={() => void done.push('copied')} actions={[action('Retry'), action('Discard', true)]} />);
  for (const name of ['Copy message', 'Retry', 'Discard']) await act(async () => button(host, name).click());
  expect(done).toEqual(['copied', 'Retry']);
});

test('the words of every status can be read on the ground of a chat', () => {
  const inks = [...NOCKERL_MESSAGE_STYLES.matchAll(/--nk-msg-tone: (.+?); --nk-msg-word: (.+?);/g)];
  expect(inks).toHaveLength(5);
  for (const [, tone, word] of inks) {
    expect(word).toBe(softInk(tone!, 'var(--color-on-canvas)'));
    expect(lowest({ color: word!, background: 'transparent' }, ['color-chat-bg', 'color-canvas'])).toBeGreaterThan(4.5);
  }
});

test('they can be read on every facet of the background, and so can the gray words', () => {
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
