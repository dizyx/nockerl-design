// What a screen reader gets of the filter of a page, and what an app hears. Where it stands and how it moves is in `pictures/filter-pill.browser.ts`.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import type { NockerlFilterValue } from '../filter.js';
import { NockerlFilterPill, type NockerlFilterPillProps } from './FilterPill.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
let heard: unknown[] = [];
afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  heard = [];
});

const icon = <svg />;
const WHAT = {
  says: 'widgets',
  kinds: [
    { id: 'code', label: 'Code', icon },
    { id: 'web', label: 'Web', icon, isEmpty: true },
  ],
  groups: [{ id: 'garden', label: 'Garden' }],
  projects: [
    { id: 'shop', name: 'Garden Shop', short: 'Shop', group: 'garden' },
    { id: 'pond', name: 'Garden Pond', short: 'Pond', group: 'garden', works: true },
  ],
};
function App({ value: first = {}, ...props }: Partial<NockerlFilterPillProps>) {
  const [value, setValue] = useState<NockerlFilterValue>(first);
  const change = (next: NockerlFilterValue): void => {
    heard.push(next);
    setValue(next);
  };
  return <NockerlFilterPill count={3} {...WHAT} value={value} onChange={change} onExpandedChange={(is) => heard.push(is ? 'opens' : 'closes')} {...props} />;
}
async function draw(props: Partial<NockerlFilterPillProps> = {}): Promise<void> {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  // An asynchronous act lets the effects finish inside it, and with them what the page reports a moment later.
  await act(async () => void root!.render(<App {...props} />));
}
const one = (css: string): HTMLElement => document.querySelector<HTMLElement>(css)!;
const pill = (): HTMLElement => one('.nk-fp__press');
const pick = (name: string): HTMLElement => one(`[data-pick="${name}"]`);
const click = (element: Element, more: MouseEventInit = {}): Promise<void> => act(() => void element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...more })));
const key = (name: string): Promise<void> => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })));
const said = (element: Element, ...names: string[]): (string | null)[] => names.map((name) => element.getAttribute(name));

test('a server sends the pill with what is chosen, and the card comes with the browser', () => {
  const html = renderToString(<App value={{ kind: 'code', projects: ['shop'] }} />);
  expect(html).toContain('aria-label="Filter, 3 widgets, Code, Shop"');
  expect(html).not.toContain('role="radiogroup"');
});

test('the strip that fades the cards towards the pill is the first thing in its stage, and a screen reader and a finger never meet it', async () => {
  await draw();
  const strip = one('.nk-fp__stage').firstElementChild as HTMLElement;
  expect([strip.tagName, strip.className, strip.getAttribute('aria-hidden'), strip.querySelector('canvas')!.getAttribute('aria-hidden')]).toEqual(['DIV', 'nk-fp__fade', 'true', 'true']);
});

test('without a canvas that can draw there is no strip at all', async () => {
  await draw();
  expect(one('.nk-fp__fade').style.display).toBe('none');
});

test('the letters of a project come from the same rules as on the line, and the oldest one chooses first', async () => {
  const projects = [
    { id: 'shop', name: 'Shop', since: 2 },
    { id: 'shed', name: 'Shed', since: 1 },
    { id: 'pond', name: 'Pond', letters: 'Wa' },
  ];
  await draw({ groups: [], projects, value: {}, defaultExpanded: true });
  const signs = projects.map(({ id }) => pick(`project:${id}`).querySelector('.nk-fg')!.textContent);
  expect(signs).toEqual(['So', 'Sh', 'Wa']);
});

test('for a screen reader the pill is one button, a kind and a group are one of many, and a project is a switch', async () => {
  await draw({ value: { kind: 'code', projects: ['shop'] } });
  expect(said(pill(), 'aria-label', 'aria-expanded')).toEqual(['Filter, 3 widgets, Code, Shop', 'false']);
  const card = document.getElementById(pill().getAttribute('aria-controls')!)!;
  expect([...said(card, 'role', 'aria-label'), card.hasAttribute('inert')]).toEqual(['group', 'Filter', true]);
  expect([...card.querySelectorAll('[role="radiogroup"]')].map((row) => row.getAttribute('aria-label'))).toEqual(['Organizations', 'Kinds']);
  expect(said(pick('kind:code'), 'role', 'aria-checked')).toEqual(['radio', 'true']);
  expect(said(pick('kind:web'), 'aria-checked', 'aria-label')).toEqual(['false', 'Web, nothing there']);
  expect(said(pick('project:shop'), 'aria-pressed', 'aria-label')).toEqual(['true', 'Garden Shop']);
  expect(said(pick('project:pond'), 'aria-pressed', 'aria-label')).toEqual(['false', 'Garden Pond, works']);
});

test('a click opens it and chooses, and it stays open', async () => {
  await draw();
  await click(pill());
  expect(heard.splice(0)).toEqual(['opens']);
  await click(pick('kind:code'));
  await click(pick('project:shop'));
  await click(pick('project:pond'), { shiftKey: true });
  await click(pick('project:shop'));
  expect(heard.splice(0)).toEqual([{ kind: 'code' }, { kind: 'code', projects: ['shop'] }, { kind: 'code', projects: ['shop', 'pond'] }, { kind: 'code', projects: ['pond'] }]);
  expect(pill().getAttribute('aria-expanded')).toBe('true');
  await click(one('.nk-fp__clear'));
  // The x is gone, so the pill has the focus.
  expect([heard.splice(0), document.querySelector('.nk-fp__clear') === null, document.activeElement === pill()]).toEqual([[{}], true, true]);
});

test('the app can decide itself whether it is open', async () => {
  await draw({ expanded: false });
  await click(pill());
  expect([heard, pill().getAttribute('aria-expanded')]).toEqual([['opens'], 'false']);
});

test('opening puts the focus on what is chosen, and Escape puts it back on the pill', async () => {
  await draw({ value: { projects: ['pond'] } });
  await act(() => pill().focus());
  await click(pill());
  expect((document.activeElement as HTMLElement).dataset['pick']).toBe('project:pond');
  await key('Escape');
  expect([heard, document.activeElement === pill()]).toEqual([['opens', 'closes'], true]);
});

test('without kinds, groups and projects it is still a number', async () => {
  await draw({ kinds: undefined, groups: undefined, projects: undefined, count: 0 });
  expect(pill().getAttribute('aria-label')).toBe('Filter, 0 widgets');
  await click(pill());
  await key('a');
  expect([heard, document.querySelectorAll('[data-pick]').length]).toEqual([['opens'], 0]);
});

test('for somebody who wants less motion the page is there at once, and a second choice changes it again', async () => {
  const asks = window.matchMedia;
  window.matchMedia = (query) => ({ ...asks.call(window, query), matches: query.includes('prefers-reduced-motion: reduce') }) as MediaQueryList;
  try {
    await draw({ defaultExpanded: true });
    await click(pick('kind:code'));
    await click(pick('group:garden'));
    await click(pick('project:shop'));
    expect(heard).toEqual([{ kind: 'code' }, { kind: 'code', group: 'garden' }, { kind: 'code', projects: ['shop'] }]);
    expect(said(pill(), 'aria-label')).toEqual(['Filter, 3 widgets, Code, Shop']);
  } finally {
    window.matchMedia = asks;
  }
});
