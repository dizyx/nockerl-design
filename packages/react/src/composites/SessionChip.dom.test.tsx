// The sessions above a chat: which one is chosen, how full each is, and the button for a new one.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlContextChip, NockerlSessionChip, contextLineColor, type NockerlSessionChipDot, type NockerlSessionChipProps } from './SessionChip.js';
import { NockerlSessionChipsBar } from './SessionChipsBar.js';
import { NavFrameContext } from '../navFrame.js';
import { CLOSED_PILL_MAX, EDGE_SHOULDER, pillWidthForEdge } from '../sessionPanelSizes.js';
import type { NockerlHarness, NockerlSession } from '../sessions.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function draw(element: React.ReactElement): Promise<HTMLElement> {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(element));
  return host.firstElementChild as HTMLElement;
}
const chip = (props: Partial<NockerlSessionChipProps> = {}): React.ReactElement => (
  <NockerlSessionChip name="design" active={false} dot="idle" ratio={null} engineGlyph={<svg />} mark={<i>✓</i>} onSelect={() => undefined} {...props} />
);

test('a click chooses a session, and a screen reader hears which one it is', async () => {
  let clicks = 0;
  const off = await draw(chip({ onSelect: () => (clicks += 1) }));
  await act(() => off.click());
  expect([clicks, off.getAttribute('aria-pressed'), off.getAttribute('aria-label')]).toEqual([1, 'false', 'design']);
  const on = await draw(chip({ active: true }));
  expect([on.getAttribute('aria-pressed'), on.getAttribute('aria-label')]).toEqual(['true', 'design']);
  expect((await draw(chip({ ariaLabel: 'Design, waits for you' }))).getAttribute('aria-label')).toBe('Design, waits for you');
});

test('what it does has a sign, and a screen reader hears it with everything else that one sees', async () => {
  const says = async (props: Partial<NockerlSessionChipProps>): Promise<string> => (await draw(chip(props))).getAttribute('aria-label')!;
  expect(await says({ dot: 'attention', ratio: 0.344 })).toBe('design, waits for an answer, context 34 percent full');
  expect(await says({ dot: 'streaming', subagents: 1 })).toBe('design, works, 1 subagent');
  expect(await says({ dot: 'failed', subagents: 2, ratio: 1.2 })).toBe('design, failed, 2 subagents, context 100 percent full');
  expect([await says({ dot: 'unread' }), await says({ dot: 'active' })]).toEqual(['design, something new', 'design']);
  const working = await draw(chip({ dot: 'streaming' }));
  expect([working.querySelectorAll('.nk-spin').length, working.querySelector('.nk-cchip__does')!.getAttribute('aria-hidden')]).toEqual([1, 'true']);
});

test('as a link it says which page is open, and leaves a click for a new tab to the browser', async () => {
  let opened = 0;
  const link = await draw(chip({ href: '#design', active: true, onSelect: () => (opened += 1) }));
  expect([link.tagName, link.getAttribute('aria-current'), link.getAttribute('aria-pressed')]).toEqual(['A', 'page', null]);
  const click = async (init: MouseEventInit): Promise<boolean> => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    await act(() => void link.dispatchEvent(event));
    return event.defaultPrevented;
  };
  expect([await click({ metaKey: true }), opened]).toEqual([false, 0]);
  expect([await click({}), opened]).toEqual([true, 1]);
});

test('the menu of the browser only makes room when the app has one', async () => {
  let held = 0;
  const menuOf = async (element: HTMLElement): Promise<boolean> => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    await act(() => void element.dispatchEvent(event));
    return event.defaultPrevented;
  };
  expect(await menuOf(await draw(chip()))).toBe(false);
  expect([await menuOf(await draw(chip({ onHold: () => (held += 1) }))), held]).toEqual([true, 1]);
});

test('only the chosen one has its mark', async () => {
  expect((await draw(chip())).querySelectorAll('.nk-cchip__mark').length).toBe(0);
  expect((await draw(chip({ active: true }))).querySelector('.nk-cchip__mark')!.textContent).toBe('✓');
});

