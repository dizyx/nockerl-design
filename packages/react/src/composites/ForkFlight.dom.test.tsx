// DOM tests for NockerlPanelRow, cloneForFlight sanitization, and NockerlSession.from flight edge cases.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { cloneChipContent, cloneRowVisual, findRowBox } from '../cloneForFlight.js';
import { PANEL_ROW_ATTR } from '../forkFlight.js';
import { NockerlButton } from '../primitives/Button.js';
import type { NockerlSession } from '../sessions.js';
import { NockerlPanelRow } from './PanelRow.js';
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

test('cloneRowVisual copies textarea text and scrollTop, and strips ids, aria attributes, focus, and form controls', () => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() =>
    root!.render(
      <NockerlPanelRow id="sun">
        <NockerlTextArea
          id="row-field-1"
          name="prompt"
          label="First idea"
          showLabel={false}
          value="Check the soil sensors along the east fence"
          onMic={() => {}}
          accessory={<NockerlButton id="acc-btn" variant="ghost" size="sm" text="Personal 2" onClick={() => {}} />}
          corner={<NockerlButton id="rm-btn" variant="ghost" size="sm" text="Remove" onClick={() => {}} />}
        />
      </NockerlPanelRow>,
    ),
  );
  const mark = host.querySelector<HTMLElement>(`[${PANEL_ROW_ATTR}="sun"]`)!;
  const box = findRowBox(mark);
  const textarea = box.querySelector<HTMLTextAreaElement>('textarea')!;
  textarea.scrollTop = 42;

  const clone = cloneRowVisual(box, { left: 10, top: 20, width: 320, height: 88 });
  expect(clone.textContent).toContain('Check the soil sensors along the east fence');
  expect(clone.textContent).toContain('Personal 2');
  // Scroll position is preserved via translate on the inner text wrapper
  const shifted = [...clone.querySelectorAll<HTMLElement>('div')].some((el) => el.style.transform.includes('-42'));
  expect(shifted).toBe(true);
  // Zero form controls, zero interactive elements, zero ids, zero aria attributes, zero roles, zero tabindex
  expect(clone.querySelectorAll('textarea, input, select, button, a, label, form').length).toBe(0);
  expect(clone.querySelectorAll('[id], [name], [tabindex], [role]').length).toBe(0);
  const anyAria = [...clone.querySelectorAll('*')].some((el) => el.getAttributeNames().some((a) => a.startsWith('aria-')));
  expect(anyAria).toBe(false);
  expect([clone.style.background, clone.style.borderColor, clone.style.boxShadow]).toEqual(['transparent', 'transparent', 'none']);
});

test('cloneChipContent strips pill ground, border, shadow, ids, and aria attributes', () => {
  const { host } = mount({ sessions: BASE, open: 'main' });
  const chip = host.querySelector<HTMLElement>('.nk-cchip')!;
  const clone = cloneChipContent(chip, 96);
  expect(clone.textContent).toContain('Main');
  expect([clone.style.background, clone.style.boxShadow]).toEqual(['transparent', 'none']);
  expect(parseFloat(clone.style.borderTopWidth || '0')).toBe(0);
  expect(clone.querySelectorAll('[id], button, a').length).toBe(0);
  const anyAria = [...clone.querySelectorAll('*')].some((el) => el.getAttributeNames().some((a) => a.startsWith('aria-')));
  expect(anyAria).toBe(false);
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
