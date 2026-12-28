// The rows of a diff: their numbers, what folds up, and which lines stand side by side.
import { expect, test } from 'bun:test';
import { halves, numbered, rowsOf, sections, wordsOf, type NockerlDiffLine, type Row, type Section } from './diffRows.js';

const SIGN = { same: ' ', added: '+', removed: '-' };
/** A row as Git would write it, with both numbers in front. */
const say = (row: Row | undefined): string => (row ? `${row.before ?? '.'} ${row.after ?? '.'} ${SIGN[row.kind]}${row.text}` : '');
const sayAll = (all: Section[]): string[] => all.flatMap((section) => ('band' in section ? [`~ ${[section.band.where, section.band.folded].filter((one) => one !== undefined).join(' ')}`] : section.rows.map(say)));
const look = (rows: Row[], context = 3, opened: number[] = [], where = false): string[] => sayAll(sections(rows, { context, opened: new Set(opened), where }));

const LINES = Array.from({ length: 30 }, (_, i) => `${i + 1}`);
const withNew = (...at: number[]): string => LINES.map((line) => (at.includes(Number(line)) ? `${line} new` : line)).join('\n');

test('every line has its numbers, and one break at the end is no line', () => {
  expect(rowsOf('a\nb\nc\n', 'a\nx\ny\nc')!.map(say)).toEqual(['1 1  a', '2 . -b', '. 2 +x', '. 3 +y', '3 4  c']);
  expect(rowsOf('', 'a\n')!.map(say)).toEqual(['. 1 +a']);
  expect(rowsOf('a', '')!.map(say)).toEqual(['1 . -a']);
  // Windows ends its lines in another way. That is no other text.
  expect(rowsOf('a\r\nb\r\n', 'a\nb\n')!.map(say)).toEqual(['1 1  a', '2 2  b']);
  expect(rowsOf('a\n'.repeat(5000), 'a\n'.repeat(4999))!.length).toBe(5000);
  expect(rowsOf('a\n'.repeat(5001), 'a')).toBeNull();
});

test('three lines stay beside a change, and what is behind them folds up when it is more than that', () => {
  const rows = rowsOf(LINES.join('\n'), withNew(8, 19))!;
  expect(look(rows).filter((line) => line.startsWith('~') || /[+-]/.test(line))).toEqual(['~ 4', '8 . -8', '. 8 +8 new', '~ 4', '19 . -19', '. 19 +19 new', '~ 8']);
  expect(look(rows).slice(0, 7)).toEqual(['~ 4', '5 5  5', '6 6  6', '7 7  7', '8 . -8', '. 8 +8 new', '9 9  9']);
  // Three hidden lines would only make place for the band.
  expect(look(rowsOf(LINES.join('\n'), withNew(7))!)[0]).toBe('1 1  1');
  // Each band opens by itself, and it is named after its first line.
  expect(look(rows, 3, [12]).filter((line) => line.startsWith('~'))).toEqual(['~ 4', '~ 8']);
  expect(look(rows, Infinity).filter((line) => line.startsWith('~'))).toEqual([]);
  expect(look(rows, 0).filter((line) => line.startsWith('~'))).toEqual(['~ 7', '~ 10', '~ 11']);
  expect(look(rowsOf('a\nb\nc\nd\ne', 'a\nb\nc\nd\ne')!)).toEqual(['~ 5']);
});

test('a patch of Git says where each place is, and its lines go on counting', () => {
  const patch: NockerlDiffLine[] = [
    { kind: 'same', text: 'a', before: 118, after: 120 },
    { kind: 'removed', text: 'b' },
    { kind: 'added', text: 'c' },
    { kind: 'same', text: 'd' },
    { kind: 'added', text: 'e', after: 300 },
    { kind: 'same', text: 'f', before: 298, after: 301 },
  ];
  expect(look(numbered(patch), 3, [], true)).toEqual(['~ @@ -118,3 +120,3 @@', '118 120  a', '119 . -b', '. 121 +c', '120 122  d', '~ @@ -298,1 +300,2 @@', '. 300 +e', '298 301  f']);
  // A new file, and the place of a fold in the same band.
  expect(look(rowsOf('', 'a')!, 3, [], true)[0]).toBe('~ @@ -0,0 +1,1 @@');
  expect(look(rowsOf(LINES.join('\n'), withNew(8))!, 3, [], true)[0]).toBe('~ @@ -1,30 +1,30 @@ 4');
});

test('side by side, an old line stands beside the new one that took its place', () => {
  const rows = rowsOf('one();\nlet wait = 1000;\ntwo();', 'one();\nimport random;\n\nlet wait = 3000;\ntwo();')!;
  expect(halves(rows).map((pair) => pair.map(say))).toEqual([
    ['1 1  one();', '1 1  one();'],
    ['', '. 2 +import random;'],
    ['', '. 3 +'],
    ['2 . -let wait = 1000;', '. 4 +let wait = 3000;'],
    ['3 5  two();', '3 5  two();'],
  ]);
  // Lines that have nothing to do with each other share the room, from the top.
  expect(halves(rowsOf('a\nb\nc', 'x y z')!).map((pair) => pair.map(say))).toEqual([['1 . -a', '. 1 +x y z'], ['2 . -b', ''], ['3 . -c', '']]);
});

test('marked are the words between an old line and its new one, and only there', () => {
  const rows = rowsOf('let wait = 1000;\ngone();', 'import random;\nlet wait = 3000;')!;
  const marks = rows.map((row) => wordsOf(row)?.filter((word) => word.changed).map((word) => word.text) ?? null);
  expect(rows.map((row) => row.text)).toEqual(['let wait = 1000;', 'gone();', 'import random;', 'let wait = 3000;']);
  expect(marks).toEqual([['1000'], null, null, ['3000']]);
});
