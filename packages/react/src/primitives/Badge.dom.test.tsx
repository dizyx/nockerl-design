// What a badge shows, and when a screen reader hears it.
import { expect, test } from 'bun:test';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlBadge } from './Badge.js';

function badge(element: ReactElement): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(element);
  host.querySelector('style')?.remove();
  return host.firstElementChild as HTMLElement;
}

test('a number is shown as it is, up to the largest one', () => {
  const shown = [<NockerlBadge count={0} />, <NockerlBadge count={99} />, <NockerlBadge count={100} />, <NockerlBadge count={7} max={5} />].map((one) => badge(one).textContent);
  expect(shown).toEqual(['0', '99', '99+', '5+']);
});

test('a word is shown as it is, and a dot shows nothing', () => {
  expect([badge(<NockerlBadge label="Draft" />).textContent, badge(<NockerlBadge dot />).textContent]).toEqual(['Draft', '']);
});

test('a screen reader hears it only with words for it, because what it belongs to says it already', () => {
  for (const one of [{ count: 3 }, { label: 'Draft' }, { dot: true }]) {
    const quiet = badge(<NockerlBadge {...one} />);
    expect([quiet.getAttribute('aria-hidden'), quiet.hasAttribute('role')]).toEqual(['true', false]);
    const said = badge(<NockerlBadge {...one} ariaLabel="3 unread" />);
    expect([said.hasAttribute('aria-hidden'), said.getAttribute('role'), said.getAttribute('aria-label')]).toEqual([false, 'status', '3 unread']);
  }
});

test('its own class, style and id arrive, also at a dot', () => {
  for (const one of [{ count: 3 }, { dot: true }]) {
    const own = badge(<NockerlBadge {...one} className="mine" style={{ opacity: 0.5 }} id="unread" />);
    expect([own.classList.contains('mine'), own.style.opacity, own.id]).toEqual([true, '0.5', 'unread']);
  }
});
