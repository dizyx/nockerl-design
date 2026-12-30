// What the name of a file says about how it looks, and how large it is.
import { expect, test } from 'bun:test';
import { bytesSaid, isShort, lookOf, pictureSaid } from './file';

test.each([
  [0, '0 bytes'],
  [1, '1 byte'],
  [999, '999 bytes'],
  [1000, '1 KB'],
  [1549, '1.5 KB'],
  [9950, '10 KB'],
  [214_400, '214 KB'],
  // Never "1000 KB".
  [999_499, '999 KB'],
  [999_500, '1 MB'],
  [48_000_000, '48 MB'],
  [1_500_000_000, '1.5 GB'],
  [2_000_000_000_000, '2000 GB'],
])('%d is "%s"', (bytes, said) => {
  expect(bytesSaid(bytes)).toBe(said);
});

test('of a picture, only what somebody knows is said', () => {
  expect(pictureSaid({ width: 2560, height: 1600, bytes: 214_000 })).toBe('2560 × 1600 · 214 KB');
  expect(pictureSaid({ width: 2560, height: 1600 })).toBe('2560 × 1600');
  expect(pictureSaid({ width: 2560, bytes: 214_000 })).toBe('214 KB');
  // A drawing can have no size of its own.
  expect([pictureSaid({ width: 0, height: 0 }), pictureSaid({})]).toEqual([undefined, undefined]);
});

test('the name says what a file will look like', () => {
  expect(['README.md', 'docs/start.MDX', 'a.markdown'].map((path) => lookOf({ path }))).toEqual(['page', 'page', 'page']);
  expect(['a.png', 'a/b.JPEG', 'a.svg', 'favicon.ico'].map((path) => lookOf({ path }))).toEqual(['picture', 'picture', 'picture', 'picture']);
  expect(['src/line.ts', 'Dockerfile', 'md', 'a.md.txt', 'a.pdf'].map((path) => lookOf({ path }))).toEqual(['code', 'code', 'code', 'code', 'code']);
  // A page has no lines, and neither has a picture.
  expect([lookOf({ path: 'README.md', line: 12 }), lookOf({ path: 'a.png', line: 12 })]).toEqual(['code', 'picture']);
});

test('up to 200 lines are short', () => {
  const lines = (howMany: number): string => Array.from({ length: howMany }, (_, i) => `${i}`).join('\n');
  expect([isShort(''), isShort(lines(200)), isShort(`${lines(200)}\n`), isShort(lines(202)), isShort(lines(100_000))]).toEqual([true, true, true, false, false]);
});