test('the line gets yellow and then red the fuller it is', () => {
  expect([0, 0.59, 0.6, 0.84, 0.85, 1].map((ratio) => contextLineColor(ratio).match(/accent|warning|error/)![0])).toEqual(['accent', 'accent', 'warning', 'warning', 'error', 'error']);
});

test('the chip that only shows something is no button', async () => {
  const shown = await draw(<NockerlContextChip name="Large" ratio={0.4} engineGlyph={<svg />} tooltip="80K of 200K" />);
  expect([shown.tagName, shown.title, shown.textContent]).toEqual(['SPAN', '80K of 200K', 'Large']);
});

test('the row has a name, and a button for a new one only when somebody can make one', async () => {
  let added = 0;
  const bar = await draw(<NockerlSessionChipsBar onAdd={() => (added += 1)}>{chip()}</NockerlSessionChipsBar>);
  const buttons = [...bar.querySelectorAll('button')];
  await act(() => buttons[1]!.click());
  expect([bar.getAttribute('role'), bar.getAttribute('aria-label'), buttons[1]!.getAttribute('aria-label'), added]).toEqual(['group', 'Sessions', 'New session', 1]);
  expect((await draw(<NockerlSessionChipsBar>{chip()}</NockerlSessionChipsBar>)).querySelectorAll('button').length).toBe(1);
});

const cloud = <svg className="cloud" />;
const SESSIONS: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34, runsOn: { model: 'Large 2.1', account: 'Personal 2', icon: cloud } },
  { id: 'pm', name: 'PM', state: 'asks', subagents: 2 },
];
const TOOLS = [
  { id: 'tasks', label: 'Tasks', icon: <svg />, count: 5 },
  { id: 'files', label: 'Files', icon: <svg /> },
];
const labels = (bar: HTMLElement): string[] => [...bar.querySelectorAll('button')].map((one) => one.getAttribute('aria-label') ?? one.textContent!);

test('from a list, it has the name of the project, every session, the plus, the tools, and what the open one runs on', async () => {
  const heard: string[] = [];
  const hears = (what: string) => (id?: string) => void heard.push(id ? `${what} ${id}` : what);
  const bar = await draw(
    <NockerlSessionChipsBar sessions={SESSIONS} open="main" onOpen={hears('opens')} title="Greenhouse" onTitle={hears('title')} onAdd={hears('new')} onHold={hears('holds')} tools={TOOLS} tool="files" onTool={hears('tool')} />,
  );
  expect(labels(bar)).toEqual(['Greenhouse', 'Main, works, context 34 percent full', 'PM, waits for an answer, 2 subagents', 'New session', 'Tasks, 5', 'Files', 'Large 2.1 · Personal 2']);
  expect([...bar.querySelectorAll('[aria-pressed="true"]')].map((one) => one.getAttribute('aria-label'))).toEqual(['Main, works, context 34 percent full', 'Files']);
  for (const one of bar.querySelectorAll('button')) await act(() => one.click());
  // What the open one runs on leads to what can be done with it, as a long press on it does.
  expect(heard).toEqual(['title', 'opens main', 'opens pm', 'new', 'tool tasks', 'tool files', 'holds main']);
});

test('what does nothing is no button', async () => {
  const bar = await draw(<NockerlSessionChipsBar sessions={SESSIONS} open="main" title="Greenhouse" />);
  expect([labels(bar).length, bar.querySelector('.nk-edge--upper')!.textContent, bar.querySelector('.nk-edge--lower')!.textContent]).toEqual([2, 'Greenhouse', 'Large 2.1 · Personal 2']);
});

