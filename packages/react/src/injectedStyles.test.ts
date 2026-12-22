// Every component injects its recipe CSS as a style element. React escapes some text inside
// one when it renders on the server, and does not when it renders in the browser, so a
// stylesheet containing that text never matches itself on hydration. React then throws the
// server markup away and redraws the whole tree on the client. One CSS comment that mentioned
// the element by its tag was enough to do it, so this holds for all of them.
import { test, expect } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as pkg from './index.js';

const sheets = Object.entries(pkg).filter(
  (entry): entry is [string, string] => entry[0].endsWith('_STYLES') && typeof entry[1] === 'string',
);

test('the package exports stylesheets to check', () => {
  expect(sheets.length).toBeGreaterThan(50);
});

test.each(sheets)('%s survives server rendering unchanged', (_name, css) => {
  const html = renderToStaticMarkup(createElement('style', null, css));
  expect(html).toBe(`<style>${css}</style>`);
});
