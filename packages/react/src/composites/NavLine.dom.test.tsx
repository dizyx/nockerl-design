// What a server sends of the frame of an app, and what React makes of it. Where everything stands and how it moves is in pictures/navline.browser.ts.
import { afterAll, afterEach, beforeAll, expect, spyOn, test } from 'bun:test';
import * as React from 'react';
import { StrictMode, useState, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import type { NockerlTool } from '../sessions.js';
import { NockerlNavLine } from './NavLine.js';
import { NockerlProjectPage } from './ProjectPage.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let host: HTMLElement;
// Nothing has a size here, and without any room there is no line.
const sizes = ['clientWidth', 'clientHeight'] as const;
const real = sizes.map((name) => Object.getOwnPropertyDescriptor(Element.prototype, name) ?? Object.getOwnPropertyDescriptor(HTMLElement.prototype, name));
let view = { width: 1280, height: 800 };
const observer = globalThis.ResizeObserver;
beforeAll(() => {
  sizes.forEach((name) =>
    Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => (name === 'clientWidth' ? view.width : view.height) }),
  );
  globalThis.ResizeObserver = class {
    observe(): void {}
    disconnect(): void {}
    unobserve(): void {}
  } as unknown as typeof ResizeObserver;
});
afterAll(() => {
  sizes.forEach((name, i) => (real[i] ? Object.defineProperty(HTMLElement.prototype, name, real[i]!) : Reflect.deleteProperty(HTMLElement.prototype, name)));
  globalThis.ResizeObserver = observer;
});
afterEach(async () => {
  view = { width: 1280, height: 800 };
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


// The page of a project tells the line what a click on the open name beside the names does, and the open organization has a pencil.
const PROJECTS = [
  { id: 'greenhouse', name: 'Greenhouse' },
  { id: 'watering', name: 'Watering' },
];
const GROUPS = [
  { name: 'Garden', projects: PROJECTS },
  { name: 'House', projects: [{ id: 'kitchen', name: 'Kitchen' }] },
];
const TOOLS: NockerlTool[] = [
  { id: 'tasks', label: 'Tasks', icon: <svg /> },
  { id: 'about', label: 'About', icon: <svg />, isAbout: true },
];
const SESSIONS = [{ id: 'main', name: 'Main', state: 'works' as const }];

interface LineProps {
  defaultOut?: boolean;
  page?: boolean;
  onAdd?: () => void;
  onEditGroup?: (name: string) => void;
  heard?: (string | undefined)[];
}

function LineAndPage({ defaultOut = true, page = true, onAdd, onEditGroup, heard = [] }: LineProps) {
  const [tool, setTool] = useState<string | undefined>();
  return (
    <NockerlNavLine projects={PROJECTS} groups={GROUPS} open="greenhouse" defaultOut={defaultOut} onOpen={() => {}} onAdd={onAdd} onEditGroup={onEditGroup}>
      {(id) =>
        id === 'greenhouse' && page ? (
          <NockerlProjectPage name="Greenhouse" sessions={SESSIONS} open="main" onOpen={() => {}} tools={TOOLS} tool={tool} onTool={(one) => { heard.push(one); setTool(one); }} toolPage={(one) => <p data-page={one}>{one}</p>}>
            <div />
          </NockerlProjectPage>
        ) : (
          <div data-page={id} />
        )
      }
    </NockerlNavLine>
  );
}

async function drawLine(props: LineProps = {}): Promise<{ host: HTMLElement; rerender: (next: LineProps) => Promise<void> }> {
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const rerender = async (next: LineProps): Promise<void> => {
    await act(() => root!.render(<LineAndPage {...next} />));
  };
  await rerender(props);
  return { host, rerender };
}

const openRow = (host: HTMLElement): HTMLElement => host.querySelector<HTMLElement>('.nk-nl__signs [data-sign="greenhouse"] .nk-nl-stop')!;
const rowLabel = (host: HTMLElement): string | null => openRow(host).getAttribute('aria-label');
const pencil = (host: HTMLElement): HTMLElement | null => host.querySelector<HTMLElement>('.nk-na__edit');

test('beside the names, a click on the open name opens what the project is, and a second one puts it away', async () => {
  const heard: (string | undefined)[] = [];
  const { host } = await drawLine({ heard });
  expect(rowLabel(host)).toBe('Greenhouse, Garden, show About');
  await act(() => void openRow(host).click());
  expect(heard).toEqual(['about']);
  expect(rowLabel(host)).toBe('Greenhouse, Garden, hide About');
  expect(host.querySelector('[data-page="about"]')).not.toBeNull();
  await act(() => void openRow(host).click());
  expect(heard).toEqual(['about', undefined]);
  expect(rowLabel(host)).toBe('Greenhouse, Garden, show About');
});

test('a page that goes away takes that back, and a page without one leaves the open name as it was', async () => {
  const heard: (string | undefined)[] = [];
  const { host, rerender } = await drawLine({ heard });
  await act(() => void openRow(host).click());
  expect(heard).toEqual(['about']);
  await rerender({ heard, page: false });
  expect(rowLabel(host)).toBe('Greenhouse, Garden');
  await act(() => void openRow(host).click());
  expect(heard).toEqual(['about']);
  expect(host.querySelector('.nk-pp')).toBeNull();
});

test('the signs alone work as today: the open sign brings the names, and never the About tool', async () => {
  const heard: (string | undefined)[] = [];
  const { host } = await drawLine({ heard, defaultOut: false });
  expect(host.querySelector('.nk-nl--out')).toBeNull();
  await act(() => void openRow(host).click());
  await wait(200);
  expect([host.querySelector('.nk-nl--out') !== null, heard, rowLabel(host)]).toEqual([true, [], 'Greenhouse, Garden, show About']);
});

test('on a phone, a tap on the open one in the list of names closes the list, as today', async () => {
  view = { width: 443, height: 800 };
  const heard: (string | undefined)[] = [];
  const { host } = await drawLine({ heard });
  await act(() => void openRow(host).click());
  await wait(200);
  expect([host.querySelector('.nk-nl--out') !== null, heard]).toEqual([true, []]);
  const row = host.querySelector<HTMLElement>('.nk-nn__list .nk-nl-stop[aria-current="page"]')!;
  await act(() => void row.click());
  await wait(200);
  expect([host.querySelector('.nk-nl--out') !== null, heard]).toEqual([false, []]);
});

test('the open organization has a pencil behind its name, and it moves with the open one', async () => {
  const edited: string[] = [];
  const { host } = await drawLine({ onAdd: () => {}, onEditGroup: (name) => void edited.push(name) });
  expect(pencil(host)).toBeNull();
  await act(() => void host.querySelector<HTMLElement>('[data-sign="nockerl:plus"] .nk-nl-stop')!.click());
  await wait(200);
  expect([pencil(host)?.getAttribute('aria-label'), pencil(host)?.className.includes('nk-ico--plain')]).toEqual(['Edit Garden', true]);
  expect(pencil(host)?.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 24 24');
  await act(() => void host.querySelector<HTMLElement>('.nk-na__edit')!.click());
  expect(edited).toEqual(['Garden']);
  await act(() => void [...host.querySelectorAll<HTMLElement>('.nk-na__group')].find((one) => one.textContent === 'House')!.click());
  expect(pencil(host)?.getAttribute('aria-label')).toBe('Edit House');
  // The chosen name stays in the same cell of the row, so the words keep their baseline while the pencil comes and goes.
  const cells = [...host.querySelectorAll<HTMLElement>('.nk-na__group-cell')];
  expect(cells.map((one) => [...one.children].map((child) => (child.classList.contains('nk-na__edit') ? 'pencil' : child.className)))).toEqual([
    ['nk-na__group'],
    ['nk-na__group', 'pencil'],
  ]);
  const field = host.querySelector<HTMLInputElement>('input[aria-label="Find a project"]')!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(() => {
    setter.call(field, 'green');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(pencil(host)).toBeNull();
  expect([...host.querySelectorAll<HTMLElement>('.nk-na__group')].map((one) => one.getAttribute('aria-pressed'))).toEqual(['false', 'false']);
});

test('without onEditGroup there is no pencil, and without a group none is the open one', async () => {
  const { host } = await drawLine({ onAdd: () => {} });
  await act(() => void host.querySelector<HTMLElement>('[data-sign="nockerl:plus"] .nk-nl-stop')!.click());
  await wait(200);
  expect(host.querySelector('.nk-na__groups')).not.toBeNull();
  expect(pencil(host)).toBeNull();
  expect(host.querySelectorAll('.nk-na__group').length).toBe(2);
});
