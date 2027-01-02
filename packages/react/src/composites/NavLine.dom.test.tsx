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
  open?: string | undefined;
  defaultOut?: boolean | undefined;
  page?: boolean | undefined;
  wateringAbout?: boolean | undefined;
  onAdd?: (() => void) | undefined;
  onEditGroup?: ((name: string) => void) | undefined;
  heard?: (string | undefined)[] | undefined;
}

function LineAndPage({ open = 'greenhouse', defaultOut = true, page = true, wateringAbout = false, onAdd, onEditGroup, heard = [] }: LineProps) {
  const [tool, setTool] = useState<string | undefined>();
  const [wateringTool, setWateringTool] = useState<string | undefined>();
  return (
    <NockerlNavLine projects={PROJECTS} groups={GROUPS} open={open} defaultOut={defaultOut} onOpen={() => {}} onAdd={onAdd} onEditGroup={onEditGroup}>
      {(id) =>
        id === 'greenhouse' && page ? (
          <NockerlProjectPage name="Greenhouse" sessions={SESSIONS} open="main" onOpen={() => {}} tools={TOOLS} tool={tool} onTool={(one) => { heard.push(one); setTool(one); }} toolPage={(one) => <p data-page={one}>{one}</p>}>
            <div />
          </NockerlProjectPage>
        ) : id === 'watering' && wateringAbout ? (
          <NockerlProjectPage name="Watering" sessions={SESSIONS} open="main" onOpen={() => {}} tools={TOOLS} tool={wateringTool} onTool={(one) => { heard.push(`watering:${one}`); setWateringTool(one); }} toolPage={(one) => <p data-page={`watering-${one}`}>{one}</p>}>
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

const rowOf = (host: HTMLElement, id = 'greenhouse'): HTMLElement => host.querySelector<HTMLElement>(`.nk-nl__signs [data-sign="${id}"] .nk-nl-stop`)!;
const openRow = (host: HTMLElement): HTMLElement => rowOf(host, 'greenhouse');
const rowLabel = (host: HTMLElement, id = 'greenhouse'): string | null => rowOf(host, id).getAttribute('aria-label');
const rowExpanded = (host: HTMLElement, id = 'greenhouse'): string | null => rowOf(host, id).getAttribute('aria-expanded');
const pencil = (host: HTMLElement): HTMLElement | null => host.querySelector<HTMLElement>('.nk-na__edit');

test('beside the names, a click on the open name opens what the project is, and a second one puts it away', async () => {
  const heard: (string | undefined)[] = [];
  const { host } = await drawLine({ heard });
  expect([rowLabel(host), rowExpanded(host)]).toEqual(['Greenhouse, Garden, About', 'false']);
  await act(() => void openRow(host).click());
  expect(heard).toEqual(['about']);
  expect([rowLabel(host), rowExpanded(host)]).toEqual(['Greenhouse, Garden, About', 'true']);
  expect(host.querySelector('[data-page="about"]') !== null).toBe(true);
  // Closing the pane from inside sends the keyboard back to the open row in the line.
  const close = host.querySelector<HTMLButtonElement>('.nk-pp__pane button[aria-label="Close"]')!;
  await act(() => close.focus());
  await act(() => void close.click());
  expect(heard).toEqual(['about', undefined]);
  expect([rowLabel(host), rowExpanded(host)]).toEqual(['Greenhouse, Garden, About', 'false']);
  expect(document.activeElement === openRow(host)).toBe(true);
  // Opening and closing with two clicks on the open row itself.
  await act(() => void openRow(host).click());
  await act(() => void openRow(host).click());
  expect(heard).toEqual(['about', undefined, 'about', undefined]);
});

test('a page that goes away takes that back, also when the next page comes in the same moment', async () => {
  const heard: (string | undefined)[] = [];
  const { host, rerender } = await drawLine({ heard });
  await act(() => void openRow(host).click());
  expect(heard).toEqual(['about']);
  // Same open id, page without About replaces the project page.
  await rerender({ heard, page: false });
  expect([rowLabel(host), rowExpanded(host)]).toEqual(['Greenhouse, Garden', null]);
  await act(() => void openRow(host).click());
  expect(heard).toEqual(['about']);
  expect(host.querySelector('.nk-pp') === null).toBe(true);
  // Switching to another project with no About: immediately cleared even while the old page fades out.
  await rerender({ heard, open: 'greenhouse', page: true });
  expect(rowLabel(host, 'greenhouse')).toBe('Greenhouse, Garden, About');
  await rerender({ heard, open: 'watering', page: true, wateringAbout: false });
  expect([rowLabel(host, 'watering'), rowExpanded(host, 'watering')]).toEqual(['Watering, Garden', null]);
  await act(() => void rowOf(host, 'watering').click());
  expect(heard).toEqual(['about']);
  // Switching to another project that ALSO has About: the old page unmounting later never clears the new one.
  await rerender({ heard, open: 'greenhouse', page: true, wateringAbout: true });
  await rerender({ heard, open: 'watering', page: true, wateringAbout: true });
  await wait(220);
  expect([rowLabel(host, 'watering'), rowExpanded(host, 'watering')]).toEqual(['Watering, Garden, About', 'false']);
  await act(() => void rowOf(host, 'watering').click());
  expect(heard).toEqual(['about', 'watering:about']);
});

test('the signs alone work as today: the open sign brings the names, and never the About tool', async () => {
  const heard: (string | undefined)[] = [];
  const { host } = await drawLine({ heard, defaultOut: false });
  expect(host.querySelector('.nk-nl--out') === null).toBe(true);
  expect([rowLabel(host), rowExpanded(host)]).toEqual(['Greenhouse, Garden', null]);
  await act(() => void openRow(host).click());
  await wait(200);
  expect([host.querySelector('.nk-nl--out') !== null, heard, rowLabel(host), rowExpanded(host)]).toEqual([true, [], 'Greenhouse, Garden, About', 'false']);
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
  const heard: (string | undefined)[] = [];
  const { host } = await drawLine({ heard, onAdd: () => {}, onEditGroup: (name) => void edited.push(name) });
  expect(pencil(host) === null).toBe(true);
  await act(() => void host.querySelector<HTMLElement>('[data-sign="nockerl:plus"] .nk-nl-stop')!.click());
  await wait(200);
  // While all projects are open, the open sign on the line closes that list and never says or toggles About.
  expect([rowLabel(host), rowExpanded(host)]).toEqual(['Greenhouse, Garden', null]);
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
  expect(pencil(host) === null).toBe(true);
  expect([...host.querySelectorAll<HTMLElement>('.nk-na__group')].map((one) => one.getAttribute('aria-pressed'))).toEqual(['false', 'false']);
});

test('without onEditGroup there is no pencil, and without a group none is the open one', async () => {
  const { host } = await drawLine({ onAdd: () => {} });
  await act(() => void host.querySelector<HTMLElement>('[data-sign="nockerl:plus"] .nk-nl-stop')!.click());
  await wait(200);
  expect(host.querySelector('.nk-na__groups') !== null).toBe(true);
  expect(pencil(host) === null).toBe(true);
  expect(host.querySelectorAll('.nk-na__group').length).toBe(2);
});

test('the three dots are open when the open page stands behind them, across the top and at the side', async () => {
  const places = [
    { id: 'inbox', name: 'Inbox', count: 3 },
    { id: 'cluster', name: 'Cluster' },
  ];
  const renderWith = async (open: string, width: number, height: number): Promise<HTMLElement> => {
    view = { width, height };
    if (root) await act(() => root!.unmount());
    document.body.replaceChildren();
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    await act(() =>
      root!.render(
        <NockerlNavLine projects={PROJECTS} places={places} open={open} onOpen={() => {}}>
          {(id) => <div data-page={id} />}
        </NockerlNavLine>,
      ),
    );
    return host;
  };
  const dotsClass = (el: HTMLElement): string => el.querySelector('[data-sign="nockerl:dots"] .nk-ns')!.className;
  const dotsCount = (el: HTMLElement): string | null => el.querySelector('[data-sign="nockerl:dots"] .nk-ns__count')?.textContent ?? null;

  // Across the top (closed Fold, 443 wide): open page behind dots lights the dots and keeps the unread count.
  const acrossHidden = await renderWith('cluster', 443, 970);
  expect([dotsClass(acrossHidden).includes('nk-ns--open'), dotsCount(acrossHidden)]).toEqual([true, '3']);
  // When an on-line project is open, the dots stay unlit.
  const acrossShown = await renderWith('greenhouse', 443, 970);
  expect([dotsClass(acrossShown).includes('nk-ns--open'), dotsCount(acrossShown)]).toEqual([false, '3']);
  // At the side on a low screen where places stand behind the dots: dots are lit and mark moves to the start side.
  const sideHidden = await renderWith('cluster', 850, 220);
  expect([dotsClass(sideHidden).includes('nk-ns--open'), dotsClass(sideHidden).includes('nk-ns--start'), dotsCount(sideHidden)]).toEqual([true, true, '3']);
  const sideShown = await renderWith('greenhouse', 850, 220);
  expect([dotsClass(sideShown).includes('nk-ns--open'), dotsClass(sideShown).includes('nk-ns--start')]).toEqual([false, false]);
});

test('the list of all projects keeps the open organization by id across renames and duplicate names', async () => {
  const edited: string[] = [];
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const renderGroups = async (groups: { id?: string | undefined; name: string; projects: { id: string; name: string }[] }[]): Promise<void> => {
    await act(() =>
      root!.render(
        <NockerlNavLine
          projects={PROJECTS}
          groups={groups}
          open="greenhouse"
          onOpen={() => {}}
          onAdd={() => {}}
          onEditGroup={(id) => void edited.push(id)}
        >
          {(id) => <div data-page={id} />}
        </NockerlNavLine>,
      ),
    );
  };
  await renderGroups([
    { id: 'org-1', name: 'Garden', projects: PROJECTS },
    { id: 'org-2', name: 'House', projects: [{ id: 'kitchen', name: 'Kitchen' }] },
  ]);
  await act(() => void host.querySelector<HTMLElement>('[data-sign="nockerl:plus"] .nk-nl-stop')!.click());
  await wait(200);
  // Choose House (org-2), then rename it while the list stays open.
  await act(() => void host.querySelectorAll<HTMLElement>('.nk-na__group')[1]!.click());
  expect([...host.querySelectorAll<HTMLElement>('.nk-na__row .nk-na__name')].map((el) => el.textContent)).toEqual(['Kitchen']);
  await renderGroups([
    { id: 'org-1', name: 'Garden', projects: PROJECTS },
    { id: 'org-2', name: 'Home', projects: [{ id: 'kitchen', name: 'Kitchen' }] },
  ]);
  expect([...host.querySelectorAll<HTMLElement>('.nk-na__group')].map((el) => [el.textContent, el.getAttribute('aria-pressed')])).toEqual([
    ['Garden', 'false'],
    ['Home', 'true'],
  ]);
  expect([...host.querySelectorAll<HTMLElement>('.nk-na__row .nk-na__name')].map((el) => el.textContent)).toEqual(['Kitchen']);

  // Two organizations with the same name remain distinct by id.
  await renderGroups([
    { id: 'org-1', name: 'Shared', projects: PROJECTS },
    { id: 'org-2', name: 'Shared', projects: [{ id: 'kitchen', name: 'Kitchen' }] },
  ]);
  expect([...host.querySelectorAll<HTMLElement>('.nk-na__group')].map((el) => el.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
  expect([...host.querySelectorAll<HTMLElement>('.nk-na__row .nk-na__name')].map((el) => el.textContent)).toEqual(['Kitchen']);
  await act(() => void host.querySelector<HTMLElement>('.nk-na__edit')!.click());
  expect(edited).toEqual(['org-2']);
});
