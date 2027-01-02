// What the page of a project does with the tool that says what it is: the pill has no sign for it, a click on the name of
// the project opens it, and the keyboard finds its way back there. Where everything stands is in pictures/project.browser.ts.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlProjectPage, type NockerlProjectPageProps } from './ProjectPage.js';
import { NavFrameContext, type NavFrame } from '../navFrame.js';
import type { NockerlSession, NockerlTool } from '../sessions.js';

const act = (React as unknown as { act: (run: () => void) => Promise<void> }).act;
let root: Root | undefined;
let host: HTMLElement;
let view = { width: 1280, height: 800 };

const sizes = ['clientWidth', 'clientHeight'] as const;
const real = sizes.map((name) => Object.getOwnPropertyDescriptor(Element.prototype, name) ?? Object.getOwnPropertyDescriptor(HTMLElement.prototype, name));
const observer = globalThis.ResizeObserver;
const { matchMedia } = window;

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

beforeEach(() => {
  view = { width: 1280, height: 800 };
  window.matchMedia = ((q: string) => ({ matches: q.includes('prefers-reduced-motion') ? true : false })) as unknown as typeof matchMedia;
});
afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  window.matchMedia = matchMedia;
});

const SESSIONS: NockerlSession[] = [{ id: 'main', name: 'Main', state: 'works' }];
const TASKS: NockerlTool = { id: 'tasks', label: 'Tasks', icon: <svg />, count: 5 };
const FILES: NockerlTool = { id: 'files', label: 'Files', icon: <svg /> };
const ABOUT: NockerlTool = { id: 'about', label: 'About', icon: <svg />, isAbout: true };

interface Mounted {
  host: HTMLElement;
  heard: (string | undefined)[];
  render: (next?: Partial<MountedProps>) => Promise<void>;
}
interface MountedProps {
  tools: readonly NockerlTool[];
  startTool: string | undefined;
  around: (one: React.ReactElement) => React.ReactElement;
  name: string;
}

async function mount(props: Partial<NockerlProjectPageProps> = {}, around: (one: React.ReactElement) => React.ReactElement = (one) => one): Promise<Mounted> {
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const heard: (string | undefined)[] = [];
  function App({ tools, startTool, around: wrap, name }: MountedProps) {
    const [tool, setTool] = React.useState<string | undefined>(startTool);
    return wrap(
      <NockerlProjectPage
        name={name}
        sessions={SESSIONS}
        open="main"
        onOpen={() => {}}
        toolPage={(id) => <p data-page={id}>{id}</p>}
        {...props}
        tools={tools}
        tool={tool}
        onTool={(id) => {
          heard.push(id);
          setTool(id);
        }}
      >
        {props.children ?? null}
      </NockerlProjectPage>,
    );
  }
  const shown = (next: Partial<MountedProps> = {}): Partial<MountedProps> => ({
    tools: props.tools ?? [TASKS, FILES, ABOUT],
    startTool: props.tool,
    around: around,
    name: 'Greenhouse',
    ...next,
  });
  const render = async (next: Partial<MountedProps> = {}): Promise<void> => {
    const all = shown(next) as MountedProps;
    await act(() => root!.render(<App key={all.startTool ?? 'none'} {...all} />));
  };
  await render();
  return { host, heard, render };
}

const pillTools = (host: HTMLElement): string[] => [...host.querySelectorAll<HTMLElement>('.nk-scb__tool:not([inert])')].map((one) => one.dataset['tool']!);
const tabs = (host: HTMLElement): [string | null, string | null][] =>
  [...host.querySelectorAll<HTMLElement>('[role="tab"]')].map((one) => [one.getAttribute('aria-label'), one.getAttribute('aria-selected')]);
const nameButton = (host: HTMLElement): HTMLButtonElement => host.querySelector<HTMLButtonElement>('.nk-edge--upper button')!;

test('the pill gets all tools but the one that says what the project is, and that word stands in the pane', async () => {
  const { host, render } = await mount();
  expect(pillTools(host)).toEqual(['tasks', 'files']);
  await render({ startTool: 'tasks' });
  expect(tabs(host)).toEqual([
    ['Tasks, 5', 'true'],
    ['Files', 'false'],
    ['About', 'false'],
  ]);
});

test('a click on the name opens it like a sign of a tool, and puts it away when it is open already', async () => {
  const { host, heard, render } = await mount();
  await act(() => void nameButton(host).click());
  expect(heard).toEqual(['about']);
  expect(tabs(host)).toEqual([
    ['Tasks, 5', 'false'],
    ['Files', 'false'],
    ['About', 'true'],
  ]);
  expect(host.querySelector('[data-page="about"]') !== null).toBe(true);
  await act(() => void nameButton(host).click());
  expect(heard).toEqual(['about', undefined]);
  expect(host.querySelector('.nk-pp__pane') === null).toBe(true);
  // The app can open it, and a click on the name closes it again.
  await render({ startTool: 'about' });
  await act(() => void nameButton(host).click());
  expect(heard).toEqual(['about', undefined, undefined]);
});

