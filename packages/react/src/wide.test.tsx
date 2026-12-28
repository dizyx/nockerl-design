// Which signs take the room of two letters, as in a terminal. That the rows of a table then end below each other is
// something that only a browser can tell, see pictures/columns.browser.ts.
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { CODE_FRAME_STYLES } from './behaviors/CodeFrame.js';
import { NockerlCodeBlock } from './composites/CodeBlock.js';
import { NockerlDiff } from './composites/Diff.js';
import { wide } from './wide.js';

/** The pieces that are wide, with the last word of their class in front. */
const found = (html: string): string[] => [...html.matchAll(/<span class="nk-code__(wide|emoji)">([^<]*)<\/span>/g)].map(([, kind, text]) => `${kind} ${text}`);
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
  ['lines and blocks', '├── │ ┼ ═ █ ▒ ▁'],
  ['signs that a terminal draws as one letter', '\u{2713} \u{2717} \u{25CF} \u{25B6} \u{2192} \u{26A0} \u{2764} \u{276F} … “a”'],
  ['Japanese letters of half the width', 'ﾊﾝｶｸ'],
  ['every other alphabet', 'Größe Ελλάδα Привет שלום'],
])('one letter wide, and no element of their own: %s', (_name, text) => {
  expect(wide(text)).toBe(text);
});

test('a code block and a diff have them, also in color and where long lines break', () => {
  const pieces = ['wide 漢字', 'emoji \u{2705}'];
  for (const wrap of [false, true]) {
    expect(found(renderToStaticMarkup(<NockerlCodeBlock code={'漢字 --fast \u{2705}'} wrap={wrap} />))).toEqual(pieces);
    expect(found(renderToStaticMarkup(<NockerlCodeBlock code={[[{ text: '漢字 \u{2705}', kind: 'string' }]]} wrap={wrap} />))).toEqual(pieces);
    expect(found(renderToStaticMarkup(<NockerlDiff before="" after={'漢字 --fast \u{2705}'} wrap={wrap} />))).toEqual(pieces);
  }
});

test('some browsers would make an emoji as narrow as one letter, so it is left alone', () => {
  for (const kind of ['wide', 'emoji']) expect(CODE_FRAME_STYLES).toMatch(new RegExp(`\\.nk-code__${kind} \\{ font-size-adjust: none;`));
});
