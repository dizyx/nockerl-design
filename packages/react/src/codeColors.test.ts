// Which color each letter of a code gets. The examples stand in a file that Android reads as well.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { codeColors, rulesFor } from './codeColors';
import { CODE_RULES } from './codeRules';

const FILE = join(import.meta.dir, '../../compose/nockerl-design-components/src/test/resources/code-examples.txt');
/** Each line of code has its colors below it. */
const EXAMPLES = readFileSync(FILE, 'utf8')
  .split(/^== /m)
  .slice(1)
  .map((example) => {
    const [title, ...lines] = example.trimEnd().split('\n');
    return { title: title!, language: title!.split(':')[0]!, code: lines.filter((_, i) => i % 2 === 0).join('\n'), colors: lines.filter((_, i) => i % 2 === 1) };
  });

const all = (code: string, language: string) => codeColors(code, language)(Infinity);
const textOf = (code: string, language: string): string => all(code, language).map((line) => line.map(({ text }) => text).join('')).join('\n');
/** One letter for the color of each letter: `k` is a keyword. */
const colorsOf = (code: string, language: string): string[] =>
  all(code, language).map((line) => line.map(({ text, kind }) => text.replace(/\S/g, kind ? kind[0]! : ' ')).join('').trimEnd());
/** As it stands in the file. So whoever writes a new example can copy the lines from here. */
const pairs = (code: string, colors: string[]): string => code.split('\n').map((line, i) => `${line}\n${colors[i] ?? ''}`).join('\n');

test.each(EXAMPLES)('$title', ({ code, colors, language }) => {
  expect(pairs(code, colorsOf(code, language))).toBe(pairs(code, colors));
});

test('every language has an example', () => {
  const languages = Object.keys(CODE_RULES).filter((name) => name !== 'selector'); // That is a part of CSS.
  expect([...new Set(EXAMPLES.map(({ language }) => language))].sort()).toEqual(languages.sort());
});

test('no letter gets lost, wherever a code ends', () => {
  for (const { title, code, language } of EXAMPLES)
    for (let end = 0; end <= code.length; end++) if (textOf(code.slice(0, end), language) !== code.slice(0, end)) throw new Error(`${title}: after ${end} letters`);
});

test('while a code is being written, a line that is finished keeps its colors', () => {
  for (const { title, code, language } of EXAMPLES) {
    const end = colorsOf(code, language);
    const lines = code.split('\n');
    for (let count = 1; count < lines.length; count++) expect(colorsOf(`${lines.slice(0, count).join('\n')}\n`, language).slice(0, count), `${title}, after ${count} lines`).toEqual(end.slice(0, count));
  }
});

test('a long file is only read as far as somebody looks', () => {
  const lines = codeColors('const a = 1;\n'.repeat(5000), 'typescript');
  expect(lines(10).length).toBe(11);
  expect(lines(10)[9]).toEqual([{ text: 'const', kind: 'keyword' }, { text: ' a = ', kind: undefined }, { text: '1', kind: 'number' }, { text: ';', kind: undefined }]);
  expect(lines(60).length).toBe(61);
});

test('two codes can be half read at the same time', () => {
  const [one, two] = ['let a;\n', '/* a */ let b;\n'].map((line) => codeColors(line.repeat(100), 'typescript'));
  for (const to of [10, 50, 99]) expect([one!(to)[to - 1]!.map(({ text }) => text), two!(to)[to - 1]!.map(({ text }) => text)]).toEqual([['let', ' a;'], ['/* a */', ' ', 'let', ' b;']]);
});

test('a line of 2,000 letters is left out, and so is a file with more than a million', () => {
  const long = `const a = '${'b'.repeat(2000)}';`;
  expect(colorsOf(`const a = 1;\n${long}\nconst a = 1;`, 'typescript')).toEqual(['kkkkk     n', '', 'kkkkk     n']);
  expect(all('const a = 1;\n'.repeat(80_000), 'typescript')).toEqual([[]]);
});

