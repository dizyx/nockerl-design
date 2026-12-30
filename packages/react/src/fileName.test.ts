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
  const started = performance.now();
  for (const long of ['a/'.repeat(50_000), `${'a'.repeat(100_000)}.ts:1`, ':1'.repeat(50_000), '.'.repeat(100_000)]) nockerlFileName(long);
  expect(performance.now() - started).toBeLessThan(500);
});
