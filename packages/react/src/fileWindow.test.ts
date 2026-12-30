// The window for a file: where it stands, and how it looks on its way from the name of the file to there. That it really does so is in `pictures/file.browser.ts`.
import { expect, test } from 'bun:test';
import { inItsPlace, onItsWay, placeIn } from './fileWindow';

test.each([
  ['a large window leaves 24 free above and below, and it is never wider than 1280', { width: 1921, height: 1000 }, { x: 320, y: 24, width: 1280, height: 952 }],
  ['with less, 24 are free on every side', { width: 852, height: 883 }, { x: 24, y: 24, width: 804, height: 835 }],
  ['so it is at the smallest one that has a border', { width: 600, height: 500 }, { x: 24, y: 24, width: 552, height: 452 }],
  ['below that, it takes all of the room', { width: 599, height: 970 }, { x: 0, y: 0, width: 599, height: 970 }],
])('%s', (_name, room, place) => {
  expect(placeIn(room)).toEqual(place);
});

const NAME = { x: 100, y: 200, width: 150, height: 20 };
const [WIDE, WHOLE] = [placeIn({ width: 1000, height: 700 }), placeIn({ width: 443, height: 970 })];

test('at the beginning it is a box around the name, and one sees nothing of it', () => {
  const nothing = { ground: 0, edge: 0, head: 0, page: 0, dark: 0 };
  expect(onItsWay(0, NAME, WIDE)).toEqual({ box: { x: 97, y: 197, width: 156, height: 26 }, round: 8, ...nothing });
  expect(onItsWay(0, NAME, WHOLE)).toEqual({ box: { x: 97, y: 197, width: 156, height: 26 }, round: 8, ...nothing });
});

test('at the end nothing of its way is left', () => {
  const all = { ground: 1, edge: 0, head: 1, page: 1, dark: 1 };
  expect(onItsWay(1, NAME, WIDE)).toEqual({ box: WIDE, round: 16, ...all });
  // One that takes all of the room has no corners.
  expect(onItsWay(1, NAME, WHOLE)).toEqual({ box: WHOLE, round: 0, ...all });
});

test('its ground comes first, then its head, and then the page in it. Its edge is there as long as it moves', () => {
  const at = (part: number): number[] => {
    const { ground, edge, head, page, dark } = onItsWay(part, NAME, WIDE);
    return [ground, edge, head, page, dark].map((one) => Math.round(one * 100) / 100);
  };
  expect([at(0.04), at(0.2), at(0.3), at(0.5), at(0.55), at(0.75), at(0.9)]).toEqual([
    [expect.any(Number), 1, 0, 0, 0.06],
    [1, 1, 0, 0, 0.28],
    [1, 1, 0, 0, 0.42],
    [1, 1, expect.any(Number), 0, 0.7],
    [1, 1, 1, 0.1, 0.77],
    [1, 1, 1, 0.5, 1],
    [1, 1, 1, 0.8, 1],
  ]);
});

test('it goes a little too far, as something with a weight does, and nothing gets a value that there is not', () => {
  for (const part of [-0.03, 1.02]) {
    const { box, round, ...seen } = onItsWay(part, NAME, WIDE);
    for (const [name, one] of Object.entries(seen)) expect(one >= 0 && one <= 1, `${name} at ${part}`).toBe(true);
    expect([box.width > 0, round >= 8 && round <= 16]).toEqual([true, true]);
  }
});

test('a finger takes it along, and it gets its edge and its corners', () => {
  const pulled = onItsWay(1, NAME, WHOLE, 97);
  expect(pulled).toMatchObject({ box: { x: 0, y: 97, width: 443, height: 970 }, round: 16, edge: 1, ground: 1, head: 1, page: 1 });
  expect(pulled.dark).toBeCloseTo(0.9, 5);
  // Only a little, so there is only a little of both.
  const { round, edge } = onItsWay(1, NAME, WHOLE, 10);
  expect([round, edge]).toEqual([4, 0.25]);
});

test('without a name, it comes and goes where it stands', () => {
  expect([inItsPlace(0), inItsPlace(1)]).toEqual([{ scale: 0.96, seen: 0 }, { scale: 1, seen: 1 }]);
  // It is there before it stands still.
  expect(inItsPlace(0.6).seen).toBe(1);
});
