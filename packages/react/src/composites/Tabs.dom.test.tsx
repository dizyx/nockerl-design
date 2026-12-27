// The line below the active tab is as wide as its label, also when the label gets another width later. That
// happens on every page where the font loads after the tabs are there.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlTabs } from './Tabs.js';

const act = (React as unknown as { act: (run: () => void) => void }).act;
const real = { observer: globalThis.ResizeObserver, width: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth') };
let width = 0;
const watched = new Map<Element, () => void>();

// There is no layout here, so the widths come from this test.
beforeEach(() => {
  globalThis.ResizeObserver = class {
    constructor(private readonly tell: () => void) {}
    observe(element: Element): void {
      watched.set(element, this.tell);
    }
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver;
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => width });
});
afterEach(() => {
  globalThis.ResizeObserver = real.observer;
  if (real.width) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', real.width);
});

test('the line follows its label', () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  const line = (): string => host.querySelector<HTMLElement>('.nk-tb__ind')!.style.width;
  width = 50;
  act(() => root.render(<NockerlTabs label="Files" value="b" tabs={[{ value: 'a', label: 'Changes' }, { value: 'b', label: 'File' }]} />));
  expect(line()).toBe('50px');
  width = 60;
  act(() => watched.get(host.querySelector('[aria-selected="true"] .nk-tb__lbl')!)?.());
  expect(line()).toBe('60px');
  act(() => root.unmount());
});
