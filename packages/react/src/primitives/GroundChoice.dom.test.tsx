// Behavior tests for NockerlGroundChoice and the shared NOCKERL_GROUND_LIST.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';
import { resetGroundChip } from '../ground/chip.js';
import { sharedGroundClock } from '../ground/clock.js';
import { NOCKERL_GROUNDS, type NockerlGround } from '../ground/grounds.js';
import { NOCKERL_GROUND_LIST } from '../ground/names.js';
import { NOCKERL_GROUND_CHOICE_STYLES, NockerlGroundChoice } from './GroundChoice.js';

const act = (React as unknown as { act: (cb: () => void) => void }).act;

const mounted: (() => void)[] = [];
function mount(node: ReactNode): { host: HTMLElement; render: (n: ReactNode) => void; unmount: () => void } {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root: Root = createRoot(host);
  const unmount = (): void => {
    act(() => root.unmount());
    host.remove();
  };
  mounted.push(unmount);
  act(() => root.render(node));
  return { host, render: (n) => act(() => root.render(n)), unmount };
}

beforeEach(() => {
  resetGroundChip();
  sharedGroundClock.reset();
});

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount();
  sharedGroundClock.reset();
  resetGroundChip();
});

test('NOCKERL_GROUND_LIST matches NOCKERL_GROUNDS in order with the approved display names', () => {
  expect(NOCKERL_GROUND_LIST.map((g) => g.id)).toEqual([...NOCKERL_GROUNDS]);
  expect(NOCKERL_GROUND_LIST.map((g) => g.name)).toEqual([
    'Plates',
    'Folded paper',
    'Lines',
    'Mountains',
    'Terraces',
    'Twist',
    'Needles',
    'Ribbons',
  ]);
});

test('renders a radio group of eight strips with default and custom labels, roving tabindex, and click selection', () => {
  const picked: NockerlGround[] = [];
  const m = mount(<NockerlGroundChoice value="plates" onChange={(next) => picked.push(next)} />);

  const group = m.host.querySelector('[role="radiogroup"]');
  expect(group?.getAttribute('aria-label')).toBe('Background');

  const radios = [...m.host.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  expect(radios.length).toBe(8);
  expect(radios.map((r) => r.textContent)).toEqual(NOCKERL_GROUND_LIST.map((g) => g.name));
  expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual([
    'true',
    'false',
    'false',
    'false',
    'false',
    'false',
    'false',
    'false',
  ]);
  expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1, -1, -1, -1, -1, -1]);

  // Every strip renders a canvas for its live half-scale preview.
  expect(m.host.querySelectorAll('canvas.nk-gc__behind').length).toBe(8);

  // Clicking a strip reports its ground id.
  act(() => radios[3]!.click());
  expect(picked).toEqual(['mountains']);

  // Custom label updates aria-label; changing value updates aria-checked and the single Tab stop.
  m.render(<NockerlGroundChoice value="mountains" label="Choose ground" onChange={(next) => picked.push(next)} />);
  expect(group?.getAttribute('aria-label')).toBe('Choose ground');
  expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual([
    'false',
    'false',
    'false',
    'true',
    'false',
    'false',
    'false',
    'false',
  ]);
  expect(radios.map((r) => r.tabIndex)).toEqual([-1, -1, -1, 0, -1, -1, -1, -1]);
});

test('supports all four arrow keys with wrapping, Home, and End while moving focus', () => {
  function Controlled() {
    const [val, setVal] = React.useState<NockerlGround>('plates');
    return <NockerlGroundChoice value={val} onChange={setVal} />;
  }

  const m = mount(<Controlled />);
  const radios = () => [...m.host.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  const checkedId = () => NOCKERL_GROUND_LIST[radios().findIndex((r) => r.getAttribute('aria-checked') === 'true')]?.id;
  const focusedName = () => document.activeElement?.textContent ?? null;

  const press = (key: string): void => {
    const active = document.activeElement as HTMLElement;
    act(() => void active.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
  };

  act(() => radios()[0]!.focus());
  expect(focusedName()).toBe('Plates');

  press('ArrowRight');
  expect(checkedId()).toBe('paper');
  expect(focusedName()).toBe('Folded paper');

  press('ArrowDown');
  expect(checkedId()).toBe('lines');
  expect(focusedName()).toBe('Lines');

  press('End');
  expect(checkedId()).toBe('ribbons');
  expect(focusedName()).toBe('Ribbons');

  // Wrapping forward from the last strip returns to the first.
  press('ArrowRight');
  expect(checkedId()).toBe('plates');
  expect(focusedName()).toBe('Plates');

  // Wrapping backward from the first strip goes to the last.
  press('ArrowLeft');
  expect(checkedId()).toBe('ribbons');
  expect(focusedName()).toBe('Ribbons');

  press('ArrowUp');
  expect(checkedId()).toBe('needles');
  expect(focusedName()).toBe('Needles');

  press('Home');
  expect(checkedId()).toBe('plates');
  expect(focusedName()).toBe('Plates');
});

test('falls back to the first strip as tabbable on an unknown value and forwards aria-labelledby', () => {
  const m = mount(
    <NockerlGroundChoice value={'future' as NockerlGround} aria-labelledby="bg-heading" onChange={() => undefined} />,
  );
  const group = m.host.querySelector('[role="radiogroup"]');
  expect(group?.getAttribute('aria-labelledby')).toBe('bg-heading');
  expect(group?.hasAttribute('aria-label')).toBe(false);
  const radios = [...m.host.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1, -1, -1, -1, -1, -1]);
});

test('uses a @container rule and a custom :focus-visible ring that survives clip-path', () => {
  expect(NOCKERL_GROUND_CHOICE_STYLES).toContain('@container nk-gc (width >= 560px)');
  expect(NOCKERL_GROUND_CHOICE_STYLES).toMatch(/\.nk-gc__strip:focus-visible::before\s*\{/);
  expect(NOCKERL_GROUND_CHOICE_STYLES).not.toContain('@media (min-width');
});
