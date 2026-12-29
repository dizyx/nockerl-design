// One photo as large as the window: where it stands there, and what goes on when somebody goes closer.
import { expect, test } from 'bun:test';
import { between, closer, FAR, fitted, held, zoomed } from './photoZoom';

const ROOM = { width: 1000, height: 600 };

test.each([
  ['a wide one fills the width', { width: 2000, height: 1000 }, { x: 0, y: 50, width: 1000, height: 500 }],
  ['a high one fills the height', { width: 600, height: 1200 }, { x: 350, y: 0, width: 300, height: 600 }],
  ['a small one is not blown up more than twice', { width: 60, height: 40 }, { x: 440, y: 260, width: 120, height: 80 }],
])('%s', (_name, size, expected) => {
  expect(fitted(size, ROOM)).toEqual(expected);
});

test('on its way it is in between', () => {
  const [a, b] = [{ x: 0, y: 100, width: 50, height: 60 }, { x: 100, y: 0, width: 150, height: 260 }];
  expect([between(a, b, 0), between(a, b, 0.5), between(a, b, 1)]).toEqual([a, { x: 50, y: 50, width: 100, height: 160 }, b]);
});

const PHOTO = { width: 1000, height: 500 };
/** Where a place of the photo is seen, from the middle of it. */
const seen = ({ scale, x, y }: typeof FAR, at: { x: number; y: number }): number[] => [at.x * scale + x, at.y * scale + y].map((one) => Math.round(one));

test('what lies below the mouse stays there, however often somebody goes closer', () => {
  let zoom = FAR;
  // 200 to the right of the middle, and 50 above it.
  for (const scale of [2, 3.5, 6]) {
    zoom = zoomed(zoom, scale, { x: 700, y: 250 }, PHOTO, ROOM);
    expect(seen(zoom, { x: 200, y: -50 }), `${scale}`).toEqual([200, -50]);
  }
});

test('it goes no closer than eight times, and never further away than the whole photo', () => {
  expect(zoomed(FAR, 20, { x: 500, y: 300 }, PHOTO, ROOM).scale).toBe(8);
  expect(zoomed({ scale: 2, x: 100, y: 50 }, 0.2, { x: 0, y: 0 }, PHOTO, ROOM)).toEqual({ scale: 1, x: 0, y: 0 });
});

test('no edge of it comes into the window, and a side with room stays in the middle', () => {
  // Twice as large, it is 2000 by 1000 in a window of 1000 by 600.
  expect(held({ scale: 2, x: 9999, y: -9999 }, PHOTO, ROOM)).toEqual({ scale: 2, x: 500, y: -200 });
  expect(held({ scale: 1.1, x: 30, y: 40 }, PHOTO, ROOM)).toEqual({ scale: 1.1, x: 30, y: 0 });
});

test('a double click goes as close as the photo has pixels, and back', () => {
  const near = closer(FAR, { x: 500, y: 300 }, { width: 3000, height: 1500 }, PHOTO, ROOM);
  expect(near.scale).toBe(3);
  expect(closer(near, { x: 100, y: 100 }, { width: 3000, height: 1500 }, PHOTO, ROOM)).toEqual(FAR);
  // One with few pixels, and one with very many.
  expect([800, 90_000].map((width) => closer(FAR, { x: 0, y: 0 }, { width, height: width / 2 }, PHOTO, ROOM).scale)).toEqual([2, 4]);
});