test('beside a line, the name of the project brings all names, and is gone while they stand beside the page', async () => {
  const heard: string[] = [];
  const beside = (hasNames: boolean, onTitle?: () => void): React.ReactElement => (
    <NavFrameContext value={{ width: 1280, isAcross: false, hasNames, toggleNames: () => void heard.push('names') }}>
      <NockerlSessionChipsBar sessions={SESSIONS} open="main" title="Greenhouse" onTitle={onTitle} />
    </NavFrameContext>
  );
  const upper = (bar: HTMLElement): HTMLElement => bar.querySelector<HTMLElement>('.nk-edge--upper')!;
  const isAway = (bar: HTMLElement): boolean => upper(bar).classList.contains('nk-edge--away');
  const bar = await draw(beside(false));
  expect([labels(bar)[0], isAway(bar)]).toEqual(['Greenhouse', false]);
  await act(() => upper(bar).querySelector('button')!.click());
  // What the app says goes first.
  await act(() => root!.render(beside(false, () => void heard.push('app'))));
  await act(() => upper(bar).querySelector('button')!.click());
  await act(() => root!.render(beside(true)));
  expect([heard, isAway(bar)]).toEqual([['names', 'app'], true]);
});

test('the tools go together with the thin line in front of them, and nobody can click on one that goes', async () => {
  const seen = (bar: HTMLElement): number[] => ['.nk-scb__rule', '.nk-scb__tool', '.nk-scb__tool:not([inert])'].map((what) => bar.querySelectorAll(what).length);
  const bar = await draw(<NockerlSessionChipsBar sessions={SESSIONS} open="main" tools={TOOLS} />);
  expect(seen(bar)).toEqual([1, 2, 2]);
  await act(() => root!.render(<NockerlSessionChipsBar sessions={SESSIONS} open="main" />));
  expect(seen(bar)[2]).toBe(0);
});

test('the budget says how much is left only when that is little, and when it begins anew', async () => {
  const says = async (left?: number, until?: string): Promise<[string, string]> => {
    const bar = await draw(<NockerlSessionChipsBar sessions={[{ id: 'main', name: 'Main', runsOn: { model: 'Large 2.1', left, until } }]} open="main" />);
    const label = bar.querySelector<HTMLElement>('.nk-edge__label')!;
    return [label.textContent!, /warning|error/.exec(label.style.getPropertyValue('--nk-edge-tone'))?.[0] ?? ''];
  };
  expect(await says()).toEqual(['Large 2.1', '']);
  expect(await says(0.16)).toEqual(['Large 2.1', '']);
  expect(await says(0.15)).toEqual(['Large 2.1 · 15% left', 'warning']);
  expect(await says(0.001)).toEqual(['Large 2.1 · 1% left', 'warning']);
  expect(await says(0)).toEqual(['Large 2.1 · empty', 'error']);
  expect(await says(0, '7 AM')).toEqual(['Large 2.1 · empty until 7 AM', 'error']);
});

test('without a session that is open, nothing stands in the lower edge', async () => {
  expect((await draw(<NockerlSessionChipsBar sessions={SESSIONS} />)).querySelectorAll('.nk-edge').length).toBe(0);
  expect((await draw(<NockerlSessionChipsBar sessions={[]} onAdd={() => undefined} />)).querySelectorAll('button').length).toBe(1);
});

const LEAF: NockerlHarness = {
  name: 'Large',
  logo: (
    <svg data-logo="leaf" viewBox="0 0 16 16">
      <path d="M2 14 L8 2 L14 8 L2 14 Z" />
    </svg>
  ),
};

test('without a harness, every state keeps the plain 14 box and no logo wrapper', async () => {
  const dots: NockerlSessionChipDot[] = ['streaming', 'idle', 'active', 'unread', 'attention', 'failed'];
  for (const dot of dots) {
    const el = await draw(chip({ dot, engineGlyph: undefined }));
    const does = el.querySelector('.nk-cchip__does')!;
    expect(does.classList.contains('nk-cchip__does--harness'), dot).toBe(false);
    expect(el.querySelectorAll('.nk-cchip__logo').length, dot).toBe(0);
    expect(el.querySelectorAll('.nk-spin').length, dot).toBe(dot === 'streaming' ? 1 : 0);
    expect(el.querySelectorAll('.nk-cchip__dot').length, dot).toBe(dot === 'idle' || dot === 'active' || dot === 'unread' ? 1 : 0);
    expect(el.querySelectorAll('.nk-cchip__dot--new').length, dot).toBe(dot === 'unread' ? 1 : 0);
    expect(el.querySelectorAll('.nk-cchip__asks').length, dot).toBe(dot === 'attention' ? 1 : 0);
    expect(el.querySelectorAll('.nk-cchip__failed').length, dot).toBe(dot === 'failed' ? 1 : 0);
  }
});

