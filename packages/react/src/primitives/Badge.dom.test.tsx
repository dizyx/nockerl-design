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

/** What a screen reader finds in it. A name on something without a role is not heard. */
function heard(one: HTMLElement): string | null {
  const copy = one.cloneNode(true) as HTMLElement;
  if (copy.getAttribute('aria-hidden') === 'true') return null;
  for (const hidden of copy.querySelectorAll('[aria-hidden=true]')) hidden.remove();
  return copy.textContent;
}

test('a screen reader hears a word, and a number or a dot only with words for it, because what it belongs to says it already', () => {
  const all = [{ label: 'Blocked' }, { count: 3 }, { dot: true }, { count: 3, anchored: true }];
  expect(all.map((one) => heard(badge(<NockerlBadge {...one} />)))).toEqual(['Blocked', null, null, null]);
  expect(all.map((one) => heard(badge(<NockerlBadge {...one} ariaLabel="3 unread" />)))).toEqual(['3 unread', '3 unread', '3 unread', '3 unread']);
});

test('it is text, so 50 of them in a table are read when somebody gets there, and one speaks up by itself only when the app says so', () => {
  for (const one of [{ label: 'Blocked' }, { count: 3 }, { dot: true }]) {
    for (const words of [{}, { ariaLabel: '3 unread' }]) expect(badge(<NockerlBadge {...one} {...words} />).hasAttribute('role')).toBe(false);
    expect(badge(<NockerlBadge {...one} ariaLabel="3 unread" role="status" />).getAttribute('role')).toBe('status');
  }
  // A word that stands somewhere else as well.
  expect(heard(badge(<NockerlBadge label="Blocked" aria-hidden />))).toBe(null);
});

test('its own class, style and id arrive, also at a dot', () => {
  for (const one of [{ count: 3 }, { dot: true }]) {
    const own = badge(<NockerlBadge {...one} className="mine" style={{ opacity: 0.5 }} id="unread" />);
    expect([own.classList.contains('mine'), own.style.opacity, own.id]).toEqual([true, '0.5', 'unread']);
  }
});
