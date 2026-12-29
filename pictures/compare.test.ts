import { expect, test } from 'bun:test';
import { PNG } from 'pngjs';
import { compare } from './compare';

/** A small gray picture, with some pixels in another color. */
function picture(width: number, height: number, ...pixels: { x: number; y: number; to: number }[]): PNG {
  const png = new PNG({ width, height });
  png.data.fill(100);
  for (const { x, y, to } of pixels) png.data[(y * width + x) * 4] = to;
  return png;
}

test('the same picture twice', () => {
  expect(compare(picture(4, 3), picture(4, 3)).changed).toBe(0);
});

test('one pixel is enough, but not one alone that nobody can see', () => {
  expect(compare(picture(4, 3), picture(4, 3, { x: 2, y: 1, to: 117 })).changed).toBe(1);
  expect(compare(picture(4, 3), picture(4, 3, { x: 2, y: 1, to: 116 })).changed).toBe(0);
});

test('two beside each other count as soon as they are more than a hair off, also across a corner', () => {
  expect(compare(picture(4, 3), picture(4, 3, { x: 2, y: 1, to: 104 }, { x: 3, y: 2, to: 104 })).changed).toBe(2);
  expect(compare(picture(4, 3), picture(4, 3, { x: 2, y: 1, to: 103 }, { x: 3, y: 2, to: 103 })).changed).toBe(0);
  expect(compare(picture(4, 3), picture(4, 3, { x: 0, y: 0, to: 104 }, { x: 2, y: 2, to: 104 })).changed).toBe(0);
});

test('the changed pixel is red, and the rest is pale', () => {
  const { difference } = compare(picture(4, 3), picture(4, 3, { x: 2, y: 1, to: 200 }));
  const red = (x: number, y: number): boolean => difference.data[(y * 4 + x) * 4] === 230;
  expect(red(2, 1)).toBe(true);
  expect(red(1, 1)).toBe(false);
});

test('a picture that grew is different where it grew', () => {
  const { changed, difference } = compare(picture(4, 3), picture(4, 5));
  expect(changed).toBe(8);
  expect([difference.width, difference.height]).toEqual([4, 5]);
});
