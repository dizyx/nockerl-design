// A component's style sheet is in the page once, however many of these components there are.
// Before, every component brought a copy, and each copy made the browser slower: in a page with
// 500 cards, one more card took more than a second.
import { expect, spyOn, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { ComponentStyles } from './ComponentStyles.js';
import * as pkg from './index.js';

const act = (React as unknown as { act: (cb: () => void) => void }).act;
const { NockerlButton, NockerlKbd, NockerlSurface } = pkg;

const sheetsOf = (name: string) => document.querySelectorAll(`style[data-href~="nockerl-${name}"]`);
const fifty = Array.from({ length: 50 }, (_, i) => <NockerlButton key={i} text={`Button ${i}`} />);

function addHost(): HTMLElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  return host;
}

test('50 buttons leave one sheet in the page', () => {
  const host = addHost();
  const root = createRoot(host);
  act(() => root.render(<NockerlSurface>{fifty}</NockerlSurface>));

  expect(host.querySelectorAll('button').length).toBe(50);
  expect(sheetsOf('button').length).toBe(1);
  expect(sheetsOf('surface').length).toBe(1);
  // It is in the <head>, so the text of a button is only its text.
  expect(document.head.contains(sheetsOf('button')[0]!)).toBe(true);
  expect(host.querySelector('button')!.textContent).toBe('Button 0');

  act(() => root.unmount());
  host.remove();
});

test('a server writes one sheet too, and the browser takes it over', () => {
  const app = (
    <div>
      <NockerlKbd>K</NockerlKbd>
      <NockerlKbd>Esc</NockerlKbd>
    </div>
  );
  const html = renderToString(app);
  expect(html.match(/<style/g)?.length).toBe(1);

  const host = addHost();
  const before = sheetsOf('kbd').length;
  host.innerHTML = html;
  const errors = spyOn(console, 'error').mockImplementation(() => {});
  let root!: ReturnType<typeof hydrateRoot>;
  act(() => { root = hydrateRoot(host, app); });
  // No complaint that the markup differs, and no second sheet next to the server's.
  expect(errors.mock.calls).toEqual([]);
  expect(sheetsOf('kbd').length).toBe(before + 1);

  errors.mockRestore();
  act(() => root.unmount());
  host.remove();
});

const sheets = Object.entries(pkg).filter(
  (entry): entry is [string, string] => entry[0].endsWith('_STYLES') && typeof entry[1] === 'string',
);

test('the package exports sheets to check', () => {
  expect(sheets.length).toBeGreaterThan(50);
});

// React escapes some text inside a <style> on the server, and does not in the browser. One CSS
// comment with the tag in it is enough, and a page from the server has another sheet than one
// from the browser.
test.each(sheets)('%s reaches a page from the server unchanged', (_name, css) => {
  const html = renderToStaticMarkup(<ComponentStyles name="x" css={css} />);
  expect(html).toBe(`<style data-precedence="nockerl" data-href="nockerl-x">${css}</style>`);
});

// Of two sheets with the same name, only the first one reaches the page.
test('every sheet is named after its constant, so no two share a name', () => {
  const uses = ['primitives', 'behaviors', 'composites'].flatMap((dir) =>
    readdirSync(join(import.meta.dir, dir))
      .filter((file) => file.endsWith('.tsx') && !file.includes('.test.'))
      .flatMap((file) => [
        ...readFileSync(join(import.meta.dir, dir, file), 'utf8').matchAll(/<ComponentStyles name="([^"]*)" css=\{(\w+)\} \/>/g),
      ]),
  );
  expect(uses.length).toBeGreaterThan(sheets.length);
  for (const [, name, constant] of uses) {
    expect(name).toBe(constant!.replace(/^NOCKERL_|_(STYLES|CSS)$/g, '').toLowerCase().replaceAll('_', '-'));
  }
});