test('no text makes the rules slow', () => {
  for (const language of Object.keys(CODE_RULES))
    for (const piece of ['"', "'", '`', '`${', '$(', '"$(', '(', '{', '<a', '<a ', '>a', '/', '/*', '\\"', '#', '--', 'a', 'a ', 'a: ', 'a.b', '0_', '&&', '[\\', '<<A\n', "'''", '- a:', 'const a = (']) {
      const code = piece.repeat(10_000 / piece.length).replace(/.{80}/g, '$&\n');
      const before = performance.now();
      all(code, language);
      // Mostly it takes less than 50 milliseconds, also in an older engine.
      expect(performance.now() - before, `${JSON.stringify(piece)} again and again, in ${language}`).toBeLessThan(500);
    }
}, 60_000);

test.each([
  ['TypeScript', '', 'typescript'],
  ['tsx', '', 'react'],
  // JavaScript often has tags in it.
  ['js', '', 'react'],
  ['sh', '', 'bash'],
  ['console', '', 'console'],
  ['shell-session', '', 'console'],
  ['SQL', '', 'sql'],
  ['postgresql', '', 'sql'],
  ['jsonc', '', 'json'],
  ['svg', '', 'html'],
  ['vue', '', 'astro'],
  [undefined, 'src/lib/wait.ts', 'typescript'],
  [undefined, 'theme.scss', 'css'],
  [undefined, 'schema.sql', 'sql'],
  [' ', 'Main.KT', 'kotlin'],
  // Some files say it with their whole name.
  [undefined, 'docker/Dockerfile', 'docker'],
  [undefined, 'android/gradlew', 'bash'],
  [undefined, '.husky/pre-commit', 'bash'],
  [undefined, 'bun.lock', 'json'],
  [undefined, 'App.entitlements', 'html'],
  [undefined, 'README.md', 'markdown'],
  ['mdx', '', 'markdown'],
  [undefined, 'peaks.service', 'toml'],
  [undefined, 'gradle-wrapper.properties', 'toml'],
  [undefined, '.gitignore', 'toml'],
  [undefined, 'peaks.asd', 'lisp'],
  ['Common-Lisp', '', 'lisp'],
  ['clj', '', 'lisp'],
  ['text', 'wait.ts', undefined],
  ['diff', '', undefined],
  ['constructor', '', undefined],
  [undefined, 'Command', 'command'],
  [undefined, 'Output', undefined],
  [undefined, '', undefined],
])('%p in %p has the rules of %p', (language, file, rules) => {
  expect(rulesFor(language, file)).toBe(rules);
});

// Three engines read the rules: the one of a browser, the one of Android, and the one of Java, where Android's tests run.
test('every rule only uses what all engines read in the same way', () => {
  const PARTS = /\\u[0-9a-f]{4}|\\[^]|\[(?:\\[^]|[^\]\\])*\]|\(\?<?[=!:]|\{[0-9,]*\}|[^]/g;
  for (const [language, rules] of Object.entries(CODE_RULES))
    for (const [, find] of rules) {
      /** For each bracket that is open: whether it looks back. */
      const open: boolean[] = [];
      let last = '';
      for (const part of find.match(PARTS)!) {
        const refuse = (why: string): void => expect.unreachable(`${language}: ${why} in ${find}`);
        const looksBack = open.at(-1) ?? false;
        const escaped = part === '[\\s\\S]' ? [] : [...part.matchAll(/\\(u[0-9a-f]{4}|[^])/g)].map(([, letter]) => letter!);
        if (escaped.some((letter) => !/^(?:[nt]|u.{4}|[^a-zA-Z0])$/.test(letter))) refuse(part);
        if (/^[.^$]$/.test(part)) refuse(`${part} outside of [ ]`);
        // Some tools write it as `\\u201c`, and then the rule of Android would be another one.
        if (/[^ -~]/.test(part)) refuse(`${part}, which is no plain letter,`);
        // Java reads a bracket inside of another one as a second list, and `&&` as what both have.
        if (/^\[.*(?:[^\\]\[|&&|--)/s.test(part)) refuse(part);
        if (looksBack && /^(?:[*+]|\{\d+,\})$/.test(part)) refuse('a look back without an end');
        if (looksBack && last === ')' && part.startsWith('{')) refuse('a look back over something that comes several times');
        if (part.startsWith('(')) open.push(looksBack || part.startsWith('(?<'));
        if (part === ')') open.pop();
        last = part;
      }
    }
});
