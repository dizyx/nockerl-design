// Which words of a reply can be the name of a file. Android reads the same table, so both of them make a link of the same words.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { nockerlFileName, type NockerlFileName } from './fileName';

const TABLE = join(import.meta.dir, '../../compose/nockerl-design-components/src/test/resources/file-names.txt');
const rows = readFileSync(TABLE, 'utf8')
  .split('\n')
  .filter((row) => row && !/^#(?: |$)/.test(row))
  .map((row) => /^(.+) ->(?: (\S+)(?: (\d+))?(?: (\d+))?)?$/.exec(row)!);

test('every row of the table says something', () => {
  expect(rows.length).toBeGreaterThan(60);
  expect(rows.filter((row) => !row)).toEqual([]);
});

test.each(rows.map(([, text, path, line, lastLine]) => [text!, path, line, lastLine] as const))('%s', (text, path, line, lastLine) => {
  const expected: NockerlFileName | undefined = path === undefined ? undefined : { path, ...(line && { line: Number(line) }), ...(lastLine && { lastLine: Number(lastLine) }) };
  expect(nockerlFileName(text)).toEqual(expected);
});

test('letters that nobody sees are in no name', () => {
  for (const hidden of ['\u202e', '\u200b', '\u2066', '\u00a0', '\u0000']) expect(nockerlFileName(`src/li${hidden}ne.ts`)).toBeUndefined();
  expect(nockerlFileName('')).toBeUndefined();
  expect(nockerlFileName('src/line.ts\nsrc/other.ts')).toBeUndefined();
});

test('a very long word is answered at once', () => {
  const long = ['a/'.repeat(50_000), `${'a'.repeat(100_000)}.ts:1`, ':1'.repeat(50_000), '.'.repeat(100_000), `a.${'a'.repeat(100_000)}-`, `a.${'1a'.repeat(50_000)}-`];
  const started = performance.now();
  // No path is longer than 4,096 letters, so nobody looks at the rest. And just below that, a word takes no time either.
  for (const word of [...long, ...long.map((one) => one.slice(0, 4000) + one.slice(-1))]) for (let i = 0; i < 50; i++) nockerlFileName(word);
  expect(performance.now() - started).toBeLessThan(500);
});

test('a path can be as long as Linux lets it, and no longer', () => {
  const folders = 'folder/'.repeat(584);
  expect(nockerlFileName(`${folders}line.ts`)?.path).toHaveLength(4095);
  expect([nockerlFileName(`${folders}lines.ts`)?.path.length, nockerlFileName(`${folders}lines2.ts`)]).toEqual([4096, undefined]);
});

test('an ending has a letter in it, wherever that is', () => {
  const endings = ['ts', 'mp3', 'json5', 'ps1'].map((one) => nockerlFileName(`folder/a.${one}`)?.path);
  expect(endings).toEqual(['folder/a.ts', 'folder/a.mp3', 'folder/a.json5', 'folder/a.ps1']);
  expect(['7z', '1a2b3', '3', '123', 'a_b', ''].map((one) => !!nockerlFileName(`folder/a.${one}`))).toEqual([true, true, false, false, false, false]);
});
