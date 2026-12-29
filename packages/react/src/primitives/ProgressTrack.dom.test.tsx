// How far something is: how much of it is filled, and what a screen reader gets.
import { expect, test } from 'bun:test';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlCircularProgress } from './CircularProgress.js';
import { NockerlProgressSegments, NockerlProgressTrack } from './ProgressTrack.js';

function draw(element: ReactElement): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(element);
  host.querySelector('style')?.remove();
  return host.firstElementChild as HTMLElement;
}
const filled = (bar: HTMLElement, part = 'fill'): number => parseInt(bar.querySelector<HTMLElement>(`.nk-pb-${part}`)?.style.width ?? '-1');

test('the bar is filled as far as it is, never less than nothing and never more than all', () => {
  expect([-5, 0, 40, 40.4, 100, 180].map((value) => filled(draw(<NockerlProgressTrack value={value} />)))).toEqual([0, 0, 40, 40, 100, 100]);
  const loading = draw(<NockerlProgressTrack value={40} buffer={170} />);
  expect([filled(loading), filled(loading, 'buffer')]).toEqual([40, 100]);
});

test('when nobody knows how far it is, a piece runs along and nothing is filled', () => {
  const running = draw(<NockerlProgressTrack indeterminate value={40} buffer={70} />);
  expect([filled(running), filled(running, 'buffer'), running.querySelectorAll('.nk-pb-indet').length]).toEqual([-1, -1, 1]);
});

test('so many steps are there, and so many of them are done', () => {
  const steps = [...draw(<NockerlProgressSegments total={4} filled={2} />).children].map((step) => step.classList.contains('nk-pb-seg__cell--on'));
  expect(steps).toEqual([true, true, false, false]);
});

test('what a screen reader needs arrives at the bar and at the steps', () => {
  for (const bar of [
    draw(<NockerlProgressTrack value={40} role="progressbar" aria-label="Export" aria-valuenow={40} className="mine" />),
    draw(<NockerlProgressSegments total={4} filled={2} role="progressbar" aria-label="Export" aria-valuenow={40} className="mine" />),
  ]) {
    expect([bar.getAttribute('role'), bar.getAttribute('aria-label'), bar.getAttribute('aria-valuenow'), bar.classList.contains('mine')]).toEqual(['progressbar', 'Export', '40', true]);
  }
});

test('a ring says its name and its percentage by itself, and shows a text in the middle', () => {
  const says = (ring: ReactElement): (string | null | undefined)[] => {
    const drawn = draw(ring).querySelector('svg')!;
    return [drawn.getAttribute('role'), drawn.getAttribute('aria-valuenow'), drawn.getAttribute('aria-valuetext'), drawn.querySelector('text')?.textContent];
  };
  expect(says(<NockerlCircularProgress value={64.4} label="Export" />)).toEqual(['progressbar', '64', 'Export, 64%', undefined]);
  expect(says(<NockerlCircularProgress value={164} label="Export" showValue />)).toEqual(['progressbar', '100', 'Export, 100%', '100%']);
  expect(says(<NockerlCircularProgress value={60} label="Steps" showValue centerContent="3/5" />)).toEqual(['progressbar', '60', 'Steps, 60%', '3/5']);
});

test('the ring is drawn as far as it is', () => {
  const drawn = (value: number): number => {
    const line = draw(<NockerlCircularProgress value={value} label="Export" />).querySelector('.nk-cp__val')!;
    return Math.round(100 - (parseFloat(line.getAttribute('stroke-dashoffset')!) / parseFloat(line.getAttribute('stroke-dasharray')!)) * 100);
  };
  expect([0, 25, 100].map(drawn)).toEqual([0, 25, 100]);
});
