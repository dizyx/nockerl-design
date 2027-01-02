// NockerlSessionChipsBar with a panel: identical HTML without panel, x button with and without onAdd, runsOn hidden while open, inert while closing, Escape and layers, keyboard focus handoff.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { lift } from '../layers.js';
import { NockerlButton } from '../primitives/Button.js';
import type { NockerlSession } from '../sessions.js';
import { NockerlSessionChipsBar, type NockerlSessionChipsBarProps } from './SessionChipsBar.js';
import { NockerlSessionPanel } from './SessionPanel.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
let root: Root | undefined;

let waiting: FrameRequestCallback[] = [];
let now = 0;
const { requestAnimationFrame: request, cancelAnimationFrame: cancel, matchMedia } = window;
const pass = (ms: number): void => {
  for (let left = ms; left > 0; left -= 16) {
    act(() => {
      now += 16;
      for (const run of waiting.splice(0)) run(now);
    });
  }
};
const lessMotion = (wanted: boolean): void =>
  void (window.matchMedia = ((q: string) => ({ matches: q.includes('prefers-reduced-motion') ? wanted : false })) as unknown as typeof matchMedia);

beforeEach(() => {
  waiting = [];
  now = 0;
  globalThis.requestAnimationFrame = (run) => waiting.push(run);
  globalThis.cancelAnimationFrame = () => void (waiting = []);
  lessMotion(true);
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  Object.assign(globalThis, { requestAnimationFrame: request, cancelAnimationFrame: cancel });
  window.matchMedia = matchMedia;
});

const SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34, runsOn: { model: 'Large 2.1', account: 'Personal 2' } },
  { id: 'pm', name: 'PM', state: 'new', context: 0.22 },
  { id: 'b1', name: 'Builder 1', state: 'rests', context: 0.5 },
];

const TOOLS = [
  { id: 'tasks', label: 'Tasks', icon: <svg />, count: 5 },
  { id: 'files', label: 'Files', icon: <svg /> },
];

function mount(initial: NockerlSessionChipsBarProps) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (props: NockerlSessionChipsBarProps): void => act(() => root!.render(<NockerlSessionChipsBar {...props} />));
  render(initial);
  return { host, render };
}

const press = (target: EventTarget, key: string): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  act(() => void target.dispatchEvent(event));
  return event;
};

test('without panel the rendered HTML has none of the panel elements, classes or attributes', () => {
  const html = renderToStaticMarkup(
    <NockerlSessionChipsBar sessions={SESSIONS} open="main" title="Greenhouse" onAdd={() => {}} tools={TOOLS} />,
  );
  // Strip injected stylesheet tags and inspect only markup
  const markup = html.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
  expect(markup.includes('nk-scb--panel')).toBe(false);
  expect(markup.includes('nk-scb__panel-frame')).toBe(false);
  expect(markup.includes('nk-scb__add--open')).toBe(false);
  expect(markup.includes('nk-scb__add-wrap--hold')).toBe(false);
  expect(markup.includes('nk-scb__line')).toBe(false);
  expect(markup.includes('Large 2.1 · Personal 2')).toBe(true);
  expect(markup.includes('aria-label="New session"')).toBe(true);
});

test('with panel: runsOn is hidden and inert, plus turns into Close calling onPanelClose instead of onAdd, and x exists even without onAdd', () => {
  const heard: string[] = [];
  const { host, render } = mount({
    sessions: SESSIONS,
    open: 'main',
    title: 'Greenhouse',
    onAdd: () => void heard.push('add'),
    onPanelClose: () => void heard.push('close'),
    panelAbout: 'new',
    panel: (
      <NockerlSessionPanel isNew title="Builder 2" onTitleChange={() => {}}>
        <p>New body</p>
      </NockerlSessionPanel>
    ),
  });

  // Lower runsOn label stays on the edge for fading, hidden and unreachable (inert) while panel is open
  const rootEl = host.querySelector<HTMLElement>('.nk-scb')!;
  const lower = host.querySelector<HTMLElement>('.nk-edge--lower')!;
  expect(rootEl.hasAttribute('data-runs-gone')).toBe(true);
  expect(rootEl.style.getPropertyValue('--nk-scb-runs-op')).toBe('0.000');
  expect(lower.inert).toBe(true);
  // Upper project title remains
  expect(host.querySelector('.nk-edge--upper')?.textContent).toBe('Greenhouse');
  // Plus is now Close and calls onPanelClose
  const closeBtn = host.querySelector<HTMLButtonElement>('.nk-scb__add--open')!;
  expect(closeBtn.getAttribute('aria-label')).toBe('Close');
  act(() => closeBtn.click());
  expect(heard).toEqual(['close']);

  // Without onAdd, x is STILL present while panel is open
  render({
    sessions: SESSIONS,
    open: 'main',
    onPanelClose: () => void heard.push('close2'),
    panelAbout: 'pm',
    panel: <NockerlSessionPanel title="PM"><p>Info</p></NockerlSessionPanel>,
  });
  const closeWithoutAdd = host.querySelector<HTMLButtonElement>('.nk-scb__add--open')!;
  expect(closeWithoutAdd.getAttribute('aria-label')).toBe('Close');
  act(() => closeWithoutAdd.click());
  expect(heard).toEqual(['close', 'close2']);

  // Once closed without onAdd, the x is gone and runsOn returns reachable
  render({ sessions: SESSIONS, open: 'main' });
  expect(host.querySelectorAll('.nk-scb__add').length).toBe(0);
  expect(host.querySelectorAll('.nk-scb__panel-frame').length).toBe(0);
  expect(host.querySelector('.nk-edge--lower')?.textContent).toBe('Large 2.1 · Personal 2');
  expect(host.querySelector<HTMLElement>('.nk-scb')!.hasAttribute('data-runs-gone')).toBe(false);
  expect(host.querySelector<HTMLElement>('.nk-edge--lower')!.inert).toBe(false);
});

