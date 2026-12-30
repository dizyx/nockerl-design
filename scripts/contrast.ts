/**
 * contrast.ts: how well words can be read, for tests. It works with CSS colors as our components write
 * them (a hex value, a token, a mix) and with the values of the built tokens.
 *
 * Words need 4.5, signs and lines need 3.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Rgba = [number, number, number, number];
export type Theme = 'light' | 'dark';
export const THEMES: Theme[] = ['light', 'dark'];

const tokens = JSON.parse(readFileSync(join(import.meta.dir, '../packages/tokens/dist/tokens.json'), 'utf8')) as Record<string, Record<Theme, string>>;

/** What a CSS color comes to: a hex value, a token, or a mix of two of them. */
export function resolve(css: string, theme: Theme): Rgba {
  const value = css.trim();
  if (value === 'transparent') return [0, 0, 0, 0];
  if (value.startsWith('#')) {
    const [r, g, b, a = 255] = value.slice(1).match(/../g)!.map((pair) => parseInt(pair, 16));
    return [r! / 255, g! / 255, b! / 255, a / 255];
  }
  // A variable that a part sets only somewhere, for example on the triangles. Everywhere else, what stands behind the comma counts.
  const own = /^var\(--nk-[\w-]+, (.+)\)$/.exec(value);
  if (own) return resolve(own[1]!, theme);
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

/** The contrast of words on a wash that lies on a ground. `ground` is the name of a token. */
export function contrast(words: string, wash: string, ground: string, theme: Theme): number {
  const background = over(resolve(wash, theme), resolve(`var(--${ground})`, theme));
  const [bright, dim] = [luminance(over(resolve(words, theme), background)), luminance(background)].sort((a, b) => b - a);
  return (bright! + 0.05) / (dim! + 0.05);
}

/** The lowest contrast on these grounds, over both themes. */
export const lowest = (look: { color: string; background: string }, grounds: string[]): number =>
  Math.min(...THEMES.flatMap((theme) => grounds.map((ground) => contrast(look.color, look.background, ground, theme))));

/** What a text can stand on: a reply, a card, a message of the user or from somewhere else, a quote, the page. */
export const TEXT_GROUNDS = ['card-alt', 'card-surface1', 'card-surface2', 'user-card', 'user-card2', 'other-card', 'other-card2', 'canvas-alt', 'canvas'].map((name) => `color-${name}`);