test('on a phone the same word stands in the sheet', async () => {
  view = { width: 443, height: 970 };
  const { host, heard } = await mount();
  expect(pillTools(host)).toEqual(['tasks', 'files']);
  await act(() => void nameButton(host).click());
  expect(heard).toEqual(['about']);
  expect(tabs(host)).toEqual([
    ['Tasks, 5', 'false'],
    ['Files', 'false'],
    ['About', 'true'],
  ]);
  expect(pillTools(host)).toEqual(['tasks', 'files']);
});

test('without such a tool, a click on the name brings the names of the line', async () => {
  const taps: string[] = [];
  const frame = (hasNames: boolean): NavFrame => ({ width: 1280, isAcross: false, hasNames, toggleNames: () => void taps.push('names'), setAbout: () => () => {} });
  const withFrame = (hasNames: boolean) => (one: React.ReactElement) => <NavFrameContext value={frame(hasNames)}>{one}</NavFrameContext>;
  const first = await mount({ tools: [TASKS, FILES] }, withFrame(false));
  await act(() => void nameButton(first.host).click());
  expect([taps, first.heard]).toEqual([['names'], []]);
  await act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  taps.splice(0);
  const second = await mount({ tools: [TASKS, FILES, ABOUT] }, withFrame(false));
  await act(() => void nameButton(second.host).click());
  expect([taps, second.heard]).toEqual([[], ['about']]);
});

test('when the pane closes, the keyboard goes back to the name at the pill, or to the open row beside the page', async () => {
  const { host } = await mount({ tool: 'about' });
  const tab = host.querySelector<HTMLElement>('.nk-pp__pane [role="tab"][tabindex="0"]')!;
  await act(() => tab.focus());
  expect(document.activeElement === tab).toBe(true);
  const close = host.querySelector<HTMLButtonElement>('.nk-pp__pane button[aria-label="Close"]')!;
  await act(() => void close.click());
  expect(document.activeElement === nameButton(host)).toBe(true);
  await act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  const focused: string[] = [];
  const frame: NavFrame = { width: 1440, isAcross: false, hasNames: true, toggleNames: () => {}, setAbout: () => () => {}, focusOpen: () => void focused.push('open') };
  const wide = await mount({ tool: 'about' }, (one) => <NavFrameContext value={frame}>{one}</NavFrameContext>);
  const wideTab = wide.host.querySelector<HTMLElement>('.nk-pp__pane [role="tab"][tabindex="0"]')!;
  await act(() => wideTab.focus());
  await act(() => void wide.host.querySelector<HTMLButtonElement>('.nk-pp__pane button[aria-label="Close"]')!.click());
  expect(focused).toEqual(['open']);
});

test('in a narrow window, defaultToolSheet opens an initial tool in the sheet right away without changing default or resize behavior', async () => {
  view = { width: 443, height: 970 };
  // Without defaultToolSheet, an initial tool stays closed in a narrow window.
  const without = await mount({ tool: 'tasks' });
  expect(without.host.querySelector('[data-page="tasks"]') === null).toBe(true);
  await act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();

  // With defaultToolSheet, an initial tool opens in the sheet right away and can be dismissed.
  const opened = await mount({ tool: 'tasks', defaultToolSheet: true });
  expect(opened.host.querySelector('[data-page="tasks"]') !== null).toBe(true);
  expect(tabs(opened.host)).toEqual([
    ['Tasks, 5', 'true'],
    ['Files', 'false'],
    ['About', 'false'],
  ]);
  await act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();

  // In a wide window, defaultToolSheet still opens the pane and narrowing does not open the sheet.
  const withWidth = (width: number) => (one: React.ReactElement) => (
    <NavFrameContext value={{ width, isAcross: width < 600, hasNames: false, toggleNames: () => {}, setAbout: () => () => {} }}>
      {one}
    </NavFrameContext>
  );
  const wide = await mount({ tool: 'tasks', defaultToolSheet: true }, withWidth(1280));
  expect(wide.host.querySelector('.nk-pp__pane [data-page="tasks"]') !== null).toBe(true);
  expect(wide.host.querySelector('[role="dialog"]') === null).toBe(true);
  await wide.render({ startTool: 'tasks', around: withWidth(800) });
  expect(wide.host.querySelector('.nk-pp__pane') === null).toBe(true);
  expect(wide.host.querySelector('[data-page="tasks"]') === null).toBe(true);
});
