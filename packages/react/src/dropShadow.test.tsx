// Shadows have no blur and fall straight down. Depth comes from a hard edge, on every platform, and
// every component takes it from the same recipe. Thirty of them used to bring one of their own.
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { dropShadow } from './dropShadow.js';
import * as pkg from './index.js';
import { ON_TRIANGLES } from './onTriangles.js';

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

/** Every layer of a shadow that falls outside of its box, with the rule it stands in. */
function outer(css: string): { rule: string; layer: string; x: string; y: string; blur: string }[] {
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  return rules.flatMap(([, rule, body]) =>
    [...body!.matchAll(/box-shadow:([^;]+)/g)]
      // This one only says where a shadow counts, and is no part of it.
      .flatMap(([, value]) => split(value!.replace(ON_TRIANGLES, ''), ','))
      .filter((layer) => !/^(inset|none|inherit)|^var\([\w-]+\)$/.test(layer))
      .map((layer) => {
        const [x, y, third] = split(layer.replace(/\s+/g, ' '), ' ');
        const blur = !third || /^(color-mix|var\(--color)/.test(third) ? '0' : third;
        return { rule: rule!.trim(), layer, x: x!, y: y!, blur };
      }),
  );
}

const blurred = (css: string): string[] => outer(css).filter(({ blur }) => !/^(0|var\(--elevation-blur\))$/.test(blur)).map(({ layer }) => layer);
const astray = (css: string): string[] => outer(css).filter(({ x, y }) => x !== '0' || /^(-|calc\(-)/.test(y)).map(({ rule }) => rule);

test('the check sees a blur, and lets a hard edge, a ring and a recess pass', () => {
  expect(blurred('.a { box-shadow: 0 1px 14px -6px red, inset 0 1px 4px blue; }')).toEqual(['0 1px 14px -6px red']);
  expect(blurred(`.a { box-shadow: ${dropShadow('level2')}, 0 0 0 2px red, 0 2px 0 color-mix(in srgb, red 42%, transparent); }`)).toEqual([]);
});

test('the check sees a shadow that falls to the side or up', () => {
  const css = `.a { box-shadow: var(--x) 0 0 red; } .b { box-shadow: ${dropShadow('level1', 'up')}; }
    .c { box-shadow: ${dropShadow('level1')}, 0 0 0 var(--space-0-5) red, var(--ring); }`;
  expect(astray(css)).toEqual(['.a', '.b']);
});

test.each(sheets)('%s has no shadow with a blur', (_name, css) => {
  expect(blurred(css)).toEqual([]);
});

test('a shadow falls straight down, apart from the one above the pinned foot of a sheet', () => {
  expect(sheets.flatMap(([, css]) => astray(css))).toEqual(['.nk-bs-foot--scrollable']);
  expect(dropShadow('sheet')).toStartWith('0 var(--elevation-sheet) var(--elevation-blur) 0 ');
  expect(dropShadow('level2', 'up')).toStartWith('0 calc(-1 * var(--elevation-level2)) var(--elevation-blur) 0 ');
});
