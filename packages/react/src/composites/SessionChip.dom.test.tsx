// The sessions above a chat: which one is chosen, how full each is, and the button for a new one.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlContextChip, NockerlSessionChip, contextLineColor, type NockerlSessionChipProps } from './SessionChip.js';
import { NockerlSessionChipsBar } from './SessionChipsBar.js';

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
  expect([clicks, off.getAttribute('aria-pressed'), off.getAttribute('aria-label')]).toEqual([1, 'false', 'design session']);
  const on = await draw(chip({ active: true }));
  expect([on.getAttribute('aria-pressed'), on.getAttribute('aria-label')]).toEqual(['true', 'design session, selected']);
  expect((await draw(chip({ ariaLabel: 'Design, waits for you' }))).getAttribute('aria-label')).toBe('Design, waits for you');
});

test('only the chosen one has its sign', async () => {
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
