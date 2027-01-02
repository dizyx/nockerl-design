// DOM tests for NockerlPanelRow, cloneForFlight sanitization, and NockerlSession.from flight edge cases.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { cloneChipContent, cloneRowVisual, findRowBox } from '../cloneForFlight.js';
import { PANEL_ROW_ATTR } from '../forkFlight.js';
import { NockerlButton } from '../primitives/Button.js';
import type { NockerlSession } from '../sessions.js';
import { NockerlPanelRow } from './PanelRow.js';
import { NockerlRadioGroup } from './RadioGroup.js';
import { NockerlSessionChipsBar, type NockerlSessionChipsBarProps } from './SessionChipsBar.js';
import { NockerlSessionPanel } from './SessionPanel.js';
import { NockerlTextArea } from './TextArea.js';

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
  lessMotion(false);
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  Object.assign(globalThis, { requestAnimationFrame: request, cancelAnimationFrame: cancel });
  window.matchMedia = matchMedia;
});

const BASE: NockerlSession[] = [
  { id: 'main', name: 'Main', state: 'works', context: 0.34 },
  { id: 'meadow', name: 'Meadow', state: 'new', context: 0.22 },
];

function mount(initial: NockerlSessionChipsBarProps) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (props: NockerlSessionChipsBarProps): void => act(() => root!.render(<NockerlSessionChipsBar {...props} />));
  render(initial);
  return { host, render };
}

test('NockerlPanelRow marks its child with data-nk-panel-row and unwraps to NockerlTextArea well', () => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() =>
    root!.render(
      <NockerlPanelRow id="sun">
        <NockerlTextArea label="First idea" showLabel={false} value="Check the south ridge" onMic={() => {}} />
      </NockerlPanelRow>,
    ),
  );
  const mark = host.querySelector<HTMLElement>(`[${PANEL_ROW_ATTR}="sun"]`)!;
  expect(mark.className).toBe('nk-prow');
  const box = findRowBox(mark);
  expect(box.classList.contains('nk-well')).toBe(true);
});

test('cloneRowVisual copies textarea value and scrollTop, strips id/name/autofocus, and keeps aria/role for styling', () => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() =>
    root!.render(
      <NockerlPanelRow id="sun">
        <NockerlTextArea
          id="row-field-1"
          name="prompt"
          autoFocus
          label="First idea"
          showLabel={false}
          value="Check the soil sensors along the east fence"
          onMic={() => {}}
          accessory={
            <NockerlRadioGroup
              label="Account"
              showLabel={false}
              value="p2"
              options={[{ value: 'p2', label: 'Personal 2' }, { value: 'w', label: 'Alpine Club' }]}
              onChange={() => {}}
            />
          }
          corner={<NockerlButton id="rm-btn" variant="ghost" size="sm" text="Remove" onClick={() => {}} />}
        />
      </NockerlPanelRow>,
    ),
  );
  const mark = host.querySelector<HTMLElement>(`[${PANEL_ROW_ATTR}="sun"]`)!;
  const box = findRowBox(mark);
  const textarea = box.querySelector<HTMLTextAreaElement>('textarea')!;
  const realRadio = box.querySelector<HTMLInputElement>('input[type="radio"]')!;
  textarea.scrollTop = 42;

  const { node: clone, applyScroll } = cloneRowVisual(box, { left: 10, top: 20, width: 320, height: 88 });
  host.appendChild(clone);
  applyScroll();

  const clonedTa = clone.querySelector<HTMLTextAreaElement>('textarea')!;
  expect(clonedTa.value).toBe('Check the soil sensors along the east fence');
  expect(clonedTa.scrollTop).toBe(42);
  // Real radio stays checked because name was stripped before insertion.
  expect(realRadio.checked).toBe(true);
  expect(clone.querySelector<HTMLInputElement>('input[type="radio"]')!.checked).toBe(true);
  // Stripped id, name, autofocus; aria-* preserved for styling.
  expect(clone.querySelectorAll('[id], [name], [autofocus]').length).toBe(0);
  expect(clone.querySelectorAll('[aria-label]').length).toBeGreaterThan(0);
  expect([clone.style.background, clone.style.borderColor, clone.style.boxShadow]).toEqual(['transparent', 'transparent', 'none']);
});

