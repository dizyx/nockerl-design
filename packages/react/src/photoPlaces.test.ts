// Where each photo of a strip stands. Android has the same table in a test of its own, so both of them show the same.
import { expect, test } from 'bun:test';
import { hiddenAt, mostOf, onward, places, roomFor, stopAt, together } from './photoPlaces';

/** Ten photos, 132 high: seven of a phone, and three of a window. */
const [PHONE, WINDOW] = [(132 * 390) / 844, 132 * 1.6];
const TEN = [PHONE, WINDOW, PHONE, PHONE, WINDOW, PHONE, PHONE, WINDOW, PHONE, PHONE];
const round = (value: number): number => Math.round(value * 100) / 100 + 0;

// How wide the strip is, how far it has moved, and for each photo where its piece begins and ends, and how far the photo is moved in it.
test.each([
  [470, 0, [[0, 61, 0], [67, 278.2, 0], [284.2, 345.19, 0], [351.19, 410, 0], [413, 420, 0], [423, 430, 0], [433, 440, 0], [443, 450, 0], [453, 460, 0], [463, 470, 0]]],
  [470, 100, [[0, 7, -54], [10, 178.2, -43], [184.2, 245.19, 0], [251.19, 312.19, 0], [318.19, 420, 0], [423, 430, 0], [433, 440, 0], [443, 450, 0], [453, 460, 0], [463, 470, 0]]],
  [470, 321.21, [[0, 7, -54], [10, 17, -204.2], [20, 27, -54], [30, 90.98, -0.02], [96.98, 308.18, 0], [314.18, 375.17, 0], [381.17, 440, 0], [443, 450, 0], [453, 460, 0], [463, 470, 0]]],
  [470, 644.59, [[0, 7, -54], [10, 17, -204.2], [20, 27, -54], [30, 37, -54], [40, 47, -204.2], [50, 57, -54], [60, 118.79, -2.21], [124.79, 335.99, 0], [341.99, 402.98, 0], [408.98, 469.98, 0]]],
  [341, 264.2, [[0, 7, -54], [10, 17, -204.2], [20, 80.99, 0], [86.99, 147.99, 0], [153.99, 291, 0], [294, 301, 0], [304, 311, 0], [314, 321, 0], [324, 331, 0], [334, 341, 0]]],
])('ten photos in %d, moved by %d', (room, by, expected) => {
  expect(places(TEN, room, by).map(({ from, to, shift }) => [round(from), round(to), round(shift)])).toEqual(expected);
});

// How large the photo is, and then how large its place is and how large it is in there: in a strip, and alone.
test.each([
  ['of a phone', [390, 844], [61, 132, 61, 132], [118.29, 256, 118.29, 256]],
  ['of a window', [1280, 800], [211.2, 132, 211.2, 132], [288, 180, 288, 180]],
  ['with few pixels', [60, 80], [99, 132, 99, 132], [60, 80, 60, 80]],
  ['of one line of text', [1200, 60], [288, 132, 288, 14.4], [288, 44, 288, 14.4]],
  ['of a long page', [1080, 8000], [44, 132, 17.82, 132], [44, 256, 34.56, 256]],
  ['with one pixel', [1, 1], [132, 132, 132, 132], [44, 44, 1, 1]],
])('a photo %s keeps its shape, and its place is large enough for a finger', (_name, [width, height], inStrip, alone) => {
  for (const [isAlone, expected] of [[false, inStrip], [true, alone]] as const) {
    const room = roomFor({ width: width!, height: height! }, isAlone);
    expect([room.width, room.height, room.photo.width, room.photo.height].map(round)).toEqual(expected);
    expect(room.photo.width / room.photo.height).toBeCloseTo(width! / height!, 6);
  }
});

