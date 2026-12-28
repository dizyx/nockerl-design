// A color says nothing to a screen reader. So a dot has words, and a ring that turns says what is going on.
import { expect, test } from 'bun:test';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlSpinner } from './Spinner.js';
import { NockerlStatusDisc } from './StatusDisc.js';
import { NockerlStatusDot } from './StatusDot.js';

function draw(element: ReactElement): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(element);
  host.querySelector('style')?.remove();
  return host.firstElementChild as HTMLElement;
}
const says = (element: ReactElement): (string | null)[] => {
  const drawn = draw(element);
  return [drawn.getAttribute('role'), drawn.getAttribute('aria-label'), drawn.getAttribute('aria-hidden')];
};

test('a dot alone says what it is given, and nothing without', () => {
  expect(says(<NockerlStatusDot status="error" ariaLabel="Failed" />)).toEqual(['img', 'Failed', null]);
  expect(says(<NockerlStatusDot status="error" />)).toEqual([null, null, 'true']);
});

test('with words beside it, those are read and the dot is not', () => {
  const dot = draw(<NockerlStatusDot status="error" label="Failed" />);
  expect([dot.textContent, dot.hasAttribute('role'), [...dot.children].map((part) => part.getAttribute('aria-hidden'))]).toEqual(['Failed', false, ['true', null]]);
  const other = <NockerlStatusDot status="info" label="Writing…" ariaLabel="It writes" />;
  expect([says(other), draw(other).lastElementChild!.getAttribute('aria-hidden')]).toEqual([['img', 'It writes', null], 'true']);
});

test('id, class and style belong to the whole of it, with words and without', () => {
  for (const words of [{ label: 'Online' }, { ariaLabel: 'Online' }]) {
    const dot = draw(<NockerlStatusDot status="success" {...words} id="state" className="mine" style={{ opacity: 0.5 }} />);
    expect([dot.id, dot.classList.contains('mine'), dot.style.opacity]).toEqual(['state', true, '0.5']);
  }
});

test('the round icon for a status says nothing, because the words beside it do', () => {
  expect(says(<NockerlStatusDisc intent="error" />)).toEqual([null, null, 'true']);
});

test('a ring that turns says what is going on', () => {
  expect(says(<NockerlSpinner />)).toEqual(['status', 'Loading', null]);
  expect(says(<NockerlSpinner label="Loading the file" />)).toEqual(['status', 'Loading the file', null]);
  expect(draw(<NockerlSpinner />).querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
});