test('cloneChipContent strips pill ground, border, shadow, and id/name/autofocus', () => {
  const { host } = mount({ sessions: BASE, open: 'main' });
  const chip = host.querySelector<HTMLElement>('.nk-cchip')!;
  const clone = cloneChipContent(chip, 96);
  expect(clone.textContent).toContain('Main');
  expect([clone.style.background, clone.style.boxShadow]).toEqual(['transparent', 'none']);
  expect(parseFloat(clone.style.borderTopWidth || '0')).toBe(0);
  expect(clone.querySelectorAll('[id], [name], [autofocus]').length).toBe(0);
});

test('cloneChipContent preserves the harness sign and logo while stripping ids inside it', () => {
  const logo = (
    <svg id="leaf-svg" data-logo="leaf" viewBox="0 0 16 16">
      <path id="leaf-path" d="M2 14 L8 2 L14 8 Z" />
    </svg>
  );
  const { host } = mount({
    sessions: [{ id: 'main', name: 'Main', state: 'works', context: 0.34, harness: { name: 'Large', logo } }],
    open: 'main',
  });
  const chip = host.querySelector<HTMLElement>('.nk-cchip')!;
  const clone = cloneChipContent(chip, 108);
  expect(clone.querySelector('.nk-cchip__does')!.classList.contains('nk-cchip__does--harness')).toBe(true);
  expect(clone.querySelectorAll('.nk-cchip__logo [data-logo="leaf"]').length).toBe(1);
  expect(clone.querySelectorAll('.nk-spin').length).toBe(1);
  expect(clone.querySelectorAll('[id], [name], [autofocus]').length).toBe(0);
});

test('with reduced motion, closing with forked sessions leaves no flight layer and shows chips immediately', () => {
  lessMotion(true);
  const { host, render } = mount({
    sessions: BASE,
    open: 'main',
    panelAbout: 'main',
    onPanelClose: () => {},
    panel: (
      <NockerlSessionPanel title="Fork">
        <NockerlPanelRow id="sun">
          <NockerlTextArea label="First" showLabel={false} value="Measure rainfall" onMic={() => {}} />
        </NockerlPanelRow>
      </NockerlSessionPanel>
    ),
  });
  render({
    sessions: [...BASE, { id: 'sun-s', name: 'Rainfall', from: 'sun', state: 'works', context: 0.34 }],
    open: 'main',
    onPanelClose: () => {},
  });
  expect(host.querySelectorAll('.nk-scb__flight').length).toBe(0);
  expect(host.querySelectorAll('.nk-scb__panel-frame').length).toBe(0);
  expect(host.querySelectorAll('button[aria-label^="Rainfall"]').length).toBe(1);
});

test('focus returns to the opener when the panel closes with a fork, just as on a normal close', () => {
  lessMotion(true);
  const { host, render } = mount({ sessions: BASE, open: 'main', onAdd: () => {} });
  const meadowChip = host.querySelector<HTMLButtonElement>('button[aria-label^="Meadow"]')!;
  meadowChip.focus();
  render({
    sessions: BASE,
    open: 'main',
    onAdd: () => {},
    panelAbout: 'meadow',
    panel: (
      <NockerlSessionPanel title="Fork">
        <NockerlPanelRow id="sun">
          <NockerlTextArea label="First" showLabel={false} value="Check valve" onMic={() => {}} />
        </NockerlPanelRow>
      </NockerlSessionPanel>
    ),
  });
  render({
    sessions: [...BASE, { id: 's3', name: 'Valve', from: 'sun', state: 'works', context: 0.22 }],
    open: 'main',
    onAdd: () => {},
  });
  expect(document.activeElement === meadowChip).toBe(true);
});

test('unmounting in the middle of a close leaves no animation frames running', () => {
  const { render } = mount({
    sessions: BASE,
    open: 'main',
    panelAbout: 'main',
    panel: (
      <NockerlSessionPanel title="Fork">
        <NockerlPanelRow id="sun">
          <NockerlTextArea label="First" showLabel={false} value="Check valve" onMic={() => {}} />
        </NockerlPanelRow>
      </NockerlSessionPanel>
    ),
  });
  render({
    sessions: [...BASE, { id: 's3', name: 'Valve', from: 'sun', state: 'works', context: 0.22 }],
    open: 'main',
  });
  act(() => root!.unmount());
  root = undefined;
  expect(waiting.length).toBe(0);
  pass(500);
});