test('while closing with motion, the last panel content stays visible and inert until settled', () => {
  lessMotion(false);
  const { host, render } = mount({
    sessions: SESSIONS,
    open: 'main',
    onAdd: () => {},
    onPanelClose: () => {},
    panelAbout: 'pm',
    panel: <NockerlSessionPanel title="PM"><p data-kept="yes">Kept content</p></NockerlSessionPanel>,
  });

  expect(host.querySelector('.nk-scb__panel-content')!.hasAttribute('inert')).toBe(false);
  expect(host.querySelector('[data-kept="yes"]')?.textContent).toBe('Kept content');

  // Remove panel -> starts closing animation; content stays in DOM and becomes inert
  render({ sessions: SESSIONS, open: 'main', onAdd: () => {}, onPanelClose: () => {} });
  expect(host.querySelector('[data-kept="yes"]')?.textContent).toBe('Kept content');
  expect(host.querySelector('.nk-scb__panel-content')!.hasAttribute('inert')).toBe(true);
  expect(waiting.length).toBeGreaterThan(0);

  // Settle close animation -> panel frame unmounts cleanly
  pass(1500);
  expect(host.querySelectorAll('.nk-scb__panel-frame').length).toBe(0);
  expect(host.querySelectorAll('.nk-scb--panel').length).toBe(0);
  expect(waiting.length).toBe(0);
});

test('Escape closes from inside the pill or nowhere, respects open layers, and lets rename Escape go first', () => {
  let closed = 0;
  const { host } = mount({
    sessions: SESSIONS,
    open: 'main',
    onAdd: () => {},
    onPanelClose: () => {
      closed += 1;
    },
    panelAbout: 'pm',
    panel: (
      <NockerlSessionPanel title="PM" onTitleChange={() => {}}>
        <NockerlButton text="Inside" />
      </NockerlSessionPanel>
    ),
  });

  // 1. Escape while renaming reverts rename and keeps panel open
  act(() => host.querySelector<HTMLButtonElement>('.nk-spn__pencil')!.click());
  const renameInput = host.querySelector<HTMLInputElement>('.nk-spn__input')!;
  press(renameInput, 'Escape');
  expect([closed, host.querySelectorAll('.nk-spn__input').length]).toEqual([0, 0]);

  // 2. Escape when a layer (menu/dialog) is above closes the layer first, not the panel
  let layerClosed = 0;
  const layerEl = document.body.appendChild(document.createElement('div'));
  const dropLayer = lift({
    element: layerEl,
    isDialog: false,
    close: () => {
      layerClosed += 1;
    },
  });
  press(document.body, 'Escape');
  expect([layerClosed, closed]).toEqual([1, 0]);
  dropLayer();

  // 3. Escape from an element outside the pill does not close the panel
  const outside = document.body.appendChild(document.createElement('input'));
  outside.focus();
  press(outside, 'Escape');
  expect(closed).toBe(0);

  // 4. Escape from inside the panel closes it
  const insideBtn = host.querySelector<HTMLButtonElement>('.nk-spn .nk-btn')!;
  insideBtn.focus();
  press(insideBtn, 'Escape');
  expect(closed).toBe(1);

  // 5. Escape when focus is nowhere (body) closes it
  insideBtn.blur();
  press(document.body, 'Escape');
  expect(closed).toBe(2);
});

test('keyboard open puts focus in new session name or existing section, and closing returns focus to opener', () => {
  const { host, render } = mount({
    sessions: SESSIONS,
    open: 'main',
    onAdd: () => {},
  });

  // Focus the plus button and open a new session panel
  const addBtn = host.querySelector<HTMLButtonElement>('button[aria-label="New session"]')!;
  addBtn.focus();
  render({
    sessions: SESSIONS,
    open: 'main',
    onAdd: () => {},
    panelAbout: 'new',
    panel: (
      <NockerlSessionPanel isNew title="Builder 2" onTitleChange={() => {}}>
        <p>New</p>
      </NockerlSessionPanel>
    ),
  });
  const input = host.querySelector<HTMLInputElement>('.nk-spn__input')!;
  expect(document.activeElement === input).toBe(true);

  // Close -> focus returns to add button, and it stays the exact same button instance
  render({ sessions: SESSIONS, open: 'main', onAdd: () => {} });
  expect(document.activeElement === addBtn).toBe(true);

  // Focus PM chip and open existing session panel
  const pmChip = host.querySelector<HTMLButtonElement>('button[aria-label^="PM"]')!;
  pmChip.focus();
  render({
    sessions: SESSIONS,
    open: 'main',
    onAdd: () => {},
    panelAbout: 'pm',
    panel: (
      <NockerlSessionPanel title="PM">
        <p>Existing</p>
      </NockerlSessionPanel>
    ),
  });
  const section = host.querySelector<HTMLElement>('.nk-spn')!;
  expect(document.activeElement === section).toBe(true);

  // Close -> focus returns to PM chip
  render({ sessions: SESSIONS, open: 'main', onAdd: () => {} });
  expect(document.activeElement === pmChip).toBe(true);
});

