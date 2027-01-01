// What sleeps and what stays awake while something is open. How that feels in a real browser is in `pictures/above-*.browser.ts`.
import { afterEach, expect, test } from 'bun:test';
import { awake, lift, nockerlIsCovered, type Layer } from './layers.js';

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
/** Waits until what watches the page for new children has looked at them. */
const nextMoment = (): Promise<void> => new Promise((done) => setTimeout(done, 0));
/** A new element, which goes into `parent`. */
function arrive(id: string, parent: Element): HTMLElement {
  const one = document.createElement('b');
  one.id = id;
  parent.append(one);
  return one;
}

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

test('what arrives beside a dialog, or further up on the way to it, goes to sleep, and wakes when it closes', async () => {
  const { first, asleep } = app();
  // A box on the way down to the layer.
  const lead = document.createElement('div');
  lead.id = 'lead';
  first.replaceWith(lead);
  lead.append(first);
  show({ element: first, isDialog: true });
  arrive('beside', document.getElementById('app')!);
  arrive('inside', lead);
  await nextMoment();
  expect(asleep()).toEqual(['button', 'inside', 'second', 'beside']);
  open.splice(0).forEach((close) => close());
  expect(asleep()).toEqual([]);
});

test('what arrives in the <body> stays awake, also when the layer itself stands there', async () => {
  const { first, asleep } = app();
  show({ element: first, isDialog: true });
  const other = arrive('other', document.body);
  await nextMoment();
  expect([asleep(), other.hasAttribute('inert')]).toEqual([['button', 'second'], false]);
  open.splice(0).forEach((close) => close());

  // The layer itself stands in the <body>: nobody can tell what belongs to the page and what does not.
  document.body.innerHTML = '<div id="app"><b id="button"></b></div><b id="layer"></b>';
  show({ element: document.getElementById('layer')!, isDialog: true });
  const one = arrive('one', document.body);
  await nextMoment();
  expect([asleep(), one.hasAttribute('inert')]).toEqual([['app'], false]);
});

test('what arrives while only a list is open stays awake', async () => {
  const { button, first, asleep } = app();
  show({ element: first, button, isDialog: false });
  const other = arrive('other', document.getElementById('app')!);
  await nextMoment();
  expect([asleep(), other.hasAttribute('inert')]).toEqual([[], false]);
});

test('a dialog that stays open puts the page back to sleep, also when the app throws', async () => {
  const { first, asleep } = app();
  show({ element: first, isDialog: true });
  const fails = (): never => {
    throw new Error('the app could not save');
  };
  expect(() => awake(fails)).toThrow('the app could not save');
  expect(asleep()).toEqual([]);
  await nextMoment();
  expect(asleep()).toEqual(['button', 'second']);
});

test('the app asks whether something lies above the page', () => {
  const { button, first } = app();
  expect(nockerlIsCovered()).toBe(false);
  show({ element: first, button, isDialog: false });
  expect(nockerlIsCovered()).toBe(true);
  open.splice(0).forEach((close) => close());
  expect(nockerlIsCovered()).toBe(false);
  show({ element: first, isDialog: true });
  expect(nockerlIsCovered()).toBe(true);
  open.splice(0).forEach((close) => close());
  expect(nockerlIsCovered()).toBe(false);
});
