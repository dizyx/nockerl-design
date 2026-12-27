// A link goes somewhere. NockerlLink used to stop every click, because its demo did not want to
// jump to "#". So no link of an app that used it ever went anywhere.
import { expect, test } from 'bun:test';
import * as React from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlLink } from './Link.js';

const act = (React as unknown as { act: (cb: () => void) => void }).act;

/** Clicks the link and says whether the browser would have gone to its address. */
function click(link: ReactNode, init: MouseEventInit = {}): boolean {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(link));

  let goes = false;
  const listen = (e: Event): void => {
    goes = !e.defaultPrevented;
    e.preventDefault(); // the test itself stays where it is
  };
  document.addEventListener('click', listen);
  act(() => {
    host.querySelector('a')!.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  });
  document.removeEventListener('click', listen);
  act(() => root.unmount());
  host.remove();
  return goes;
}

test('a click goes to the href, also with Ctrl for a new tab', () => {
  expect(click(<NockerlLink href="/sessions">Sessions</NockerlLink>)).toBe(true);
  expect(click(<NockerlLink href="/sessions">Sessions</NockerlLink>, { ctrlKey: true })).toBe(true);
  expect(click(<NockerlLink href="https://design.nockerl.ai" external>Docs</NockerlLink>)).toBe(true);
});

test('the placeholder "#" and a disabled link go nowhere', () => {
  let clicks = 0;
  const count = (): void => { clicks += 1; };
  expect(click(<NockerlLink onClick={count}>Placeholder</NockerlLink>)).toBe(false);
  expect(clicks).toBe(1);
  expect(click(<NockerlLink href="/sessions" disabled onClick={count}>Disabled</NockerlLink>)).toBe(false);
  expect(clicks).toBe(1);
});

test('a disabled link is still a link for a screen reader', () => {
  const anchor = (link: ReactNode): HTMLAnchorElement => {
    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(link);
    return host.querySelector('a')!;
  };
  const off = anchor(<NockerlLink href="/sessions" disabled>Sessions</NockerlLink>);
  expect(off.getAttribute('role')).toBe('link');
  expect(off.getAttribute('aria-disabled')).toBe('true');
  expect(off.hasAttribute('href')).toBe(false);
  expect(anchor(<NockerlLink href="/sessions">Sessions</NockerlLink>).hasAttribute('role')).toBe(false);
});

test('onClick gets the event, so an app with a router can go there itself', () => {
  let went = '';
  const go = (e: MouseEvent<HTMLAnchorElement>): void => {
    e.preventDefault();
    went = e.currentTarget.getAttribute('href')!;
  };
  expect(click(<NockerlLink href="/sessions" onClick={go}>Sessions</NockerlLink>)).toBe(false);
  expect(went).toBe('/sessions');
});
