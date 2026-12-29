// What a screen reader hears of a short message, what a server sends, and what happens without a host. The rest is in pictures/above-toast.browser.ts.
import { afterEach, expect, spyOn, test } from 'bun:test';
import * as React from 'react';
import { StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { NockerlToast } from './Toast.js';
import { NockerlToastHost } from './ToastHost.js';
import { nockerlToast } from './toasts.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
const nothing = (): void => {};
let root: Root | undefined;
let host: HTMLElement;
const say = async (...message: Parameters<typeof nockerlToast>): Promise<() => void> => {
  let close = nothing;
  await act(() => void (close = nockerlToast(...message)));
  return close;
};
const wait = (ms: number): Promise<void> => act(() => new Promise((done) => setTimeout(done, ms)));
const cards = (): string[] => [...document.querySelectorAll('.nk-to__msg')].map((one) => one.textContent!);
const heard = (): string[] => [...document.querySelectorAll('#nockerl-announcements > div')].map((line) => line.textContent!);
async function show(page: ReactNode): Promise<void> {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(() => root!.render(page));
}
const open: (() => void)[] = [];
afterEach(async () => {
  await act(() => open.splice(0).forEach((close) => close()));
  await wait(300);
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

test('a screen reader hears each message once, and an error by its own role', async () => {
  await show(<StrictMode><NockerlToastHost /></StrictMode>);
  open.push(await say({ title: 'Deployed', message: <><b>nockerl-design</b> is live.</>, duration: 0 }));
  open.push(await say({ intent: 'error', message: 'The server does not answer.', duration: 0 }));
  open.push(await say({ id: 'save', message: 'Saving', duration: 0 }));
  await say({ id: 'save', message: 'Saved', duration: 0 });
  expect([...new Set(heard())]).toEqual(['Deployed. nockerl-design is live.', 'Saving']);
  expect([...document.querySelectorAll('.nk-to')].map((one) => one.getAttribute('role'))).toEqual(['status', 'alert', 'status']);
  expect(cards()).toEqual(['nockerl-design is live.', 'The server does not answer.', 'Saved']);
});

test('what it returns takes the message away, and afterwards nothing is left in the page', async () => {
  await show(<NockerlToastHost />);
  const close = await say({ message: 'Saving', duration: 0 });
  expect(cards()).toEqual(['Saving']);
  await act(() => close());
  await act(() => close()); // a second time does nothing
  await wait(300);
  expect(host.innerHTML).toBe('');
});

test('a server sends nothing, also when a message is waiting, and React takes that over without a word', async () => {
  const warning = spyOn(console, 'warn').mockImplementation(nothing);
  open.push(await say({ message: 'early', duration: 0 }));
  // Nobody would ever see it, so whoever develops the app hears why.
  expect(warning.mock.calls.length).toBe(1);
  warning.mockRestore();

  const page = <StrictMode><main><NockerlToastHost /></main></StrictMode>;
  const html = renderToString(page);
  expect(html).toBe('<main></main>');
  host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  const complaints = spyOn(console, 'error').mockImplementation(nothing);
  await act(() => void (root = hydrateRoot(host, page)));
  expect([cards(), complaints.mock.calls]).toEqual([['early'], []]);
  complaints.mockRestore();
});

test.each([0, undefined, Infinity])('a card with a duration of %p stays, and has a pin and no ring', async (duration) => {
  let closed = 0;
  await show(<NockerlToast message="Read this" duration={duration} onClose={() => { closed += 1; }} />);
  await wait(30);
  expect([closed, !!host.querySelector('.nk-to__ring'), !!host.querySelector('.nk-to__pin')]).toEqual([0, false, true]);
});
