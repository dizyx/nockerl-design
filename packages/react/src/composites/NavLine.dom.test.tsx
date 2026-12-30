// What a server sends of the frame of an app, and what React makes of it. Where everything stands and how it moves is in pictures/navline.browser.ts.
import { afterAll, afterEach, beforeAll, expect, spyOn, test } from 'bun:test';
import * as React from 'react';
import { StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { NockerlNavLine } from './NavLine.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let host: HTMLElement;
// Nothing has a size here, and without any room there is no line.
const sizes = ['clientWidth', 'clientHeight'] as const;
const real = sizes.map((name) => Object.getOwnPropertyDescriptor(Element.prototype, name) ?? Object.getOwnPropertyDescriptor(HTMLElement.prototype, name));
beforeAll(() => sizes.forEach((name) => Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => 1280 })));
afterAll(() => sizes.forEach((name, i) => (real[i] ? Object.defineProperty(HTMLElement.prototype, name, real[i]) : Reflect.deleteProperty(HTMLElement.prototype, name))));
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

const wait = (ms: number): Promise<void> => act(() => new Promise((done) => setTimeout(done, ms)));
const pages = (): string[] => [...host.querySelectorAll('.nk-np__page')].map((one) => `${one.textContent}${one.hasAttribute('inert') ? ' goes' : ''}`);
const NAMES: Record<string, string> = { greenhouse: 'Greenhouse', pond: 'Pond' };
const App = ({ open, names = NAMES }: { open: string; names?: Record<string, string> | undefined }): ReactNode => (
  <NockerlNavLine projects={Object.entries(names).map(([id, name]) => ({ id, name }))} open={open} onOpen={() => {}}>
    {(id) => names[id]!.toUpperCase()}
  </NockerlNavLine>
);

test('a server sends the page, and the line comes as soon as somebody knows how much room it has', async () => {
  const page = <StrictMode><App open="pond" /></StrictMode>;
  host = document.createElement('div');
  host.innerHTML = renderToString(page);
  document.body.append(host);
  const signs = (): string[] => [...host.querySelectorAll('.nk-nl-stop')].map((one) => one.getAttribute('aria-label')!);
  expect([pages(), signs()]).toEqual([['POND'], []]);
  const complaints = spyOn(console, 'error').mockImplementation(() => {});
  await act(() => void (root = hydrateRoot(host, page)));
  expect([pages(), signs(), complaints.mock.calls]).toEqual([['POND'], ['Nockerl, all names', 'Greenhouse', 'Pond'], []]);
  complaints.mockRestore();
});

test('the old page keeps what it has drawn last, also when its project is gone', async () => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(() => root!.render(<App open="pond" />));
  await act(() => root!.render(<App open="greenhouse" names={{ greenhouse: 'Greenhouse' }} />));
  expect(pages()).toEqual(['POND goes', 'GREENHOUSE']);
  await wait(200);
  expect(pages()).toEqual(['GREENHOUSE']);
});
