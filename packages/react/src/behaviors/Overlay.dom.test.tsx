// What a server sends of a dialog, and what a dialog in a stage leaves alone. The rest is in pictures/above-dialog.browser.ts.
import { afterEach, expect, spyOn, test } from 'bun:test';
import * as React from 'react';
import { StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { NockerlBottomSheet } from '../composites/BottomSheet.js';
import { NockerlDialog } from '../composites/Dialog.js';
import { NockerlDrawer } from '../composites/Drawer.js';
import { NockerlButton } from '../primitives/Button.js';

const act = (React as unknown as { act: (run: () => void | Promise<void>) => Promise<void> }).act;
const nothing = (): void => {};
let root: Root | undefined;
let host: HTMLElement;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});

const wait = (ms: number): Promise<void> => act(() => new Promise((done) => setTimeout(done, ms)));
const find = (selector: string): HTMLElement | null => document.querySelector<HTMLElement>(selector);
const asleep = (): string[] => [...document.querySelectorAll('[inert]')].map((one) => one.id || one.className);
async function show(page: ReactNode): Promise<void> {
  if (!host?.isConnected) {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  }
  await act(() => root!.render(page));
  await wait(40);
}

type Part = { open: boolean; stage?: HTMLElement | null | undefined; onDismiss?: (() => void) | undefined };
const PARTS: [string, (props: Part) => ReactNode][] = [
  ['dialog', ({ onDismiss = nothing, ...rest }) => <NockerlDialog title="Sure?" onDismiss={onDismiss} onConfirm={nothing} {...rest}>Words</NockerlDialog>],
  ['drawer', ({ onDismiss = nothing, ...rest }) => <NockerlDrawer title="Files" onDismiss={onDismiss} {...rest}>Words</NockerlDrawer>],
  ['sheet', ({ onDismiss = nothing, ...rest }) => <NockerlBottomSheet title="Settings" onDismiss={onDismiss} {...rest}>Words</NockerlBottomSheet>],
];

test.each(PARTS)('a server sends nothing of a closed %s, and React takes over an open one without a word', async (_name, part) => {
  expect(renderToString(part({ open: false }))).toBe('');
  expect(renderToString(part({ open: true, stage: null }))).toBe('');

  const page = <StrictMode><div>{part({ open: true })}</div></StrictMode>;
  const html = renderToString(page);
  // A browser hides a popover until somebody shows it, so nothing is seen before the page is awake.
  expect(html).toContain('popover="manual"');
  host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  const complaints = spyOn(console, 'error').mockImplementation(nothing);
  await act(() => void (root = hydrateRoot(host, page)));
  await wait(40);
  expect([complaints.mock.calls, find('[role=dialog]')!.dataset['shown']]).toEqual([[], 'true']);
  complaints.mockRestore();
});

test.each(PARTS)('in a stage, a %s stays in it, and the page beside it stays awake', async (_name, part) => {
  const stage = document.createElement('div');
  document.body.append(stage);
  await show(<section><NockerlButton id="opener" text="Open" />{part({ open: false, stage })}</section>);
  find('#opener')!.focus();
  await show(<section><NockerlButton id="opener" text="Open" />{part({ open: true, stage })}</section>);
  expect([!!find('[role=dialog]'), !!find('.nk-above'), asleep(), document.body.style.overflow]).toEqual([true, false, [], '']);
});

test.each(PARTS)('a %s that is open from its first moment on takes the focus, unless the page has just begun with it or it stands in a stage', async (_name, part) => {
  const before = Object.getOwnPropertyDescriptor(navigator, 'userActivation');
  const stage = document.createElement('div');
  const taken: [string, boolean][] = [];
  for (const [when, hasBeenActive, where] of [['somebody has clicked', true, {}], ['the page has just begun', false, {}], ['in a stage', true, { stage }]] as const) {
    Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { hasBeenActive } });
    await show(<section><NockerlButton id="opener" text="Open" /></section>);
    document.body.append(stage);
    find('#opener')!.focus();
    await show(<section><NockerlButton id="opener" text="Open" />{part({ open: true, ...where })}</section>);
    taken.push([when, !!document.activeElement!.closest('[role=dialog]')]);
  }
  if (before) Object.defineProperty(navigator, 'userActivation', before);
  else Reflect.deleteProperty(navigator, 'userActivation');
  expect(taken).toEqual([['somebody has clicked', true], ['the page has just begun', false], ['in a stage', false]]);
});

test('the focus stays where the app puts it while it closes, also in a stage', async () => {
  for (const stage of [document.body, undefined]) {
    const page = (open: boolean): ReactNode => (
      <section>
        <NockerlButton id="opener" text="Open" />
        <NockerlButton id="other" text="Other" />
        {PARTS[0]![1]({ open, ...(stage && { stage }), onDismiss: () => { find('#other')!.focus(); root!.render(page(false)); } })}
      </section>
    );
    await show(page(false));
    find('#opener')!.focus();
    await show(page(true));
    expect(document.activeElement!.closest('[role=dialog]') === null).toBe(false);
    await act(() => find('[role=dialog] [aria-label=Close]')!.click());
    await wait(300);
    expect(document.activeElement!.id).toBe('other');
  }
});

test('what the app has put to sleep by itself stays asleep, and a dialog that vanishes wakes the page', async () => {
  const page = (dialog: ReactNode): ReactNode => <main><p id="own" inert>x</p><p id="page">x</p>{dialog}</main>;
  await show(page(PARTS[0]![1]({ open: true })));
  expect(asleep().sort()).toEqual(['own', 'page']);
  // Its page goes away while it is open.
  await show(page(null));
  expect([asleep(), document.body.style.overflow, document.documentElement.style.overflow]).toEqual([['own'], '', '']);
});
