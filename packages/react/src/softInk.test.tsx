// Words on a wash of their own color can be read: a contrast of at least 4.5 in both themes, for every
// tone. Computed from what the components really write and from the built tokens.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { NockerlBadge, NockerlLanguageBadge, type NockerlBadgeTone } from './index.js';
import { NOCKERL_NAV_ITEM_STYLES } from './behaviors/NavItem.js';
import { NOCKERL_TABS_STYLES } from './composites/Tabs.js';
import { NOCKERL_TREE_STYLES } from './composites/Tree.js';
import { NOCKERL_CHIP_STYLES } from './primitives/Chip.js';

type Rgba = [number, number, number, number];
type Theme = 'light' | 'dark';

const tokens = JSON.parse(readFileSync(join(import.meta.dir, '../../tokens/dist/tokens.json'), 'utf8')) as Record<string, Record<Theme, string>>;

/** What a CSS color comes to: a hex value, a token, or a mix of two of them. */
function resolve(css: string, theme: Theme): Rgba {
  const value = css.trim();
  if (value === 'transparent') return [0, 0, 0, 0];
  if (value.startsWith('#')) {
    const [r, g, b, a = 255] = value.slice(1).match(/../g)!.map((pair) => parseInt(pair, 16));
    return [r! / 255, g! / 255, b! / 255, a / 255];
  }
  const token = /^var\(--([\w-]+)\)$/.exec(value);
  if (token) return resolve(tokens[token[1]!]![theme], theme);
  const mix = /^color-mix\(in srgb, (.+) ([\d.]+)%, (.+)\)$/.exec(value);
  if (!mix) throw new Error(`Not a color this test can read: ${value}`);
  const [first, second, share] = [resolve(mix[1]!, theme), resolve(mix[3]!, theme), Number(mix[2]) / 100];
  const alpha = first[3] * share + second[3] * (1 - share);
  const channel = (i: 0 | 1 | 2): number => (first[i] * first[3] * share + second[i] * second[3] * (1 - share)) / alpha;
  return [channel(0), channel(1), channel(2), alpha];
}

const over = (top: Rgba, ground: Rgba): Rgba => {
  const channel = (i: 0 | 1 | 2): number => top[i] * top[3] + ground[i] * (1 - top[3]);
  return [channel(0), channel(1), channel(2), 1];
};

function luminance(color: Rgba): number {
  const [r, g, b] = color.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(words: string, wash: string, ground: string, theme: Theme): number {
  const background = over(resolve(wash, theme), resolve(`var(--${ground})`, theme));
  const [bright, dim] = [luminance(over(resolve(words, theme), background)), luminance(background)].sort((a, b) => b - a);
  return (bright! + 0.05) / (dim! + 0.05);
}

/** The lowest contrast on these grounds, over both themes. */
const lowest = (look: { color: string; background: string }, grounds: string[]): number =>
  Math.min(...(['light', 'dark'] as const).flatMap((theme) => grounds.map((ground) => contrast(look.color, look.background, ground, theme))));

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
});

test.each(TONES)('a soft badge in %s', (tone) => {
  expect(lowest(inline(<NockerlBadge label="Draft" tone={tone} variant="soft" />), CARDS)).toBeGreaterThan(4.5);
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