test('however far it has moved, all of them are there, in their order and beside each other', () => {
  for (const room of [120, 341, 470, 900]) {
    for (let by = 0; by <= mostOf(TEN, room); by += 7) {
      const all = places(TEN, room, by);
      for (const [i, { from, to, shift }] of all.entries()) {
        // Each has at least its edge, none is wider than its photo, and the photo always fills its piece.
        expect(to - from, `${room} ${by} ${i}`).toBeGreaterThanOrEqual(7 - 1e-9);
        expect(to - from).toBeLessThanOrEqual(TEN[i]! + 1e-9);
        expect([shift <= 1e-9, shift + TEN[i]! >= to - from - 1e-9]).toEqual([true, true]);
        if (i > 0) expect(from - all[i - 1]!.to).toBeGreaterThanOrEqual(3 - 1e-9);
      }
      expect([all[0]!.from >= 0, all.at(-1)!.to <= room + 1e-9]).toEqual([true, true]);
    }
  }
});

test('when all of them fit, they stand beside each other, and nothing moves', () => {
  const three = [PHONE, WINDOW, PHONE];
  expect([round(together(three)), mostOf(three, 500), mostOf(three, 300) > 0]).toEqual([345.19, 0, true]);
  expect(places(three, 500, 0).map(({ from, to }) => [round(from), round(to)])).toEqual([[0, 61], [67, 278.2], [284.2, 345.19]]);
  expect([hiddenAt(three, 500, 0), onward(three, 500, 0, 1), onward(three, 500, 0, -1)]).toEqual([{ before: 0, after: 0 }, 0, 0]);
});

/** Each stop on the way to one end. */
function way(room: number, from: number, to: 1 | -1): number[] {
  const stops = [from];
  while (stops.length < 30) {
    const next = onward(TEN, room, stops.at(-1)!, to);
    if (next === stops.at(-1)) break;
    stops.push(next);
  }
  return stops.map(round);
}
test('a button moves it on by what one sees, and at each stop a whole photo stands at the left', () => {
  expect(way(470, 0, 1)).toEqual([0, 321.19, 644.57]);
  expect(way(470, mostOf(TEN, 470), -1)).toEqual([644.57, 378.19, 57, 0]);
  for (const room of [180, 341, 470, 700]) {
    const [on, back] = [way(room, 0, 1), way(room, mostOf(TEN, room), -1)];
    expect([on.at(-1), back.at(-1)]).toEqual([round(mostOf(TEN, room)), 0]);
    // On the way there and back, one gets to see each of them, apart from a few pixels.
    for (const stops of [on, back]) {
      const best = TEN.map((width, i) => Math.max(...stops.map((by) => places(TEN, room, by)[i]!).map(({ from, to }) => (to - from) / width)));
      expect(best.filter((part) => part < Math.min(0.95, (room - 90) / WINDOW - 0.01)), `${room}`).toEqual([]);
    }
  }
});

test('the last steps to the end are one', () => {
  // The seventh photo would stop 2 pixels before it.
  expect([6, 7, 8, 9].map((i) => round(stopAt(TEN, 470, i)))).toEqual(Array(4).fill(round(mostOf(TEN, 470))));
  expect([0, 1, 2].map((i) => round(stopAt(TEN, 470, i)))).toEqual([0, 57, 264.2]);
});

// How many photos there are, how wide the strip is, how far it has moved, and the numbers on the two buttons.
test.each([
  [10, 470, 0, 0, 6],
  [10, 470, 321.2, 3, 3],
  [10, 470, 644.57, 6, 0],
  // A photo of which one sees more than half is still to come as long as it is not whole.
  [10, 470, 20, 1, 6],
  [10, 470, 624.57, 6, 1],
  [2, 260, 0, 0, 1],
  [2, 260, 17.9, 1, 0],
  // And nobody notices less than a pixel.
  [10, 470, 0.9, 0, 6],
  [10, 470, 643.67, 6, 0],
  // At most 90 of the 211 of a window are seen here.
  [10, 180, 57, 1, 8],
])('the buttons of the first %d in %d, moved by %d, say %d and %d', (howMany, room, by, before, after) => {
  expect(hiddenAt(TEN.slice(0, howMany), room, by)).toEqual({ before, after });
});