test('the row goes to the session of the panel once, and then stays where somebody has scrolled it', () => {
  const same = { sessions: SESSIONS, open: 'main', onPanelClose: () => {} };
  const { host, render } = mount({ ...same, panel: <p>R</p>, panelAbout: 'b1' });
  let went = 0;
  host.querySelector<HTMLElement>('.nk-scb__scroll')!.scrollTo = () => void went++;
  // Each letter that somebody types in the panel gives the pill a new one.
  for (const letters of ['Ra', 'Rai', 'Rain']) render({ ...same, panel: <p>{letters}</p>, panelAbout: 'b1' });
  expect(went).toBe(0);
  render({ ...same, panel: <p>Rain</p>, panelAbout: 'pm' });
  expect(went).toBe(1);
});

test('the pill keeps the width and the corners that an app gives it, before, with and after a panel', () => {
  const same = { sessions: SESSIONS, open: 'main', onPanelClose: () => {}, style: { width: 300, borderRadius: 4 } };
  for (const less of [true, false]) {
    lessMotion(less);
    const { host, render } = mount(same);
    const pill = host.querySelector<HTMLElement>('.nk-scb')!;
    const its = (): string => `${pill.style.width} ${pill.style.borderRadius}`;
    expect(its()).toBe('300px 4px');
    render({ ...same, panel: <p>Rain</p>, panelAbout: 'pm' });
    if (!less) expect(its()).not.toBe('300px 4px');
    pass(2000);
    expect(its()).toBe('300px 4px');
    render(same);
    pass(2000);
    expect(its()).toBe('300px 4px');
    act(() => root!.unmount());
  }
});

test('the bar passes each session harness to its chip across all five states and leaves plain sessions untouched', () => {
  const flake = <svg data-logo="flake" viewBox="0 0 16 16"><path d="M8 1v14M1 8h14" /></svg>;
  const harness = { name: 'Large', logo: flake };
  const mixed: NockerlSession[] = [
    { id: 's1', name: 'PM', state: 'works', context: 0.34, harness },
    { id: 's2', name: 'Builder 1', state: 'works', context: 0.72, subagents: 2, harness },
    { id: 's3', name: 'Builder 2', state: 'asks', context: 0.12, harness },
    { id: 's4', name: 'Local', state: 'new', context: 0.5, harness },
    { id: 's5', name: 'Review', state: 'rests', context: 0.2, harness },
    { id: 's6', name: 'Night', state: 'failed', context: 0.5, harness },
    { id: 's7', name: 'Plain', state: 'rests', context: 0.2 },
  ];
  const { host } = mount({ sessions: mixed, open: 's1' });
  const chips = [...host.querySelectorAll<HTMLElement>('.nk-cchip')];
  expect(chips.map((c) => c.getAttribute('aria-label'))).toEqual([
    'PM, Large, works, context 34 percent full',
    'Builder 1, Large, works, 2 subagents, context 72 percent full',
    'Builder 2, Large, waits for an answer, context 12 percent full',
    'Local, Large, something new, context 50 percent full',
    'Review, Large, context 20 percent full',
    'Night, Large, failed, context 50 percent full',
    'Plain, context 20 percent full',
  ]);
  expect(chips.map((c) => c.querySelector('.nk-cchip__does')!.classList.contains('nk-cchip__does--harness'))).toEqual([
    true, true, true, true, true, true, false,
  ]);
  expect(chips.map((c) => c.querySelectorAll('[data-logo="flake"]').length)).toEqual([1, 1, 0, 1, 1, 0, 0]);
  expect(chips.map((c) => c.querySelectorAll('.nk-spin').length)).toEqual([1, 1, 0, 0, 0, 0, 0]);
  expect(chips.map((c) => c.querySelectorAll('.nk-cchip__dot--new').length)).toEqual([0, 0, 0, 1, 0, 0, 0]);
  expect(chips.map((c) => c.querySelectorAll('.nk-cchip__dot').length)).toEqual([0, 0, 0, 1, 0, 0, 1]);
  expect(chips.map((c) => c.querySelectorAll('.nk-cchip__asks').length)).toEqual([0, 0, 1, 0, 0, 0, 0]);
  expect(chips.map((c) => c.querySelectorAll('.nk-cchip__failed').length)).toEqual([0, 0, 0, 0, 0, 1, 0]);
});
