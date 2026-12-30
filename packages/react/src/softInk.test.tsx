// Words on a wash of their own color can be read: a contrast of at least 4.5 in both themes, for every
// tone. Computed from what the components really write and from the built tokens.
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { contrast, lowest, resolve, TEXT_GROUNDS } from '../../../scripts/contrast';
import { NockerlBadge, NockerlLanguageBadge, type NockerlBadgeTone } from './index.js';
import { NOCKERL_NAV_ITEM_STYLES } from './behaviors/NavItem.js';
import { NOCKERL_TABS_STYLES } from './composites/Tabs.js';
import { NOCKERL_TREE_STYLES } from './composites/Tree.js';
import { NOCKERL_CHIP_STYLES } from './primitives/Chip.js';
import { NOCKERL_FILE_LINK_STYLES } from './primitives/FileLink.js';

const declared = (css: string, property: string): string => new RegExp(`(?:^|[;{\\s])${property}:\\s*([^;}]+)`).exec(css)![1]!.trim();
const inline = (element: React.ReactElement): { color: string; background: string } => {
  const style = /style="([^"]+)"/.exec(renderToStaticMarkup(element))![1]!;
  return { color: declared(style, 'color'), background: declared(style, 'background') };
};
const rule = (sheet: string, selector: string): { color: string; background: string } => {
  const body = sheet.slice(sheet.indexOf(`${selector} {`)).split('}')[0]!;
  return { color: declared(body, 'color'), background: declared(body, 'background') };
};

const CARDS = ['color-canvas', 'color-card-surface1', 'color-card-surface2'];
const TONES: NockerlBadgeTone[] = ['accent', 'info', 'success', 'warning', 'danger', 'neutral'];

test('the calculation gives the known values', () => {
  expect(contrast('#ffffff', '#000000', 'color-canvas', 'dark')).toBeCloseTo(21, 5);
  expect(contrast('#767676', 'transparent', 'color-card-surface1', 'light')).toBeCloseTo(4.54, 1);
  expect(resolve('color-mix(in srgb, #ff0000 50%, #0000ff)', 'dark')).toEqual([0.5, 0, 0.5, 1]);
  expect(resolve('color-mix(in srgb, #ff0000 16%, transparent)', 'dark')).toEqual([1, 0, 0, 0.16]);
  expect(resolve('color-mix(in srgb, #ff0000 16%, var(--nk-one-of-its-own, transparent))', 'dark')).toEqual([1, 0, 0, 0.16]);
});

// The last of these grounds is the one that it brings along on the triangles.
test.each(TONES)('a soft badge in %s', (tone) => {
  expect(lowest(inline(<NockerlBadge label="Draft" tone={tone} variant="soft" />), [...CARDS, 'color-chat-bg'])).toBeGreaterThan(4.5);
});

test('a soft badge in a color of its own, and the one for a language', () => {
  expect(lowest(inline(<NockerlBadge label="Agent" variant="soft" color="var(--color-family-agent)" />), CARDS)).toBeGreaterThan(4.5);
  expect(lowest(inline(<NockerlLanguageBadge language="kotlin" />), CARDS)).toBeGreaterThan(4.5);
});

test.each([
  ['the count on the active tab', NOCKERL_TABS_STYLES, '.nk-tb__tab[aria-selected="true"] .nk-tb__badge', CARDS],
  ['the count in a tree', NOCKERL_TREE_STYLES, '.nk-tree__badge', CARDS],
  ['a chip that is not chosen', NOCKERL_CHIP_STYLES, '.nk-chip--off', CARDS],
  ['a chip that can be removed', NOCKERL_CHIP_STYLES, '.nk-chip--token', CARDS],
  ['the count that wants attention in the navigation', NOCKERL_NAV_ITEM_STYLES, '.nk-nav__count--attention', ['color-chrome-surface', ...CARDS]],
])('%s', (_name, sheet, selector, grounds) => {
  expect(lowest(rule(sheet, selector), grounds)).toBeGreaterThan(4.5);
});

test.each(['.nk-fl', '.nk-fl:hover'])('the name of a file in a text, %s', (selector) => {
  const { color, background } = rule(NOCKERL_FILE_LINK_STYLES, selector);
  expect(background).toContain('currentColor');
  expect(lowest({ color, background: background.replace('currentColor', color) }, TEXT_GROUNDS)).toBeGreaterThan(4.5);
});
