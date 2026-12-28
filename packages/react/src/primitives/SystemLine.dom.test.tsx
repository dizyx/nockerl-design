// What a system line says. How it looks is in the pictures.
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { NOCKERL_SYSTEM_LINE_STYLES, NockerlSystemLine } from './SystemLine.js';

function mount(element: React.ReactElement): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(element);
  return host.querySelector<HTMLElement>('.nk-sys')!;
}

test('it says its words, and a screen reader hears nothing of the sign', () => {
  const line = mount(<NockerlSystemLine id="it" text="Context compacted" icon={<svg />} />);
  expect(line.querySelector('.nk-sys__words')!.textContent).toBe('Context compacted');
  expect(line.querySelector('svg')!.closest('[aria-hidden="true"]') !== null).toBe(true);
  expect(line.id).toBe('it');
});

test('without a sign it keeps no room for one', () => {
  expect(mount(<NockerlSystemLine text="Context cleared" />).querySelectorAll('.nk-sys__sign').length).toBe(0);
});

test('gray is its only color, and it changes no letter into a capital', () => {
  expect(NOCKERL_SYSTEM_LINE_STYLES.match(/--color-[\w-]+/g)).toEqual(['--color-on-canvas-muted']);
  expect(NOCKERL_SYSTEM_LINE_STYLES).not.toContain('text-transform');
});
