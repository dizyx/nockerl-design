import { expect, test } from 'bun:test';
import { deadLinks, staleIcons } from './check-links.ts';

const site = (pages: Record<string, string>) => deadLinks(new Set(Object.keys(pages)), (f) => pages[f]!);

test('a link to a page, a file or a part that exists is fine', () => {
  const { checked, dead } = site({
    'index.html': '<a href="/button/">x</a> <a class="b" href="/button/#size">x</a> <a href="/button">x</a> <a href="/logo.svg">x</a>',
    'button/index.html': '<h2 id="size">Size</h2> <a href="#size">x</a> <a href="../">x</a>',
    'logo.svg': '',
  });
  expect(dead).toEqual([]);
  expect(checked).toBe(6);
});

test('a page that does not exist is dead', () => {
  const { dead } = site({ 'index.html': '<a href="/components/">x</a>' });
  expect(dead).toEqual([{ href: '/components/', on: '/', why: 'there is no such page' }]);
});

test('a part that does not exist is dead, on this page and on another', () => {
  const { dead } = site({ 'index.html': '<a href="#a">x</a> <a href="/b/?q=1&amp;r=2#c">x</a>', 'b/index.html': '' });
  expect(dead.map((d) => d.href)).toEqual(['#a', '/b/?q=1&r=2#c']);
});

test('the end of a longer attribute name is not an id', () => {
  const { dead } = site({ 'index.html': '<a href="#a" data-id="a">x</a>' });
  expect(dead).toHaveLength(1);
});

test('other sites and mail addresses are left alone', () => {
  const { checked, dead } = site({ 'index.html': '<a href="https://example.com/none">x</a> <a href="mailto:a@example.com">x</a>' });
  expect({ checked, dead }).toEqual({ checked: 0, dead: [] });
});

test('an icon needs a file, and a name that changes with it', () => {
  const page = (...links: string[]) => ({
    'index.html': links.map((href) => `<link rel="icon" href="${href}" type="image/png"/> <link rel="stylesheet" href="/a.css">`).join('\n'),
    'favicon.svg': '',
    '_astro/favicon.B9U3knd_.svg': '',
  });
  const stale = (pages: Record<string, string>) => staleIcons(new Set(Object.keys(pages)), (f) => pages[f]!);
  expect(stale(page('/_astro/favicon.B9U3knd_.svg'))).toEqual([]);
  expect(stale(page('/favicon.svg', '/_astro/favicon.AAAAAAAA.svg', '/_astro/favicon.B9U3knd_.svg'))).toEqual(['/_astro/favicon.AAAAAAAA.svg', '/favicon.svg']);
  expect(stale({ 'index.html': '<link rel="shortcut icon" href="/favicon.svg"> <link sizes="180x180" rel="apple-touch-icon" href="/a.png">' })).toEqual(['/a.png', '/favicon.svg']);
});