test('with a harness, the logo is the sign for works, rests and new, while hand and x replace it', async () => {
  const dots: NockerlSessionChipDot[] = ['streaming', 'idle', 'active', 'unread', 'attention', 'failed'];
  for (const dot of dots) {
    const el = await draw(chip({ dot, harness: LEAF, engineGlyph: undefined }));
    const does = el.querySelector('.nk-cchip__does')!;
    expect(does.classList.contains('nk-cchip__does--harness'), dot).toBe(true);
    expect(does.getAttribute('aria-hidden'), dot).toBe('true');
    const showsLogo = dot === 'streaming' || dot === 'idle' || dot === 'active' || dot === 'unread';
    expect(does.classList.contains('nk-cchip__does--works'), dot).toBe(dot === 'streaming');
    expect(does.classList.contains('nk-cchip__does--new'), dot).toBe(dot === 'unread');
    expect(el.querySelectorAll('.nk-cchip__logo').length, dot).toBe(showsLogo ? 1 : 0);
    expect(el.querySelectorAll('[data-logo="leaf"]').length, dot).toBe(showsLogo ? 1 : 0);
    expect(el.querySelectorAll('.nk-spin').length, dot).toBe(dot === 'streaming' ? 1 : 0);
    expect(el.querySelectorAll('.nk-cchip__dot').length, dot).toBe(dot === 'unread' ? 1 : 0);
    expect(el.querySelectorAll('.nk-cchip__dot--new').length, dot).toBe(dot === 'unread' ? 1 : 0);
    expect(el.querySelectorAll('.nk-cchip__asks').length, dot).toBe(dot === 'attention' ? 1 : 0);
    expect(el.querySelectorAll('.nk-cchip__failed').length, dot).toBe(dot === 'failed' ? 1 : 0);
  }
});

test('a screen reader hears the harness name right after the session name, and the logo says nothing', async () => {
  const says = async (props: Partial<NockerlSessionChipProps>): Promise<string> =>
    (await draw(chip({ name: 'Builder 1', harness: LEAF, engineGlyph: undefined, ...props }))).getAttribute('aria-label')!;
  expect(await says({ dot: 'streaming', subagents: 2, ratio: 0.72 })).toBe('Builder 1, Large, works, 2 subagents, context 72 percent full');
  expect(await says({ dot: 'unread', ratio: 0.5 })).toBe('Builder 1, Large, something new, context 50 percent full');
  expect(await says({ dot: 'attention', ratio: 0.12 })).toBe('Builder 1, Large, waits for an answer, context 12 percent full');
  expect(await says({ dot: 'failed', ratio: 0.5 })).toBe('Builder 1, Large, failed, context 50 percent full');
  expect(await says({ dot: 'idle', ratio: 0.2 })).toBe('Builder 1, Large, context 20 percent full');
  expect(await says({ dot: 'active', ratio: null })).toBe('Builder 1, Large');
  expect(await says({ dot: 'streaming', harness: { name: '   ', logo: LEAF.logo }, ratio: null })).toBe('Builder 1, works');
});

test('the closed pill widens to label plus 35 on each side, keeps wide pills as they are, and never exceeds its room', () => {
  expect(EDGE_SHOULDER).toBe(35);
  expect(pillWidthForEdge(130, 200, CLOSED_PILL_MAX)).toBe(270);
  expect(pillWidthForEdge(260, 120, CLOSED_PILL_MAX)).toBe(260);
  expect(pillWidthForEdge(130, 380, 400)).toBe(400);
  expect(pillWidthForEdge(130, 0, CLOSED_PILL_MAX)).toBe(130);
  expect(pillWidthForEdge(130, 650, CLOSED_PILL_MAX)).toBe(CLOSED_PILL_MAX);
  expect(pillWidthForEdge(130, 200, 250)).toBe(250);
});
