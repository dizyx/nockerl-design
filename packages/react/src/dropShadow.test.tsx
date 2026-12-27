// Shadows have no blur. Depth comes from a hard edge that falls straight down, on every platform,
// and every component takes it from the same recipe. Thirty of them used to bring one of their own.
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { dropShadow } from './dropShadow.js';
import * as pkg from './index.js';

const sheets: [string, string][] = [
  ...Object.entries(pkg).filter((entry): entry is [string, string] => entry[0].endsWith('_STYLES') && typeof entry[1] === 'string'),
  ['NockerlSurface', renderToStaticMarkup(<pkg.NockerlSurface level={2} />)],
];

/** Splits at a character, but not inside brackets. */
function split(text: string, at: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const char of text) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === at && depth === 0) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** The layers of every shadow that falls outside of its box and has a blur. */
function blurred(css: string): string[] {
  const shadows = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/box-shadow:([^;}]+)/g)].flatMap(([, value]) => split(value!, ','));
  return shadows.filter((layer) => {
    if (layer.startsWith('inset') || /^(none|inherit|var\()/.test(layer)) return false;
    const blur = split(layer.replace(/\s+/g, ' '), ' ')[2]!;
    return !/^(0|var\(--elevation-blur\))$/.test(blur) && !/^(color-mix|var\(--color)/.test(blur);
  });
}

test('the check sees a blur, and lets a hard edge, a ring and a recess pass', () => {
  expect(blurred('.a { box-shadow: 0 1px 14px -6px red, inset 0 1px 4px blue; }')).toEqual(['0 1px 14px -6px red']);
  expect(blurred(`.a { box-shadow: ${dropShadow('level2')}, 0 0 0 2px red, 0 2px 0 color-mix(in srgb, red 42%, transparent); }`)).toEqual([]);
});

test.each(sheets)('%s has no shadow with a blur', (_name, css) => {
  expect(blurred(css)).toEqual([]);
});

test('a shadow can fall to the side its panel comes from', () => {
  expect(dropShadow('sheet')).toStartWith('0 var(--elevation-sheet) var(--elevation-blur) 0 ');
  expect(dropShadow('sheet', 'up')).toStartWith('0 calc(-1 * var(--elevation-sheet)) var(--elevation-blur) 0 ');
  expect(dropShadow('sheet', 'left')).toStartWith('calc(-1 * var(--elevation-sheet)) 0 var(--elevation-blur) 0 ');
  expect(dropShadow('sheet', 'right')).toStartWith('var(--elevation-sheet) 0 var(--elevation-blur) 0 ');
});
