// What sleeps and what stays awake while something is open. How that feels in a real browser is in `pictures/above-*.browser.ts`.
import { afterEach, expect, test } from 'bun:test';
import { lift, type Layer } from './layers.js';

const open: (() => void)[] = [];
afterEach(() => {
  for (const close of open.splice(0)) close();
  document.body.replaceChildren();
});

/** An app with a button, and two places in which something can open. */
function app(): { button: HTMLElement; first: HTMLElement; second: HTMLElement; asleep: () => string[] } {
  document.body.innerHTML = '<div id="app"><b id="button"></b><div id="first"><b id="in-first"></b></div><div id="second"></div></div>';
  const [button, first, second] = ['button', 'first', 'second'].map((id) => document.getElementById(id)!) as [HTMLElement, HTMLElement, HTMLElement];
  return { button, first, second, asleep: () => [...document.querySelectorAll('[inert]')].map(({ id }) => id) };
}
const show = (layer: Omit<Layer, 'close'>): void => void open.push(lift({ ...layer, close: () => {} }));

test('a list holds the page still and leaves it awake, and a dialog puts it to sleep', () => {
  const { button, first, asleep } = app();
  const holds = (): string => document.documentElement.style.overflow + document.body.style.overflow;
  show({ element: first, button, isDialog: false });
  expect([asleep(), holds()]).toEqual([[], 'hidden']);
  open.splice(0).forEach((close) => close());
  show({ element: first, isDialog: true });
  expect([asleep(), holds()]).toEqual([['button', 'second'], 'hidden']);
  open.splice(0).forEach((close) => close());
  expect([asleep(), holds()]).toEqual([[], '']);
});

test('what opens while a dialog is open can be used, wherever it is written, and the page behind them sleeps on', () => {
  const { button, first, second, asleep } = app();
  show({ element: first, isDialog: true });
  show({ element: second, isDialog: false });
  expect(asleep()).toEqual(['button']);
  // A second dialog puts the first one to sleep, too.
  open.pop()!();
  show({ element: second, isDialog: true });
  expect(asleep()).toEqual(['button', 'first']);
  open.pop()!();
  expect([asleep(), button.hasAttribute('inert')]).toEqual([['button', 'second'], true]);
});
