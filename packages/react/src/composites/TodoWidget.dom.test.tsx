// A list of steps says how far it is, and how each step is doing, also to somebody who doesn't see the signs.
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlTodoWidget, type NockerlTodoItem } from './TodoWidget.js';

const ITEMS: NockerlTodoItem[] = [
  { label: 'Notes', state: 'done' },
  { label: 'Pictures', state: 'running', detail: '12 of 40' },
  { label: 'Tag', state: 'blocked', detail: 'Waits for an answer' },
  { label: 'Website', state: 'pending' },
];
const host = document.createElement('div');
host.innerHTML = renderToStaticMarkup(<NockerlTodoWidget title="Release" items={ITEMS} headerAccessory={<i>2.7.0</i>} />);

test('its name says how far it is', () => {
  expect(host.querySelector('section')!.getAttribute('aria-label')).toBe('Release: 1 of 4 steps done');
  expect(host.querySelector('.nk-tw__head')!.textContent).toBe('Release2.7.01 / 4');
  expect(host.querySelectorAll('.nk-pb-seg__cell--on').length).toBe(1);
});

test('each step says how it is doing in words, and why', () => {
  expect([...host.querySelectorAll('.nk-tw__txt')].map((step) => step.textContent)).toEqual(['Notes, done', 'Pictures, in progress12 of 40', 'Tag, blockedWaits for an answer', 'Website, pending']);
});
