// Which signs take the room of two letters, as in a terminal, and which ones come from another font than ours. That the
// rows of a table then end below each other is something that only a browser can tell, see pictures/columns.browser.ts
// and pictures/letters.browser.ts.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'opentype.js';
import { renderToStaticMarkup } from 'react-dom/server';
import { CODE_FRAME_STYLES } from './behaviors/CodeFrame.js';
import { NockerlCodeBlock } from './composites/CodeBlock.js';
import { NockerlDiff } from './composites/Diff.js';
import { glued } from './glued.js';
import { wide } from './wide.js';

/** The pieces that have an element of their own, with the last word of their class in front. */
const found = (html: string): string[] => [...html.matchAll(/<span class="nk-code__(wide|emoji|other)">([^<]*)<\/span>/g)].map(([, kind, text]) => `${kind} ${text}`);
const marked = (text: string): string[] => found(renderToStaticMarkup(wide(text)));

test.each([
  ['Chinese, Japanese and Korean, also with their punctuation', 'a 漢字，東京。 b こんにちは 안녕', ['wide 漢字，東京。', 'wide こんにちは', 'wide 안녕']],
  ['Latin letters as wide as Chinese ones', 'a ＡＢ b', ['wide ＡＢ']],
  ['emoji, several in a row at once', 'a \u{2705}\u{274C} b \u{26A1}', ['emoji \u{2705}\u{274C}', 'emoji \u{26A1}']],
  ['a sign that is asked to look like an emoji', '\u{26A0}\u{FE0F} 1\u{FE0F}\u{20E3}', ['emoji \u{26A0}\u{FE0F}', 'emoji 1\u{FE0F}\u{20E3}']],
  ['flags', '\u{1F1E6}\u{1F1F9} \u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}', ['emoji \u{1F1E6}\u{1F1F9}', 'emoji \u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}']],
  ['an emoji out of several, and a color of skin', '\u{1F469}\u{200D}\u{1F4BB} \u{270C}\u{1F3FD}', ['emoji \u{1F469}\u{200D}\u{1F4BB}', 'emoji \u{270C}\u{1F3FD}']],
])('two letters wide: %s', (_name, text, pieces) => {
  expect(marked(text)).toEqual(pieces);
  expect(renderToStaticMarkup(wide(text)).replaceAll(/<[^>]+>/g, '')).toBe(text);
});

test.each([
  ['lines and blocks', '├── │ ┼═█ ▒', ['other ├──', 'other │', 'other ┼═█', 'other ▒']],
  ['signs that a terminal draws as one letter', '\u{2713} \u{25CF} \u{26A0} \u{2764} \u{276F}', ['other \u{2713}', 'other \u{25CF}', 'other \u{26A0}', 'other \u{2764}', 'other \u{276F}']],
  ['Japanese letters of half the width', 'a ﾊﾝｶｸ b', ['other ﾊﾝｶｸ']],
  ['other alphabets, with their accents', 'Größe Ελλάδα Привет हिन्दी b', ['other Ελλάδα', 'other Привет', 'other हिन्दी']],
  ['a hyphen in a word, or in front of it', 'кто-то --тест -5', ['other кто-то', 'other --тест']],
  ['beside a Chinese letter and an emoji', '│漢│\u{2705}│', ['other │', 'wide 漢', 'other │', 'emoji \u{2705}', 'other │']],
])('from another font, and one letter wide: %s', (_name, text, pieces) => {
  expect(marked(text)).toEqual(pieces);
  expect(renderToStaticMarkup(wide(text)).replaceAll(/<[^>]+>/g, '')).toBe(text);
});

test('nothing that Space Mono has gets an element, because a browser would draw most of it too large there', () => {
  const file = readFileSync(join(import.meta.dir, '../../compose/nockerl-design-tokens/src/main/res/font/nockerl_space_mono_regular.ttf'));
  const font = parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  const letters = Object.keys(font.tables.cmap.glyphIndexMap).map((code) => String.fromCodePoint(Number(code)));
  expect(letters.length).toBeGreaterThan(600);
  // An accent is drawn on the letter before it.
  expect(letters.filter((letter) => wide(`a${letter}`) !== `a${letter}`)).toEqual([]);
  // A name in which every accent is a letter of its own.
  const name = 'Nguyễn Dvořák Wałęsa'.normalize('NFD');
  expect(wide(name)).toBe(name);
  // How wide its letters are, for a browser that does not find it out.
  const width = String(font.getAdvanceWidth('0', 1)).slice(1);
  for (const place of [`min(${width}em, `, `initial-value: ${width};`]) expect(CODE_FRAME_STYLES).toContain(place);
});

test('where long lines break, a hyphen stays with what follows, in every alphabet', () => {
  const html = renderToStaticMarkup(wide('--fast кто-то --тест', glued));
  expect([...html.matchAll(/<span class="nk-code__glue">([^<]*)<\/span>/g)].map(([, text]) => text)).toEqual(['--f', '-т', '--т']);
});

test('a code block and a diff have them, also in color and where long lines break', () => {
  const pieces = ['wide 漢字', 'emoji \u{2705}'];
  for (const wrap of [false, true]) {
    expect(found(renderToStaticMarkup(<NockerlCodeBlock code={'漢字 --fast \u{2705}'} wrap={wrap} />))).toEqual(pieces);
    expect(found(renderToStaticMarkup(<NockerlCodeBlock code={[[{ text: '漢字 \u{2705}', kind: 'string' }]]} wrap={wrap} />))).toEqual(pieces);
    expect(found(renderToStaticMarkup(<NockerlDiff before="" after={'漢字 --fast \u{2705}'} wrap={wrap} />))).toEqual(pieces);
  }
});
